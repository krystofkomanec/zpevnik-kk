// Only explicit line corrections and song requests use this format. Local notes, audit
// confirmations and personal arrangements never enter the public payload.
var issueSchema = (function(){
 'use strict';
 var kinds = {
  'missing-chord':'Missing chord', 'wrong-chord':'Wrong chord', 'move-chord':'Move a chord',
  'lyrics':'Incorrect lyrics', 'spacing':'Incorrect spacing', 'line-break':'Wrong line break',
  'section-break':'Wrong section break'
 };
 function chordTarget(type){return type==='wrong-chord' || type==='move-chord'}
 function layout(type){return type==='spacing' || type==='line-break'}
 function integer(n,min,max){return Number.isSafeInteger(n) && n>=min && n<=max}
 function shared(song){
  return !!song && !song.personal && typeof song.id==='string' &&
   /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(song.id) &&
   integer(song.revision,1,Number.MAX_SAFE_INTEGER);
 }
 function target(song,n){
  if(!shared(song) || typeof song.cho!=='string')return null;
  var lines=song.cho.split(/\r?\n/);
  if(!integer(n,1,lines.length))return null;
  var line=lines[n-1].trim();
  if(!line || line.charAt(0)==='#')return null;
  var tab=false;
  for(var i=0;i<n;i++){
   if(/^\s*\{\s*(?:start_of_tab|sot)\s*[:}]/.test(lines[i]))tab=true;
   if(/^\s*\{\s*(?:end_of_tab|eot)\s*[:}]/.test(lines[i]))tab=false;
  }
  if(tab)return null;
  if(/^\{.*\}$/.test(line)){
   // Some reviewed section headings are selectable, unlike song metadata.
   if(!/^\{\s*(?:comment|c|start_of_chorus|soc|start_of_verse|sov|start_of_bridge)\s*[:}]/.test(line) ||
      !song.review || !Array.isArray(song.review[n]) || !song.review[n].length)return null;
   return [];
  }
  var matches=[],rx=/\[([^\]]+)\]/g,match;
  while((match=rx.exec(line)))if(!/^\*\d+×$/.test(match[1]))matches.push(match[1]);
  return matches;
 }
 function requestKey(data){
  var value=JSON.stringify([data.artist,data.title]).toLowerCase().replace(/\s+/g,' ');
  return value.normalize?value.normalize('NFD').replace(/[\u0300-\u036f]/g,''):value;
 }
 function alreadyListed(songs,data){
  var key=requestKey(data);
  return songs.some(function(s){return !s.personal && requestKey(s)===key});
 }
 function validateRequest(data){
  if(Object.keys(data).sort().join(',')!=='artist,title,type')return 'fields';
  var ok=[data.title,data.artist].every(function(value){
   return typeof value==='string' && value.trim()===value && value.length>=1 && value.length<=120 &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069@]|https?:\/\/|www\.|[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/i.test(value);
  });
  return ok?'':'request';
 }
 function validate(song,data){
  if(data && data.type==='song-request' && !Array.isArray(data))return validateRequest(data);
  if(!data || typeof data!=='object' || Array.isArray(data) || !shared(song) || data.id!==song.id)return 'song';
  if(data.revision!==song.revision)return 'revision';
  if(typeof data.type!=='string' || !Object.prototype.hasOwnProperty.call(kinds,data.type))return 'type';
  var chords=target(song,data.line);
  if(!chords)return 'line';
  var fields=['id','revision','line','type','detail'];
  if(chordTarget(data.type)){
   if(!integer(data.chord,1,chords.length))return 'chord';
   fields.push('chord');
  }
  if(chordTarget(data.type) || data.type==='missing-chord'){
   if(!integer(data.displayShift,-12,12))return 'shift';
   fields.push('displayShift');
  }
  if(layout(data.type)){
   if(!integer(data.width,1,32768) || !integer(data.zoom,14,40) ||
      (data.mode!=='read' && data.mode!=='play') || !integer(data.release,0,Number.MAX_SAFE_INTEGER))return 'layout';
   fields.push('width','zoom','mode','release');
  }
  if(typeof data.detail!=='string' || data.detail.length>300 || /[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(data.detail) || /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(data.detail))return 'detail';
  if(Object.keys(data).some(function(k){return fields.indexOf(k)===-1}))return 'fields';
  return '';
 }
 // Use a single fenced data block. Free text cannot introduce markdown or mentions.
 function format(song,data){
  if(validate(song,data))throw Error('Invalid song report');
  var request=data.type==='song-request';
  var subject=request?data:song;
  var label=[subject.artist,subject.title].filter(Boolean).join(' – ').replace(/[\r\n@]/g,' ').slice(0,125).replace(/[\ud800-\udbff]$/,'');
  var title=request?'[Song request] '+label:'[Songbook] '+kinds[data.type]+' · '+label+' · L'+data.line;
  var body='KK Songbook v1\n\n```json\n'+JSON.stringify(data,null,2).replace(/`/g,'\\u0060')+'\n```';
  return {title:title,body:body};
 }
 function parse(body){
  if(typeof body!=='string' || body.length>4096)return null;
  var block=/^KK Songbook v1\s+```json\n([^\x60]+)\n```$/.exec(body.trim().replace(/\r\n/g,'\n'));
  if(!block)return null;
  try{return JSON.parse(block[1])}catch(e){return null}
 }
 return {requestKey:requestKey,alreadyListed:alreadyListed,format:format,parse:parse,shared:shared,target:target,kinds:kinds,layout:layout,chordTarget:chordTarget,validate:validate};
})();
if(typeof module!=='undefined' && module.exports)module.exports=issueSchema;
