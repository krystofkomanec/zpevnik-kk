// An approval identifies this installation's public key. The private key
// stays in IndexedDB and cannot be exported through Web Crypto or backups.
function reportDevice(enabled,changed){
 var section=el('issue-device'),status=el('device-status'),codeBox=el('device-code');
 var create=el('device-create'),check=el('device-check'),copy=el('device-copy');
 var identity=null,approved=false,busy=false;
 var endpoint='https://krystofkomanec.cz/zpevnik/report.php';
 function storage(keys){
  return new Promise(function(resolve,reject){
   var open=indexedDB.open('kk-report-device',1);
   open.onupgradeneeded=function(){open.result.createObjectStore('keys')};
   open.onerror=open.onblocked=reject;
   open.onsuccess=function(){
    var db=open.result,tx=db.transaction('keys',keys?'readwrite':'readonly');
    var store=tx.objectStore('keys');
    // add (never put) prevents a second tab replacing an approved identity.
    var result=keys?store.add(keys,'signing'):store.get('signing');
    tx.onabort=reject;
    tx.oncomplete=function(){resolve(keys || result.result)};
    db.close();
   };
  });
 }
 function encode(buffer){return btoa(String.fromCharCode.apply(null,new Uint8Array(buffer)))}
 function load(generate){
  return storage().then(function(pair){
   if(pair || !generate)return pair;
   return crypto.subtle.generateKey({
    name:'RSASSA-PKCS1-v1_5',modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'
   },false,['sign','verify']).then(storage);
  }).then(function(pair){
   if(!pair)return;
   return crypto.subtle.exportKey('spki',pair.publicKey).then(function(der){
    return crypto.subtle.digest('SHA-256',der).then(function(hash){
     var code=Array.from(new Uint8Array(hash,0,16),function(b){return ('0'+b.toString(16)).slice(-2)}).join('');
     identity={key:pair.privateKey,publicKey:encode(der),code:code};
     save('report-code',code);
     approved=get('approved-reporter','')===code;
    });
   });
  });
 }
 function render(message){
  create.hidden=!!identity;create.disabled=busy;
  el('device-details').hidden=!identity;
  check.disabled=busy || navigator.onLine===false;
  codeBox.value=identity?identity.code.toUpperCase().match(/.{4}/g).join('-'):'';
  status.textContent=message || (approved?t('Hlášení povoleno pro toto zařízení.','Reporting enabled for this device.'):
   identity?t('Pošli kód správci ve vašem obvyklém chatu. Po schválení klepni na Ověřit přístup.','Send the code to the owner in your usual chat. Once approved, tap Check access.'):
   t('Hlášení na GitHub můžeš posílat po schválení zařízení. Soukromé poznámky fungují vždy.','Reporting on GitHub requires device approval. Private notes are always available.'));
 }
 function grant(allow){
  approved=allow;
  save('approved-reporter',allow?identity.code:'');
  render();
  changed();
 }
 function request(body){
  if(!identity || (!approved && body.action!=='verify'))return Promise.reject(Error('Not approved'));
  var message=JSON.stringify(Object.assign({scope:'kk-reports/v1',time:Math.floor(Date.now()/1000)},body));
  return crypto.subtle.sign('RSASSA-PKCS1-v1_5',identity.key,new TextEncoder().encode(message)).then(function(signature){
   return fetch(endpoint,{
    method:'POST',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({message:message,key:identity.publicKey,signature:encode(signature)})
   });
  }).then(function(response){
   if(response.status===403){grant(false);throw Error('Forbidden')}
   if(!response.ok)throw Error('Unavailable');
   return response.json();
  });
 }
 function verify(){
  if(!identity || busy || navigator.onLine===false)return;
  busy=true;render(t('Ověřuji…','Checking…'));
  request({action:'verify'}).then(function(result){
   if(result.state!=='approved')throw Error('Unavailable');
   busy=false;grant(true);
  }).catch(function(error){
   busy=false;
   render(error.message==='Forbidden'?
    t('Zařízení nemá přístup. Ověř schválení a nastavení času.','Access denied. Check approval and the device clock.'):
    t('Přístup teď nejde ověřit. Zkus to později.','Cannot check access right now. Try again later.'));
  });
 }
 function init(generate){
  busy=true;render();
  load(generate).then(function(){
   busy=false;render();changed();
  }).catch(function(){
   busy=false;render(t('Tento prohlížeč nedokázal uložit nebo načíst klíč zařízení.','This browser could not save or load the device key.'));
  });
 }
 if(enabled){
  section.hidden=false;
  create.onclick=function(){init(true)};
  check.onclick=verify;
  copy.onclick=function(){
   function select(){codeBox.focus();codeBox.select();codeBox.setSelectionRange(0,codeBox.value.length)}
   if(!navigator.clipboard || !navigator.clipboard.writeText){select();return}
   navigator.clipboard.writeText(codeBox.value).then(function(){render(t('Kód zkopírován.','Code copied.'))},select);
  };
  if(get('report-code',''))init(false);else render();
  window.addEventListener('online',function(){render()});
  window.addEventListener('offline',function(){render()});
 }
 return {request:request,code:function(){return approved && identity?identity.code:''},render:render};
}
