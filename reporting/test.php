<?php
// Run with php reporting/test.php. The test only contacts loopback.
declare(strict_types=1);
function verify(bool $condition, string $test): void {
    if (!$condition) throw new Exception($test);
}
$dir=sys_get_temp_dir().'/kk-'.bin2hex(random_bytes(6));
mkdir($dir.'/www/zpevnik', 0700, true);
$key=bin2hex(random_bytes(32));
file_put_contents($dir.'/www/zpevnik/report.php', str_replace('REPLACE_WITH_SHA256',hash('sha256',$key),file_get_contents(__DIR__.'/report.php')));
$server=proc_open([PHP_BINARY,'-S','127.0.0.1:8951','-t',$dir.'/www'], [1=>['file','/dev/null','w'],2=>['file','/dev/null','w']],$pipes);
function post(array $data,int $code=200,string $key='',string $origin=''): array {
    $headers="Content-Type: application/json\r\n";
    if ($key) $headers.="X-Queue-Key: $key\r\n";
    if ($origin) $headers.="Origin: $origin\r\n";
    $response=file_get_contents('http://127.0.0.1:8951/zpevnik/report.php',false,stream_context_create(['http'=>[
        'method'=>'POST','header'=>$headers,'content'=>json_encode($data),'ignore_errors'=>true,'timeout'=>3
    ]]));
    verify(str_contains($http_response_header[0]," $code "),$http_response_header[0]." expected $code");
    return json_decode($response,true);
}
function device(): array {
    $key=openssl_pkey_new(['private_key_type'=>OPENSSL_KEYTYPE_RSA,'private_key_bits'=>2048]);
    $public=preg_replace('/-----[^\n]+-----|\s/', '', openssl_pkey_get_details($key)['key']);
    return [$key,$public,substr(hash('sha256',base64_decode($public)),0,32)];
}
function signed(array $data,array $device): array {
    $message=json_encode($data+['time'=>time(),'scope'=>'kk-reports/v1'], JSON_UNESCAPED_UNICODE);
    openssl_sign($message,$signature,$device[0],OPENSSL_ALGO_SHA256);
    return ['key'=>$device[1],'signature'=>base64_encode($signature),'message'=>$message];
}
try {
    for ($i=0;$i<30;$i++) {
        usleep(30000);
        if ($fp=@fsockopen('127.0.0.1',8951)) {fclose($fp);break;}
    }
    $id=bin2hex(random_bytes(16));
    $data=['id'=>'00000000-0000-4000-8000-000000000001','revision'=>2,'line'=>3,'type'=>'lyrics','detail'=>'test řádek'];
    $submit=['action'=>'submit','id'=>$id,'data'=>$data];
    $a=device();
    $b=device();
    $approve=['action'=>'approve','device'=>$a[2]];
    $revoke=['action'=>'revoke','device'=>$a[2]];
    $status=['action'=>'status','id'=>$id];
    $check=['action'=>'verify'];
    post($submit,403);
    post($submit,403,'','https://other.invalid');
    post(['action'=>'pull'],403);
    post(['action'=>'pull'],403,'wrong');
    post(['action'=>'submit','data'=>str_repeat('z',9000)],413);
    post($approve,403);
    post($approve,403,$key,'null');
    post(signed($submit,$a),403);
    post(signed($check,$a),403);
    verify(post($approve,200,$key)['state']==='approved','owner approval');
    verify(post(signed($check,$a))['state']==='approved','approved key');
    post(signed($approve,$a),403);
    post(signed(['action'=>'pull'],$a),403);
    post(signed($submit+['time'=>time()-500],$a),403);
    post(signed($submit+['scope'=>'other'],$a),403);
    post(signed($submit,$b),403);
    post(array_replace(signed($submit,$b),['key'=>$a[1]]),403);
    $bad=signed($submit,$a);
    $bad['message']=str_replace('test','new',$bad['message']);
    post($bad,403);
    post(signed(array_replace($submit,['data'=>$data+['source'=>'private']]),$a),400);
    verify(post(signed($submit,$a),200,'','null')===['state'=>'accepted'],'local file');
    post(signed($submit,$a),200,'','https://krystofkomanec.github.io');
    post(signed($submit,$a),200,'','https://appassets.androidplatform.net');
    post(['action'=>'approve','device'=>$b[2]],200,$key);
    post(signed($submit,$b),403);
    post(signed($status,$b),403);
    $items=post(['action'=>'pull'],200,$key)['items'];
    verify($items===[['id'=>$id,'data'=>$data]],'retry deduplication and private device identifier');
    $ack=['action'=>'ack','id'=>$id,'state'=>'published','number'=>45];
    post($ack,403);
    post($ack,200,$key);
    verify(post(signed($status,$a))===['state'=>'published','number'=>45],'receipt');
    verify(post(signed($submit,$a))['state']==='published','idempotent retry');
    verify(!post(['action'=>'pull'],200,$key)['items'],'no redelivery');
    verify(!str_contains(file_get_contents($dir.'/.kk-reports/queue.json'),'test'),'comment removed after ack');
    for($i=0;$i<10;$i++)post(signed(array_replace($submit,['id'=>bin2hex(random_bytes(16))]),$a),$i===9?429:200);
    $proposal=['type'=>'song-request','artist'=>'Example','title'=>'A proposed title'];
    $suggest=['action'=>'submit','id'=>bin2hex(random_bytes(16)),'data'=>$proposal];
    post($suggest,403);
    foreach (['extra'=>['cho'=>'private'],'bad'=>['artist'=>'@name'],'empty'=>['title'=>' ']] as $change) {
        post(signed(array_replace($suggest,['data'=>array_replace($proposal,$change)]),$b),400);
    }
    post(signed($suggest,$b));
    post(['action'=>'ack','id'=>$suggest['id'],'state'=>'listed'],200,$key);
    verify(post(signed(['action'=>'status','id'=>$suggest['id']],$b))['state']==='listed','existing song');
    post(signed($revoke,$b),403);
    post($revoke,200,$key);
    post(signed($submit,$a),403);
    post(signed($status,$a),403);
    post(signed($check,$a),403);
    verify(!post(['action'=>'pull'],200,$key)['items'],'revoked pending reports removed');
    post(signed($check,$b));
    echo "PHP receiver checks passed\n";
} finally {
    proc_terminate($server);proc_close($server);
    foreach (glob($dir.'/.kk-reports/*') as $file)unlink($file);
    if(is_dir($dir.'/.kk-reports'))rmdir($dir.'/.kk-reports');
    unlink($dir.'/www/zpevnik/report.php');
    rmdir($dir.'/www/zpevnik');rmdir($dir.'/www');rmdir($dir);
}
