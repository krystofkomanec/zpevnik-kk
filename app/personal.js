// Personal arrangements are separate from the replaceable shared catalog.
var personal=(function(){
 var mine=[],mineOnly=false,db,storageFailed=false;
 var editor=el('editor'),source=el('draft-text'),title=el('draft-title'),artist=el('draft-artist');
 var syntax=el('draft-format'),notation=el('draft-notation'),preview=el('draft-preview');
 var original=null,editingId='',draftKey='zpevnik.editor.v1',pendingClose=null,returnScroll=0;
 var selected=null,undo=[],draft=null,saving=false,duplicate=false,discardPending=false;
 var loading=false,maxText=120000,maxBackup=7*1024*1024;
 function notice(id,message){
  var box=el(id);box.textContent=message||'';box.hidden=!message;
 }
 function status(message){notice('editor-message',message)}
 function problem(){
  return t('Změny se neuložily. Ověř volné místo a znovu otevři zpěvník.','Changes not saved. Check free space and reopen the reader.');
 }
 function load(){
  return new Promise(function(resolve,reject){
   var open=indexedDB.open('kk-personal-library',1);
   open.onupgradeneeded=function(){open.result.createObjectStore('songs',{keyPath:'id'})};
   open.onerror=open.onblocked=reject;
   open.onsuccess=function(){
    db=open.result;
    db.onversionchange=function(){db.close()};
    var all=db.transaction('songs').objectStore('songs').getAll();
    all.onerror=reject;
    all.onsuccess=function(){mine=all.result;resolve()};
   };
  }).catch(function(){
   storageFailed=true;
   notice('personal-alert',t('Úložiště vlastních skladeb není dostupné. Zkus běžné okno prohlížeče.','Personal storage unavailable. Try a regular browser window.'));
  }).then(function(){
   if(storageFailed){
    ['add-song','edit-song','import-personal','export-personal'].forEach(function(id){el(id).disabled=true});
   }
   merge();
   try{draft=JSON.parse(sessionStorage.getItem(draftKey))}catch(ignore){}
   showDraft();
  });
 }
 function merge(){
  songs=songs.filter(function(s){return !s.personal}).concat(mine.filter(function(s){return !s.deleted}));
  sortLibrary();indexSongSettings();
 }
 function persist(records){
  // Check revisions inside the transaction so a stale tab cannot overwrite another edit.
  return new Promise(function(resolve,reject){
   var tx=db.transaction('songs','readwrite'),store=tx.objectStore('songs');
   tx.onabort=reject;
   tx.oncomplete=resolve;
   records.forEach(function(record){
    var old=mine.find(function(s){return s.id===record.id});
    var read=store.get(record.id);
    read.onsuccess=function(){
     if((read.result && read.result.revision)!==(old && old.revision)){tx.abort();return}
     store.put(record);
    };
   });
  }).then(function(){
   var changed=new Set(records.map(function(s){return s.id}));
   mine=mine.filter(function(s){return !changed.has(s.id)}).concat(records);
   merge();
  });
 }
 function freshId(){
  var bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  return Array.from(bytes,function(n){return ('0'+n.toString(16)).slice(-2)}).join('')
   .replace(/^(.{8})(.{4})(.{4})(.{4})/,'$1-$2-$3-$4-');
 }
 function makeSong(id,name,by,cho,lang,prior){
  return {personal:true,id:id,file:'personal-'+id+'.cho',title:name,artist:by,cho:cho,
   lang:lang,lyricsLanguage:prior && prior.lyricsLanguage?prior.lyricsLanguage:(english?'en':'cs'),
   addedAt:prior?prior.addedAt:new Date().toISOString(),revision:prior?prior.revision+1:1};
 }
 function controls(){
  var active=mine.filter(function(s){return !s.deleted});
  var trash=mine.filter(function(s){return s.deleted}).sort(function(a,b){return b.deleted-a.deleted});
  if(!active.length)mineOnly=false;
  el('mine-controls').hidden=!mine.length;
  el('mine-filter').hidden=!active.length;
  el('mine-filter').textContent=t('Moje skladby','My songs')+' · '+active.length;
  el('mine-filter').setAttribute('aria-pressed',String(mineOnly));
  el('undo-trash').hidden=!trash.length;
  el('undo-trash').onclick=function(){if(trash.length)move(trash[0],false)};
  el('export-personal').disabled=!active.length;
  var box=el('trash-list');clear(box);
  if(trash.length)box.appendChild(make('h3',t('Koš','Trash')));
  trash.forEach(function(song){
   var button=make('button',t('Obnovit · ','Restore · ')+song.title);
   button.onclick=function(){move(song,false)};
   box.appendChild(button);
  });
 }
 function songControls(){
  var editLabel=current.personal?t('Upravit','Edit'):t('Upravit kopii','Edit a copy');
  el('edit-label').textContent=editLabel;el('edit-song').title=editLabel;
  el('trash-song').hidden=!current.personal;
 }
 el('mine-filter').onclick=function(){
  mineOnly=!mineOnly;el('search').value='';list();rememberLibrary();
 };
 function move(song,remove){
  var change=Object.assign({},song,{deleted:remove?Date.now():0,revision:song.revision+1});
  persist([change]).then(function(){
   if(remove && current===song){
    current=noSong;loadSongSettings();render();
    if(history.state && history.state.songbookView==='song')history.back();
    else showLibrary(true);
   }
   el('search').value='';list();
   notice('personal-alert',remove?t('Skladba je v koši.','Song moved to Trash.'):t('Skladba obnovena.','Song restored.'));
  }).catch(function(){notice('personal-result',problem());notice('personal-alert',problem())});
 }
 el('trash-song').onclick=function(){if(current.personal)move(current,true)};
 el('export-personal').onclick=function(){
  var records=mine.filter(function(s){return !s.deleted});
  var data={format:'kk-personal',version:1,songs:records};
  if(new Blob([JSON.stringify(data,null,2)]).size>maxBackup){
   notice('personal-result',t('Záloha je příliš velká (7 MB).','Backup is too large (7 MB).'));return;
  }
  downloadJson('kk-personal.json',data);
  notice('personal-result',t('V záloze je skladeb: ','Songs in backup: ')+records.length);
 };
 el('import-personal').onclick=function(){el('personal-file').click()};
 el('personal-file').onchange=function(){
  var file=this.files[0];this.value='';if(!file)return;
  function failed(){notice('personal-result',t('Obnova se nezdařila. Vyber zálohu KK do 7 MB.','Restore failed. Choose a KK backup up to 7 MB.'))}
  if(file.size>maxBackup){failed();return}
  var reader=new FileReader();
  reader.onerror=failed;
  reader.onload=function(){
   try{
    var data=JSON.parse(reader.result);
    if(!data || data.format!=='kk-personal' || data.version!==1)throw Error();
    validateLibrary({schema:1,version:1,songs:data.songs,catalog:[]});
    var known=new Set(songs.concat(mine).map(songKey)),add=[];
    data.songs.forEach(function(s){
     if(!s.id || s.cho.length>maxText || s.cho.split('\n').length>3000 || !s.title.trim() || s.title.length>160 || s.artist.length>160 ||
        !/^(en|cz)$/.test(s.lang) || typeof s.lyricsLanguage!=='string')throw Error();
     if(known.has(songKey(s)))return;
     var record=makeSong(s.id,s.title,s.artist,s.cho,s.lang);
     record.lyricsLanguage=s.lyricsLanguage;
     if(s.addedAt && isFinite(Date.parse(s.addedAt)))record.addedAt=s.addedAt;
     if(s.tabImages)record.tabImages=s.tabImages;
     add.push(record);
    });
    persist(add).then(function(){
     list();notice('personal-result',t('Přidáno: ','Added: ')+add.length+t(' · Přeskočeno: ',' · Skipped: ')+(data.songs.length-add.length));
    }).catch(failed);
   }catch(error){failed()}
  };
  reader.readAsText(file);
 };
 // Convert a chord line before trimming whitespace, so the chord follows its syllable.
 function expandTabs(line){
  var result='';
  line.split('\t').forEach(function(part,i){
   if(i)result+=' '.repeat(4-result.length%4);
   result+=part;
  });
  return result;
 }
 var chord=/^(?:N\.C\.|[A-H](?:is|es|s(?!us)|[#b♯♭])?(?:(?:maj|min|mi|dim|aug|sus|add|m(?!i|aj)|[0-9+#b()°-]))*(?:\/[A-H](?:is|es|s|[#b♯♭])?)?)$/;
 function chordRow(line){
  var rx=/\S+/g,m,parts=[];
  while((m=rx.exec(line))){
   if(m[0].length>24 || !chord.test(m[0]))return null;
   parts.push({pos:m.index,value:m[0]});
  }
  return parts.length?parts:null;
 }
 function parse(raw){
  var lines=raw.replace(/\r\n?/g,'\n').split('\n'),out=[],inTab=false;
  for(var i=0;i<lines.length;i++){
   var line=lines[i],d=directive(line);
   if(d && /^(sot|start_of_tab)$/.test(d[1]))inTab=true;
   if(d && /^(eot|end_of_tab)$/.test(d[1]))inTab=false;
   if(d || inTab || syntax.value==='inline'){out.push(line);continue}
   var heading=/^\s*\[?((?:intro|verse|chorus|bridge|outro|sloka|refr[eé]n|mezihra)(?:\s+\d+)?)\]?\s*:?\s*$/i.exec(line);
   if(heading){out.push('{comment: '+heading[1]+'}');continue}
   line=expandTabs(line);
   var parts=chordRow(line);
   if(!parts || (parts.length===1 && parts[0].value==='A')){out.push(lines[i]);continue}
   var next=expandTabs(lines[i+1]||'');
   if(!next.trim() || /[\[\]{}]|^\s*#/.test(next) || chordRow(next)){
    out.push(parts.map(function(p){return '['+p.value+']'}).join(' '));continue;
   }
   for(var k=parts.length-1;k>=0;k--){
    var p=parts[k],at=Math.min(p.pos,next.length);
    while(at<next.length && next[at]===' ')at++;
    next=next.slice(0,at)+'['+p.value+']'+next.slice(at);
   }
   out.push(next);i++;
  }
  return out.join('\n');
 }
 function bodyText(){
  return parse(source.value).split('\n').filter(function(line){
   var d=directive(line);return !d || !/^(title|t|artist|x-arrangement-id)$/i.test(d[1]);
  }).join('\n').trim();
 }
 function metadata(filename){
  var text=source.value,stem=filename.replace(/\.[^.]+$/,''),parts=stem.split(/\s+[-–]\s+/);
  var name=meta(text,'title')||meta(text,'t')||parts.pop(),by=meta(text,'artist')||parts.join(' - ');
  if(name && !title.value)title.value=name.slice(0,160);
  if(by && !artist.value)artist.value=by.slice(0,160);
  if(/\[H|(?:^|\s)H(?:mi|m|7|\s)/m.test(text))notation.value='cz';
  else if(/\[Bb|(?:^|\s)Bb\b/m.test(text))notation.value='en';
 }
 function renderDraft(){
  var text=parse(source.value),pos=0,seen=[],count=0,tab=false,top=preview.scrollTop;
  clear(preview);
  var priorShift=shift;shift=0;
  try{
   text.split('\n').forEach(function(line){
    var base=pos;pos+=line.length+1;
    var d=directive(line);
    if(d){
     if(/^(sot|start_of_tab)$/.test(d[1]))tab=true;
     if(/^(eot|end_of_tab)$/.test(d[1]))tab=false;
     if(/^(c|comment|soc|sov|start_of_verse|start_of_chorus|start_of_bridge)$/.test(d[1])){
      preview.appendChild(make('div',d[2]||(/chorus|soc/.test(d[1])?t('Refrén','Chorus'):t('Sloka','Verse')),'section'));
     }
     return;
    }
    if(!line.trim() || /^\s*#/.test(line))return;
    if(tab){preview.appendChild(make('pre',line));return}
    var row=drawLine(line,notation.value,seen);
    var markers=row.querySelectorAll('.ch'),index=0,rx=/\[([^\]\s]+)\]/g,m;
    while((m=rx.exec(line)) && index<markers.length){
     if(/^\*\d+×$/.test(m[1]))continue;
     var badge=markers[index++];count++;
     badge.dataset.offset=base+m.index;badge.tabIndex=0;
     badge.setAttribute('role','button');badge.setAttribute('aria-label',t('Upravit akord ','Edit chord ')+m[1]);
     if(selected && selected.at===base+m.index)badge.classList.add('chosen');
    }
    preview.appendChild(row);
   });
  }finally{shift=priorShift}
  if(!preview.firstChild)preview.appendChild(make('p',t('Tady uvidíš skladbu tak, jak se bude hrát.','Your song will appear here as you type.'),'editor-info'));
  el('preview-hint').textContent=count?t('Klepni na akord a posuň ho nad správnou slabiku.','Tap a chord to move it to the right syllable.'):
   t('Zapiš akordy nad text nebo přímo do něj jako [Am].','Put chords above the lyrics or use [Am] inside a line.');
  el('undo-chord').hidden=!undo.length;
  preview.scrollTop=top;
 }
 function capture(){
  return {id:editingId,from:original?original.id:'',revision:original?original.revision:0,title:title.value,
   artist:artist.value,text:source.value,syntax:syntax.value,notation:notation.value};
 }
 function showDraft(){
  el('resume-draft').hidden=!draft;
  if(draft)el('resume-draft').textContent=t('Pokračovat v úpravách','Continue editing')+(draft.title?' · '+draft.title:'');
 }
 function keepDraft(value){
  draft=value;showDraft();
  try{if(value)sessionStorage.setItem(draftKey,JSON.stringify(value));else sessionStorage.removeItem(draftKey)}catch(ignore){}
 }
 function changed(){
  duplicate=discardPending=false;status('');keepDraft(capture());
 }
 function chordMode(item){
  selected=item;el('chord-tools').hidden=!item;
  editor.querySelector('.save-strip').hidden=!!item;
  if(item){
   el('draft-chord').value=item.value;
   el('chord-remove').hidden=el('chord-left').hidden=el('chord-right').hidden=!item.value;
  }
 }
 function editMark(target){
  target=target.closest('.ch');
  if(!target)return;
  var at=+target.dataset.offset,text=parse(source.value);
  chordMode({at:at,value:text.slice(at+1,text.indexOf(']',at+1)),text:text});
  status('');renderDraft();
 }
 preview.onclick=function(e){editMark(e.target)};
 preview.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();editMark(e.target)}};
 function rememberUndo(){
  if(undo.length>=20)undo.shift();
  undo.push({text:source.value,syntax:syntax.value});
 }
 el('undo-chord').onclick=function(){
  var prev=undo.pop();if(!prev)return;
  source.value=prev.text;syntax.value=prev.syntax;chordMode(null);changed();renderDraft();
 };
 function adjust(direction,remove){
  if(!selected)return;
  var value=el('draft-chord').value.trim(),at=selected.at,text=selected.text;
  if(!remove && !chord.test(value)){status(t('Zadej akord, například Hmi nebo D/F#.','Enter a chord such as Am or D/F#.'));return}
  if(selected.value)text=text.slice(0,at)+text.slice(at+selected.value.length+2);
  if(direction){
   var next=at+direction;
   if(next<0 || next>text.length || /[\n\[\]]/.test(text.charAt(Math.min(at,next))))return;
   at=next;
  }
  rememberUndo();
  var token=remove?'':'['+value+']';
  source.value=text.slice(0,at)+token+text.slice(at);
  if(selected.value)syntax.value='inline';
  chordMode(direction?{at:at,value:value,text:source.value}:null);
  changed();renderDraft();
  source.setSelectionRange(at+token.length,at+token.length);
 }
 el('chord-left').onclick=function(){adjust(-1)};
 el('chord-right').onclick=function(){adjust(1)};
 el('chord-apply').onclick=function(){adjust(0)};
 el('chord-remove').onclick=function(){adjust(0,true)};
 el('chord-cancel').onclick=function(){chordMode(null);status('');renderDraft()};
 el('draft-chord').onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();adjust(0)}};
 el('insert-chord').onclick=function(){
  chordMode({at:source.selectionStart,value:'',text:source.value});el('draft-chord').focus();
 };
 function section(name){
  rememberUndo();chordMode(null);
  var prefix=source.selectionStart?'\n\n':'';
  source.setRangeText(prefix+'{comment: '+name+'}\n',source.selectionStart,source.selectionStart,'end');
  source.focus();changed();renderDraft();
 }
 el('insert-verse').onclick=function(){section(t('Sloka','Verse'))};
 el('insert-chorus').onclick=function(){section(t('Refrén','Chorus'))};
 var renderTimer;
 source.oninput=function(){
  if(!title.value || !artist.value)metadata('');
  undo=[];replaceFile=false;
  chordMode(null);changed();clearTimeout(renderTimer);
  renderTimer=setTimeout(renderDraft,90);
 };
 title.oninput=artist.oninput=changed;
 syntax.onchange=notation.onchange=function(){chordMode(null);changed();renderDraft()};
 var fileRequest=0,replaceFile=false;
 el('open-source').onclick=function(){
  if(source.value.trim() && !replaceFile){
   replaceFile=true;status(t('Dalším klepnutím na Načíst soubor nahradíš text konceptu.','Tap Import file again to replace the draft text.'));return;
  }
  replaceFile=false;el('source-file').click();
 };
 el('source-file').onchange=function(){
  var file=this.files[0];this.value='';if(!file)return;
  var request=++fileRequest;
  function failed(){
   if(request!==fileRequest)return;
   loading=false;
   status(t('Vyber textový soubor TXT nebo ChordPro do 120 000 znaků.','Choose TXT or ChordPro text up to 120,000 characters.'));
  }
  if(file.size>maxText*4 || !/\.(txt|crd|cho|chopro|chordpro)$/i.test(file.name)){failed();return}
  loading=true;status(t('Načítám…','Importing…'));
  var reader=new FileReader();
  reader.onerror=failed;
  reader.onload=function(){
   if(request!==fileRequest)return;
   try{
    var raw;
    try{raw=new TextDecoder('utf-8',{fatal:true}).decode(reader.result)}
    catch(ignore){raw=new TextDecoder('windows-1250').decode(reader.result)}
    if(!raw.trim() || raw.length>maxText || raw.indexOf('\0')!==-1 || /^%PDF-/.test(raw)){failed();return}
    undo=[];
    source.value=raw;syntax.value=/\.(cho|chopro|chordpro)$/i.test(file.name)?'inline':'auto';
    title.value=artist.value='';metadata(file.name);
    chordMode(null);changed();renderDraft();loading=false;
   }catch(error){failed()}
  };
  reader.readAsArrayBuffer(file);
 };
 function openEditor(song,resume){
  if(storageFailed || !editor.hidden)return;
  if(draft && !resume){
   if(song && draft.from!==song.id){
    notice('personal-alert',t('Nejdřív dokonči nebo zahoď koncept v knihovně.','Finish or discard the draft in the library first.'));
    backView();return;
   }
   resume=true;
  }
  var data=resume?draft:null;
  original=data?songs.find(function(s){return s.id===data.from}):song;
  editingId=data?data.id:(song && song.personal?song.id:'');
  if(editingId && (!original || data && original.revision!==data.revision)){
   editingId='';original=null;
  }
  title.value=data?data.title:song?song.title:'';
  artist.value=data?data.artist:song?song.artist:'';
  source.value=data?data.text:song?song.cho.split(/\r?\n/).filter(function(line){
   var d=directive(line);return !d || !/^(title|artist|x-arrangement-id|t)$/.test(d[1]);
  }).join('\n').trim():'';
  syntax.value=data?data.syntax:song?'inline':'auto';
  notation.value=data?data.notation:song?song.lang:english?'en':'cz';
  if(!notation.value)notation.value='cz';
  undo=[];duplicate=discardPending=replaceFile=loading=false;
  el('open-source').disabled=false;
  el('editor-heading').textContent=editingId?t('Upravit skladbu','Edit song'):t('Nová skladba','New song');
  returnScroll=window.pageYOffset;rememberLibrary();prepareHistory();pushView('editor');
  document.body.classList.add('editing');editor.hidden=false;
  chordMode(null);renderDraft();preview.scrollTop=0;source.scrollTop=0;
  status(data && !original && data.id?t('Původní verze se změnila. Uloží se nová kopie.','The original changed. This will save a copy.'):'');
  el('editor-heading').focus();window.scrollTo(0,0);
 }
 function didClose(){
  clearTimeout(renderTimer);fileRequest++;loading=false;
  editor.hidden=true;document.body.classList.remove('editing');
  window.scrollTo(0,returnScroll);scheduleLibrary();
  var next=pendingClose;pendingClose=null;
  if(next)next();
  else if(!document.body.classList.contains('browse'))el('edit-song').focus({preventScroll:true});
  else if(el('library-tools').open)el('add-song').focus({preventScroll:true});
  else (el('resume-draft').hidden?el('library-heading'):el('resume-draft')).focus({preventScroll:true});
 }
 function close(after){
  pendingClose=after;
  if(history.state && history.state.songbookView==='editor')history.back();
  else didClose();
 }
 el('add-song').onclick=function(){openEditor(null,false)};
 el('resume-draft').onclick=function(){openEditor(null,true)};
 el('edit-song').onclick=function(){openEditor(current,false)};
 el('leave-editor').onclick=function(){if(!saving)close()};
 el('discard-draft').onclick=function(){
  if(saving)return;
  if(!discardPending && draft){discardPending=true;status(t('Dalším klepnutím na Zahodit smažeš koncept.','Tap Discard again to delete this draft.'));return}
  keepDraft(null);close();
 };
 function commit(play){
  if(saving || loading || selected)return;
  var name=title.value.trim(),by=artist.value.trim(),cho=bodyText();
  if(!name){status(t('Doplň název skladby.','Add the song title.'));title.focus();return}
  if(!cho || !cho.split('\n').some(function(line){return line.trim() && !directive(line) && !/^\s*#/.test(line)})){
   status(t('Vlož text nebo akordy skladby.','Add lyrics or chords.'));source.focus();return;
  }
  if(cho.length>maxText || cho.split('\n').length>3000){
   status(t('Rozděl soubor na menší skladby.','Split this file into smaller songs.'));return;
  }
  var same=mine.find(function(s){return !s.deleted && s.id!==editingId && s.cho===cho && s.lang===notation.value});
  if(same){
   status(t('Stejná skladba už existuje: ','This song already exists: ')+same.title);
   return;
  }
  if(!duplicate && songs.some(function(s){return s.id!==editingId && fold(s.title)===fold(name) && fold(s.artist)===fold(by)})){
   duplicate=true;status(t('Stejný název už existuje. Dalším uložením přidáš vlastní verzi.','Same title found. Save again to keep a separate version.'));return;
  }
  var record=makeSong(editingId||freshId(),name,by,cho,notation.value,original);
  if(original && original.tabImages)record.tabImages=original.tabImages;
  saving=true;status(t('Ukládám…','Saving…'));
  persist([record]).then(function(){
   saving=false;keepDraft(null);
   close(function(){
    el('search').value='';notice('personal-alert','');
    el('library-tools').open=false;
    list();openSong(record);
    if(play)el('play').click();
   });
  },function(){saving=false;status(problem())});
 }
 el('save-song').onclick=function(){commit(false)};
 el('save-play').onclick=function(){commit(true)};
 return {load:load,merge:merge,controls:controls,songControls:songControls,
  filter:function(s){return !mineOnly || s.personal},
  back:function(){
   if(editor.hidden)return false;
   didClose();return true;
  },
  escape:function(){if(selected)el('chord-cancel').click();else el('leave-editor').click()}
 };
})();
