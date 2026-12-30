// The private notes store and its exports are never used as an upload queue.
var publicReports=(function(){
 var panel=el('issue-panel'),type=el('report-kind'),pick=el('issue-chord'),detail=el('issue-detail');
 var send=el('issue-send'),error=el('report-error'),preview=el('issue-preview');
 var receiver=/* receiver-enabled */false;
 var device=reportDevice(receiver && !privateRepository,function(){
  if(selectedLine){
   el('issue-open').hidden=!available(current);
   if(!panel.hidden)update();
  }
  refresh();
 });
 var sending=new Set(),pending='zpevnik.issue-pending.';
 var activeSong,layout,sourceChords,localType;
 function available(song){
  return !!device.code() && issueSchema.shared(song);
 }
 function start(){
  activeSong=current;
  el('issue-open').hidden=!available(activeSong);
  detail.value='';
  panel.hidden=true;
  el('local-actions').hidden=el('local-detail').hidden=el('report-private-checks').hidden=false;
 }
 function toggle(on){
  if(on && (!available(current) || activeSong!==current || !selectedLine))return;
  error.textContent='';
  panel.hidden=!on;
  el('local-actions').hidden=el('local-detail').hidden=el('report-private-checks').hidden=on;
  if(on){
   localType=type.value;
   el('report-title').textContent=t('Nahlásit chybu','Report a problem');
   el('report-kind-label').textContent=t('Typ chyby','Issue type');
   var area=el('score');
   layout={mode:document.body.classList.contains('playing')?'play':'read',width:area.clientWidth,zoom:size,release:appRelease};
   sourceChords=issueSchema.target(current,selectedLine.line)||[];
   clear(pick);
   sourceChords.forEach(function(ch,i){
    var option=make('option',(i+1)+'. '+transpose(ch,current.lang||'en'));
    option.value=String(i+1);pick.appendChild(option);
   });
   if(sourceChords.length>1){
    var empty=make('option',t('Vyber akord','Select a chord'));
    empty.value='';pick.insertBefore(empty,pick.firstChild);pick.value='';
   }
   update();
  }else{
   prepareCheck(triggerRow,current.cho.split(/\r?\n/));
   type.value=localType;
  }
  el('report-form').scrollTop=0;el('report-title').focus({preventScroll:true});
 }
 function payload(){
  var data={id:selectedLine.id,revision:selectedLine.revision,line:selectedLine.line,type:type.value,detail:detail.value.trim()};
  if(issueSchema.chordTarget(data.type))data.chord=Number(pick.value);
  if(data.chord || data.type==='missing-chord')data.displayShift=shift;
  if(issueSchema.layout(data.type))Object.assign(data,layout);
  return data;
 }
 function summary(song,data){
  if(data.type==='song-request')return t('Návrh skladby','Song suggestion')+' · '+data.artist+' – '+data.title;
  var parts=[song.artist,song.title,t('revize ','revision ')+data.revision,t('řádek ','line ')+data.line];
  var option=Array.prototype.find.call(type.options,function(o){return o.value===data.type});
  if(option)parts.push(option.textContent);
  if(data.chord)parts.push(t('akord č. ','chord #')+data.chord);
  if(typeof data.displayShift==='number')parts.push(t('transpozice ','transpose ')+pitchText(data.displayShift));
  if(data.width)parts.push(data.width+' px',t('písmo ','text ')+data.zoom+' px',data.mode==='play'?t('hraní','play'):t('čtení','read'),t('vydání ','release ')+data.release);
  return parts.filter(Boolean).join(' · ');
 }
 function update(){
  if(panel.hidden || !selectedLine)return;
  var data=payload(),problem=issueSchema.validate(current,data);
  el('issue-target').hidden=!issueSchema.chordTarget(data.type) || !sourceChords.length;
  preview.textContent=summary(current,data)+'\nID '+data.id;
  el('issue-warning').textContent=t('Odešleš tento přehled a veřejný komentář ke kontrole a zveřejnění. Bez připojení počká hlášení v zařízení.','This summary and your public comment will be checked and published. Offline reports wait on this device.');
  send.textContent=t('Odeslat veřejně','Submit publicly');
  send.disabled=!!problem || activeSong!==current || !available(current);
  error.textContent=!available(current)?t('Přístup ověř v nastavení knihovny.','Check access in library settings.'):
   problem==='chord'?(sourceChords.length?t('Vyber konkrétní akord.','Select the chord.'):t('Na tomto řádku není akord. Zvol jiný typ chyby.','This line has no chords. Choose another issue type.')):
   problem==='detail'?t('Zkontroluj veřejný komentář.','Check the public comment.'):
   send.disabled?t('Řádek nelze ověřit. Otevři skladbu znovu.','Cannot verify this line. Reopen the song.'):'';
 }
 function visit(url){
  if(window.__kkNative)location.assign(url);
  else window.open(url,'_blank','noopener,noreferrer');
 }
 function enqueue(data){
  var key,existing=Object.keys(localStorage).filter(function(k){return k.indexOf(pending)===0});
  for(var i=0;i<existing.length;i++){
   try{
    var old=JSON.parse(localStorage.getItem(existing[i]));
    if(old.device!==device.code())continue;
    if(data.type==='song-request' && old.data.type===data.type &&
       issueSchema.requestKey(old.data)===issueSchema.requestKey(data))return null;
    if(JSON.stringify(old.data)===JSON.stringify(data))return existing[i];
   }catch(ignore){}
  }
  var id=Array.from(crypto.getRandomValues(new Uint8Array(16)),function(b){return ('0'+b.toString(16)).slice(-2)}).join('');
  key=pending+id;
  localStorage.setItem(key,JSON.stringify({data:data,device:device.code(),state:'waiting'}));
  return key;
 }
 function deliver(key,item){
  if(!device.code() || item.device!==device.code() || navigator.onLine===false || sending.has(key))return;
  var id=key.slice(pending.length),raw=localStorage.getItem(key);
  if(!/^[a-f0-9]{32}$/.test(id) || !raw)return;
  var checking=item.state==='accepted';
  if(!checking && item.state!=='waiting')return;
  var song=songs.find(function(s){return !s.personal && s.id===item.data.id});
  if(!checking && issueSchema.validate(song,item.data))return;
  if(!checking && item.data.type==='song-request' && issueSchema.alreadyListed(songs,item.data)){
   item.state='listed';localStorage.setItem(key,JSON.stringify(item));drafts();return;
  }
  sending.add(key);
  device.request(checking?{action:'status',id:id}:{action:'submit',id:id,data:item.data}).then(function(result){
   if(localStorage.getItem(key)!==raw || ['accepted','published','stale','invalid','expired','listed'].indexOf(result.state)<0)return;
   if(result.state==='published' && !(Number.isSafeInteger(result.number) && result.number>0))return;
   item.state=result.state;item.number=result.number;
   localStorage.setItem(key,JSON.stringify(item));
  }).catch(function(){/* Leave the receipt for an explicit retry or reconnect. */}).then(function(){
   sending.delete(key);drafts();
  });
 }
 function refresh(){
  el('suggest-song').hidden=!device.code();
  drafts();
  if(!device.code())return;
  try{
   Object.keys(localStorage).filter(function(k){return k.indexOf(pending)===0}).forEach(function(key){
    try{deliver(key,JSON.parse(localStorage.getItem(key)))}catch(ignore){}
   });
  }catch(ignore){}
 }
 function drafts(){
  var box=el('issue-outbox');clear(box);
  try{
   Object.keys(localStorage).filter(function(k){return k.indexOf(pending)===0}).forEach(function(key){
    var data,entry;
    try{entry=JSON.parse(localStorage.getItem(key));data=entry.data}catch(ignore){}
    var song=data && songs.find(function(s){return s.id===data.id && !s.personal});
    var valid=!issueSchema.validate(song,data);
    var item=make('div',undefined,'issue-draft');
    item.appendChild(make('strong',valid?summary(song,data):t('Koncept vyžaduje novou kontrolu','Draft needs review')));
    if(!valid && song)item.appendChild(make('p',song.title+' · '+t('Ověř řádek v nové verzi.','Check the line in the new revision.')));
    if(data && typeof data.detail==='string')item.appendChild(make('p',data.detail));
    if(entry){
     var status={listed:t('Skladba už je v knihovně','Already in the catalog'),waiting:t('Čeká na odeslání','Waiting to send'),accepted:t('Přijato ke kontrole','Awaiting review'),
      stale:t('Změněná revize','Revision changed'),invalid:t('Kontrola se nezdařila','Could not validate'),
      expired:t('Stav už není dostupný','Status expired'),published:t('Zveřejněno','Published')};
     item.appendChild(make('p',status[entry.state]||''));
     if(entry.state==='published' && Number.isSafeInteger(entry.number) && entry.number>0){
      var view=make('button','GitHub #'+entry.number);
      view.onclick=function(){visit('https://github.com/krystofkomanec/zpevnik-kk/issues/'+entry.number)};
      item.appendChild(view);
     }else if(device.code() && entry.device===device.code() && (entry.state==='accepted'|| (valid && entry.state==='waiting'))){
      var retry=make('button',entry.state==='accepted'?t('Ověřit stav','Check status'):t('Zkusit znovu','Retry'));
      retry.disabled=navigator.onLine===false;
      retry.onclick=function(){deliver(key,entry)};
      item.appendChild(retry);
     }
    }
    var remove=make('button',t('Odebrat ze zařízení','Remove from device'));
    remove.onclick=function(){localStorage.removeItem(key);drafts()};
    item.appendChild(remove);box.appendChild(item);
   });
  }catch(ignore){}
  el('issue-queue').hidden=!box.childElementCount;
 }
 var proposal=el('suggest-form'),proposalMessage=el('suggest-status');
 proposal.oninput=function(){proposalMessage.textContent=''};
 proposal.onsubmit=function(event){
  event.preventDefault();
  if(!device.code())return;
  var data={type:'song-request',title:el('suggest-title').value.trim().replace(/\s+/g,' '),
   artist:el('suggest-artist').value.trim().replace(/\s+/g,' ')};
  if(issueSchema.validate(null,data)){
   proposalMessage.textContent=t('Zadej název a interpreta bez odkazů a e-mailu.','Enter a title and artist without links or email addresses.');return;
  }
  if(issueSchema.alreadyListed(songs,data)){
   proposalMessage.textContent=t('Tato skladba už je ve společné knihovně.','This song is already in the shared catalog.');return;
  }
  try{
   if(!enqueue(data)){proposalMessage.textContent=t('Tento návrh už je v seznamu níže.','This suggestion is already listed below.');return}
  }catch(e){proposalMessage.textContent=t('Návrh se nepodařilo uložit.','Could not save your suggestion.');return}
  proposal.reset();refresh();
  proposalMessage.textContent=t('Návrh je ve frontě. Stav najdeš níže.','Suggestion queued. Check its status below.');
 };
 function submit(){
  if(panel.hidden || !selectedLine)return;
  update();
  if(send.disabled)return;
  var data=payload();
  try{enqueue(data)}catch(e){error.textContent=t('Hlášení se nepodařilo uložit.','Could not queue this report.');return}
  refresh();
  error.textContent=t('Hlášení je ve frontě. Stav najdeš v nastavení knihovny.','Report queued. Check its status in library settings.');
  send.disabled=true;
 }
 el('issue-open').onclick=function(){toggle(true)};
 el('issue-back').onclick=function(){toggle(false)};
 type.onchange=pick.onchange=detail.oninput=update;
 send.onclick=submit;
 function connectivity(){if(selectedLine)update();refresh()}
 window.addEventListener('online',connectivity);
 window.addEventListener('offline',connectivity);
 return {start:start,refresh:refresh,translate:function(){device.render();drafts()},active:function(){return !panel.hidden}};
})();
