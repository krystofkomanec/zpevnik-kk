<?php
// Install as /www/zpevnik/report.php. The queue lives outside the document root.
// The placeholder is replaced only in the deployment copy. No GitHub token here.
declare(strict_types=1);
const CONSUMER_HASH = 'REPLACE_WITH_SHA256';
ini_set('display_errors', '0');
umask(0077);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(int $status, array $data = []): never {
    http_response_code($status);
    if ($status !== 204) echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function check(bool $ok): void {
    if (!$ok) reply(400, ['error'=>'format']);
}
function bounded(mixed $value, int $min, int $max): bool {
    return is_int($value) && $value >= $min && $value <= $max;
}
function validateReport(mixed $data): array {
    if (is_array($data) && ($data['type'] ?? null)==='song-request') {
        check(count($data)===3);
        foreach (['title','artist'] as $name) {
            $text=$data[$name] ?? null;
            check(is_string($text) && trim($text)===$text && preg_match('/^.{1,120}$/uD',$text)===1
                && !preg_match('~[\x00-\x1f\x7f\x{202a}-\x{202e}\x{2066}-\x{2069}@]|https?://|www\.~iu',$text));
        }
        return $data;
    }
    check(is_array($data) && is_string($data['id'] ?? null)
        && preg_match('/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/D', $data['id']) === 1);
    check(bounded($data['revision'] ?? null, 1, 1000000) && bounded($data['line'] ?? null, 1, 100000));
    $type = $data['type'] ?? null;
    check(in_array($type, ['missing-chord','wrong-chord','move-chord','lyrics','spacing','line-break','section-break'], true));
    check(is_string($data['detail'] ?? null) && preg_match('/^.{0,300}$/usD', $data['detail']) === 1
        && !preg_match('/[\x00-\x09\x0b-\x1f\x7f\x{202a}-\x{202e}\x{2066}-\x{2069}]/u', $data['detail']));
    $fields = ['id','revision','line','type','detail'];
    if (in_array($type, ['wrong-chord','move-chord'], true)) {
        $fields[] = 'chord';
        check(bounded($data['chord'] ?? null, 1, 1000));
    }
    if (in_array($type, ['wrong-chord','move-chord','missing-chord'], true)) {
        $fields[] = 'displayShift';
        check(bounded($data['displayShift'] ?? null, -12, 12));
    }
    if (in_array($type, ['spacing','line-break'], true)) {
        array_push($fields, 'width','zoom','mode','release');
        check(bounded($data['width'] ?? null, 1, 32768) && bounded($data['zoom'] ?? null, 14, 40)
            && bounded($data['release'] ?? null, 0, 10000000) && in_array($data['mode'] ?? null, ['read','play'], true));
    }
    check(!array_diff(array_keys($data), $fields));
    return $data;
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    if (!in_array($origin, ['https://krystofkomanec.github.io','https://appassets.androidplatform.net','null'], true)) reply(403);
    header('Vary: Origin');
    header('Access-Control-Allow-Origin: '.$origin);
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') reply(204);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405);
if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) reply(415);
if (!preg_match('/^[0-9a-f]{64}$/D', CONSUMER_HASH)) reply(503);
// No plaintext transport and no redirects for signed or administrative requests.
$loopback = PHP_SAPI === 'cli-server' && ($_SERVER['REMOTE_ADDR'] ?? '') === '127.0.0.1';
if (!$loopback && !in_array($_SERVER['HTTPS'] ?? '', ['on','1'], true)) reply(403);
$raw = file_get_contents('php://input', false, null, 0, 8193);
if ($raw === false || strlen($raw)>8192) reply(413);
$request = json_decode($raw, true, 6);
check(is_array($request));
$now = time();
$admin = isset($_SERVER['HTTP_X_QUEUE_KEY']);
if ($admin) {
    if ($origin !== '' || !hash_equals(CONSUMER_HASH, hash('sha256', $_SERVER['HTTP_X_QUEUE_KEY']))) reply(403);
    $action = $request['action'] ?? null;
    check(in_array($action, ['approve','revoke','pull','ack'], true));
    if ($action === 'approve' || $action === 'revoke') {
        $device = $request['device'] ?? null;
        check(is_string($device) && preg_match('/^[0-9a-f]{32}$/D', $device) === 1);
    }
} else {
    // The short device code identifies a public key. It is never a password.
    foreach (['key','signature','message'] as $name) {
        if (!is_string($request[$name] ?? null)) reply(403);
    }
    $der = base64_decode($request['key'], true);
    $signature = base64_decode($request['signature'], true);
    if ($der === false || strlen($der)!==294 || $signature === false || strlen($signature)!==256) reply(403);
    $device = substr(hash('sha256', $der), 0, 32);
    $message = $request['message'];
    $request = json_decode($message, true, 6);
    $action = $request['action'] ?? null;
    if (!in_array($action, ['verify','submit','status'], true) ||
        ($request['scope'] ?? null) !== 'kk-reports/v1' ||
        !bounded($request['time'] ?? null, $now-300, $now+300)) reply(403);
}
$id = $request['id'] ?? '';
if (in_array($action, ['submit','status','ack'], true)) check(is_string($id) && preg_match('/^[a-f0-9]{32}$/D', $id) === 1);
if ($action === 'ack') {
    check(in_array($request['state'] ?? null, ['published','stale','invalid','listed'], true));
    if ($request['state']==='published') check(bounded($request['number'] ?? null, 1, 2147483647));
}

// Fail closed if deployed at the wrong web root. Lock the small, bounded queue
// separately so a completed replacement can be renamed atomically.
if (basename(dirname(__DIR__)) !== 'www') reply(503);
$dir = dirname(__DIR__,2).'/.kk-reports';
if (!is_dir($dir) && !mkdir($dir, 0700) && !is_dir($dir)) reply(503);
$file = $dir.'/queue.json';
$lock = fopen($dir.'/queue.lock','c');
if (!$lock || !flock($lock, LOCK_EX)) reply(503);
$q = is_file($file) ? json_decode((string)file_get_contents($file), true) : ['items'=>[], 'rates'=>[], 'devices'=>[]];
if (!is_array($q['items'] ?? null) || !is_array($q['rates'] ?? null)) reply(503);
if (!is_array($q['devices'] ?? null)) reply(503);
if (!$admin) {
    if (!isset($q['devices'][$device])) reply(403);
    $pem = "-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode($der),64,"\n")."-----END PUBLIC KEY-----\n";
    $public = openssl_pkey_get_public($pem);
    if (!$public || openssl_verify($message, $signature, $public, OPENSSL_ALGO_SHA256)!==1) reply(403);
    if ($action === 'verify') reply(200, ['state'=>'approved']);
    if ($action === 'submit') $data = validateReport($request['data'] ?? null);
}
$before = count($q['items']);
foreach ($q['items'] as $key=>$row) {
    if ($row['expires'] <= $now) unset($q['items'][$key]);
}
$changed = $before !== count($q['items']);
if ($action === 'approve') {
    $q['devices'][$device] = true;
    $result = ['state'=>'approved'];
    $changed = true;
} elseif ($action === 'revoke') {
    if (!isset($q['devices'][$device])) reply(404);
    unset($q['devices'][$device]);
    foreach ($q['items'] as $key=>$row) {
        if ($row['owner']===$device) unset($q['items'][$key]);
    }
    $result = ['state'=>'revoked'];
    $changed = true;
} elseif ($action === 'pull') {
    $rows = [];
    foreach ($q['items'] as $key=>$row) {
        if ($row['state']==='accepted' && isset($q['devices'][$row['owner']])) $rows[]=['id'=>$key,'data'=>$row['data']];
        if (count($rows)>=20) break;
    }
    $result = ['items'=>$rows];
} else {
    $item = $q['items'][$id] ?? null;
    if (!$admin && $item && $item['owner']!==$device) reply(403);
    if ($action === 'submit' && !$item) {
        $window = intdiv($now,3600);
        if (($q['rates']['hour'] ?? null) !== $window) $q['rates']=['hour'=>$window,'total'=>0];
        $count = $q['rates'][$device] ?? 0;
        if ($count>=10 || $q['rates']['total']>=40 || count($q['items'])>=2000) {
            header('Retry-After: 3600');
            reply(429);
        }
        $q['rates'][$device]=$count+1;
        $q['rates']['total']++;
        $item=['owner'=>$device,'state'=>'accepted','data'=>$data,'expires'=>$now+7*86400];
        $changed = true;
    } elseif ($action === 'ack' && $item && $item['state']==='accepted') {
        $item=['owner'=>$item['owner'],'state'=>$request['state'],'expires'=>$now+14*86400];
        if ($item['state']==='published') $item['number']=$request['number'];
        $changed = true;
    }
    if ($item) $q['items'][$id]=$item;
    $result = ['state'=>$item['state'] ?? 'expired'];
    if (isset($item['number'])) $result['number']=$item['number'];
}
if ($changed) {
    $bytes=json_encode($q, JSON_THROW_ON_ERROR);
    if (file_put_contents($file.'.tmp',$bytes)!==strlen($bytes) || !rename($file.'.tmp',$file)) reply(503);
}
flock($lock, LOCK_UN);
reply(200,$result);
