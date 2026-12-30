(function(){
'use strict';
function el(id){return document.getElementById(id)}
function make(tag,text,cls){var e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function clear(e){while(e.firstChild)e.removeChild(e.firstChild)}
function get(k,f){try{return localStorage.getItem('zpevnik.'+k)||f}catch(e){return f}}
function save(k,v){try{localStorage.setItem('zpevnik.'+k,v)}catch(e){}}
function fold(s){s=s.toLowerCase();return s.normalize?s.normalize('NFD').replace(/[\u0300-\u036f]/g,''):s}
// Approximate geocentric elongation in degrees, using the leading periodic
// terms for lunar and solar longitude. UTC fixes the phase across time zones.
function moonAngle(date){
 var d=(date.getTime()-Date.UTC(2000,0,1,12))/86400000;
 var D=297.8502+12.19074912*d, M=357.5291+.98560028*d;
 var L=134.9634+13.06499295*d, F=93.2721+13.22935024*d;
 function sin(a){return Math.sin(a*Math.PI/180)}
 var angle=D+6.289*sin(L)+1.274*sin(2*D-L)+.658*sin(2*D)+.214*sin(2*L)
  -.114*sin(2*F)-2.101*sin(M)-.02*sin(2*M)+.059*sin(2*D-2*L)
  +.057*sin(2*D-M-L)+.053*sin(2*D+L)+.046*sin(2*D-M)+.041*sin(M-L);
 return (angle%360+360)%360;
}
function litMoon(angle){
 // At each latitude the terminator is the cosine-scaled limb of the disk.
 var width=11*Math.cos(angle*Math.PI/180),waxing=angle<180;
 var side=waxing?1:0,back=(width>0)===waxing?0:1;
 return 'M0 -11A11 11 0 0 '+side+' 0 11A'+Math.abs(width).toFixed(3)+' 11 0 0 '+back+' 0 -11Z';
}
var sky=el('sky'),skySetting=el('show-sky'),skyTimer,weather;
var czechTime=false;
try{czechTime=Intl.DateTimeFormat().resolvedOptions().timeZone==='Europe/Prague'}catch(ignore){}
function skyTime(date){
 // Local wall clock, with a seasonal daylight approximation for Czechia.
 // No network access or location permission.
 var hour=date.getHours()+date.getMinutes()/60,noon=12,half=6;
 if(czechTime){
  var day=(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,1))/86400000;
  var declination=.409*Math.sin(2*Math.PI*(day-80)/365.2422);
  half=12/Math.PI*Math.acos(-Math.tan(50*Math.PI/180)*Math.tan(declination))+.1;
  noon=11-date.getTimezoneOffset()/60;
 }
 var rise=noon-half,set=noon+half;
 if(hour<rise || hour>=set)return ['night',((hour-set+24)%24)/(24-2*half)];
 return [hour<rise+1?'dawn':hour>=set-1?'dusk':'day',(hour-rise)/(2*half)];
}
function refreshSky(){
 clearTimeout(skyTimer);
 var enabled=skySetting.checked;
 document.body.classList.toggle('sky-on',enabled);
 sky.hidden=!enabled;
 var paused=!enabled || document.hidden || document.body.classList.contains('playing');
 sky.classList.toggle('still',paused);
 if(weather)weather.refresh(paused);
 if(paused)return;
 var now=new Date(),state=skyTime(now),progress=state[1];
 document.body.dataset.sky=state[0];
 var disc=el('sky-disc');
 disc.style.setProperty('--sky-x',(15+70*progress)+'%');
 disc.style.setProperty('--sky-y',(61-22*Math.sin(progress*Math.PI))+'%');
 el('moon-light').setAttribute('d',state[0]==='night'?litMoon(moonAngle(now)):'');
 skyTimer=setTimeout(refreshSky,300000);
}
skySetting.checked=get('sky','1')==='1';
skySetting.onchange=function(){save('sky',this.checked?'1':'0');refreshSky()};
document.addEventListener('visibilitychange',refreshSky);
window.addEventListener('pageshow',refreshSky);
var noSong={file:'',title:'',artist:'',cho:''};
var size=Math.min(40,Math.max(14,Number(get('text','21'))||21)),dark=get('dark','0')==='1',current,shift=0;
var order=el('library-order');
var savedOrder=get('order','title');
order.value=savedOrder==='added'?'source':savedOrder;if(!order.value)order.value='title';
function songDate(song){
 if(order.value==='source')return song.sourceTimestamp||song.sourceDate||'';
 if(order.value==='imported'){
  if(song.addedAt)return song.addedAt;
  var first=(song.changes||[]).filter(function(c){return c.revision===1})[0];
  return first?first.date:'';
 }
 return '';
}
var repeatedTitles=new Set();
var compareTitle=window.Intl && Intl.Collator?new Intl.Collator('cs').compare:
 function(a,b){return a.localeCompare(b)};
function sortLibrary(){
 repeatedTitles.clear();
 var titles=new Set(),dates=new Map();
 songs.forEach(function(song){
  var key=song.artist+'\n'+song.title;
  if(titles.has(key))repeatedTitles.add(key);
  titles.add(key);
  if(order.value!=='title')dates.set(song,Date.parse(songDate(song)));
 });
 songs.sort(function(a,b){
  var x=dates.get(a),y=dates.get(b);
  if(isFinite(x)!==isFinite(y))return isFinite(x)?-1:1;
  return (y-x)||compareTitle(a.title,b.title)||compareTitle(a.file,b.file);
 });
}
sortLibrary();
order.onchange=function(){
 save('order',order.value);sortLibrary();
 showLibrarySettings(false);
 settingsButton.focus();
 list();rememberLibrary();
};
var english = get('language','cs') === 'en';
function t(cs,en){return english ? en : cs}
/* include:weather.js */
weather=localWeather();
refreshSky();
function visible(song){return song.personal || !english || song.lyricsLanguage === 'en'}
function translatePage(){
 document.documentElement.lang=t('cs','en');
 document.title=t('Zpěvník KK','KK Songbook');
 ['textContent','title','aria-label','placeholder'].forEach(function(attr){
  var key=attr==='textContent'?'data-en':'data-en-'+attr;
  var nodes=document.querySelectorAll('['+key+']');
  for(var i=0;i<nodes.length;i++){
   var node=nodes[i],text=attr==='textContent',cs=key.replace('data-en','data-cs');
   if(!node.hasAttribute(cs))node.setAttribute(cs,text?node.textContent:node.getAttribute(attr));
   var value=node.getAttribute(english?key:cs);
   if(text)node.textContent=value;else node.setAttribute(attr,value);
  }
 });
 el('language').value=t('cs','en');
 weather.translate();
 if(publicReports)publicReports.translate();
}
el('language').onchange=function(){
 english=this.value==='en';save('language',english?'en':'cs');translatePage();
 if(current===noSong || !visible(current)){current=songs.find(visible)||noSong;loadSongSettings()}
 list();render();
};
function theme(){document.body.classList.toggle('dark',dark);el('theme').textContent=dark?'☀':'☾';el('theme').setAttribute('aria-pressed',String(dark));save('dark',dark?'1':'0')}
el('theme').onclick=function(){dark=!dark;theme()};
var libraryView={query:'',file:'',top:0,page:0,browse:false};
try{var previousView=JSON.parse(sessionStorage.getItem('zpevnik.library-view'));
 if(previousView && typeof previousView.query==='string')libraryView=previousView;
}catch(ignore){}
function rememberLibrary(){
 libraryView.query=el('search').value;
 if(current)libraryView.file=songKey(current);
 libraryView.browse=document.body.classList.contains('browse');
 if(el('library').offsetWidth)libraryView.top=el('list').scrollTop;
 if(libraryView.browse)libraryView.page=window.pageYOffset;
 try{sessionStorage.setItem('zpevnik.library-view',JSON.stringify(libraryView))}catch(ignore){}
}
window.addEventListener('pagehide',rememberLibrary);
var songScroll=0,returnItem=null;
function showLibrary(open){
 document.body.classList.toggle('browse',open);
 measureHeader();
 if(open)el('list').scrollTop=libraryView.top||0;
 drawLibrary();
 window.scrollTo(0,open?libraryView.page||0:songScroll);
 scheduleLibrary();
}
function pushView(view){
 try{history.pushState({songbookView:view},'')}catch(ignore){}
}
function prepareHistory(){
 if(history.state && history.state.songbookView)return;
 try{
  history.replaceState({songbookView:'library'},'');
  if(!document.body.classList.contains('browse'))pushView('song');
 }catch(ignore){}
}
function backView(){
 if(history.state && ['play','song'].indexOf(history.state.songbookView)>=0){
  history.back();return;
 }
 if(document.body.classList.contains('playing'))playMode(false);
 else showLibrary(true);
}
window.addEventListener('popstate',function(event){
 if(personal.back())return;
 var view=event.state && event.state.songbookView;
 if(view==='editor'){history.back();return}
 if(event.state && Number.isInteger(event.state.reportLine)){
  var row=el('score').querySelector('[data-source-line="'+event.state.reportLine+'"]');
  if(row)openReport(row,true);
  return;
 }
 if(selectedLine){hideReport();return}
 if(!view)return;
 if(document.body.classList.contains('browse'))rememberLibrary();
 if(document.body.classList.contains('playing') && view!=='play')playMode(false);
 showLibrary(view==='library');
 if(view==='library'){
  drawLibrary();
  var previous=returnItem && returnItem.isConnected && returnItem.offsetWidth?returnItem:el('library-heading');
  previous.focus({preventScroll:true});
 }else if(view==='song')el('play').focus({preventScroll:true});
 if(view==='play'&&!document.body.classList.contains('playing'))playMode(true);
 rememberLibrary();
});
el('home-button').onclick=function(){
 if(!document.body.classList.contains('browse')){backView();return}
 var search=el('search');
 var mine=el('mine-filter').getAttribute('aria-pressed')==='true';
 var atHome=settingsPanel.hidden && !search.value && !mine && !window.pageYOffset;
 showLibrarySettings(false);
 if(mine)el('mine-filter').click();
 else if(search.value){search.value='';filterLibrary()}
 window.scrollTo(0,0);
 rememberLibrary();
 if(atHome)search.focus({preventScroll:true});
 else el('library-heading').focus({preventScroll:true});
};
el('toggle').onclick=backView;
function formatLibraryDate(song){
 var stamp=songDate(song);
 var hasTime=stamp.indexOf('T')!==-1;
 var day=new Date(hasTime?stamp:stamp+'T12:00:00');
 if(!isFinite(day.getTime()))return t('Datum neznámé','Date unknown');
 var locale=t('cs-CZ','en-GB');
 var label=day.toLocaleDateString(locale);
 if(!hasTime)return label;
 var time=order.value==='source'?stamp.slice(11,16):day.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',hour12:false});
 return label+' · '+time;
}
function arrangementLabel(song){
 var subtitle=meta(song.cho,'subtitle');
 if(subtitle)return subtitle;
 if(!repeatedTitles.has(song.artist+'\n'+song.title))return '';
 var fret=Number(meta(song.cho,'capo'));
 return fret?t('kapodastr ','capo ')+fret:t('bez kapodastru','no capo');
}
function artistLabel(song){
 return [song.artist,arrangementLabel(song)].filter(Boolean).join(' · ');
}
function noteText(song){
 return typeof song.note==='string'?song.note.trim():'';
}
// Match the original note, independent of language and unrelated song revisions.
function noteDismissed(song,text){
 return !!text && get('dismissed-note.'+songKey(song),'')===text;
}
function refreshNoteIcons(){
 updateResume();
 buttonCache.forEach(function(button,row){
  if(row.song===current)showNoteIcon(button,current);
 });
}
function setNoteVisible(visible){
 var key='zpevnik.dismissed-note.'+songKey(current);
 try{
  if(visible)localStorage.removeItem(key);
  else localStorage.setItem(key,noteText(current));
 }catch(error){
  el('show-note').checked=!visible;
  var warning=el('song-note').querySelector('[role=alert]') || el('status');
  warning.textContent=t('Nastavení poznámky se nepodařilo uložit.','Could not save your note preference.');
  return false;
 }
 renderSongNote(current);
 refreshNoteIcons();
 schedulePages();
 return true;
}
el('show-note').onchange=function(){setNoteVisible(this.checked)};
function noteIcon(label,issue){
 var source=issue?el('issue-symbol').content:el('play-note');
 var icon=source.querySelector('svg').cloneNode(true);
 if(label){
  icon.removeAttribute('aria-hidden');
  icon.setAttribute('role','img');
  icon.setAttribute('aria-label',label);
 }
 return icon;
}
function refreshLibraryMarkers(){
 updateResume();
 buttonCache.forEach(function(button,row){showNoteIcon(button,row.song)});
}
// Match the exact ChordPro line, checks and comparison text within this arrangement.
var reviewCache=new WeakMap();
function reviewGroups(song){
 var review=song.review;
 if(!review || typeof review!=='object' || Array.isArray(review))return [];
 if(reviewCache.has(song))return reviewCache.get(song);
 var lines=song.cho.split(/\r?\n/),groups=new Map();
 Object.keys(review).forEach(function(key){
  var line=Number(key),codes=review[key];
  if(!Number.isSafeInteger(line) || line<1 || line>lines.length || String(line)!==key || !Array.isArray(codes))return;
  codes=codes.slice(0,4).filter(validReviewCode);
  if(!codes.length)return;
  var checks=codes.map(function(code){
   var parts=code.split(':'),reference=lines[Number(parts[1])-1];
   return JSON.stringify([parts[0],reference===undefined?parts[1]:[reference]]);
  }).sort();
  var signature=JSON.stringify([lines[line-1],checks]);
  if(!groups.has(signature))groups.set(signature,[]);
  // Only for local confirmations. Keep the reference text and nearby score
  // so an unrelated edit can move a line without accepting a changed passage.
  var context=JSON.stringify([signature,lines[line-2],lines[line]]);
  groups.get(signature).push({line:line,codes:codes,context:context});
 });
 var result=Array.from(groups.values());
 reviewCache.set(song,result);
 return result;
}
function linesToCheck(song,state){
 var count=state?state.issues.size:0;
 if(checksToggle.checked)reviewGroups(song).forEach(function(group){
  if(!state || !group.some(function(item){return state.confirmed.has(item.line) || state.issues.has(item.line)}))count++;
 });
 return count;
}
function showNoteIcon(node,song){
 var icon=node.querySelector('.note-icon'),badge=node.querySelector('.review-count');
 var state=lineReports.get(reportKey(song)),issue=state && state.hasNotes;
 if(icon)icon.remove();
 if(badge)badge.remove();
 var count=linesToCheck(song,state);
 if(count>1){
  badge=make('span',count+'× ?','review-count');
  badge.title=t('Řádky ke kontrole: ','Lines to check: ')+count;
  badge.setAttribute('role','img');
  badge.setAttribute('aria-label',badge.title);
  node.insertBefore(badge,node.id==='resume-title'?null:node.firstChild);
 }
 var text=noteText(song);
 if(!issue && (!text || noteDismissed(song,text)))return;
 var label=issue?t('Uložená připomínka','Saved feedback'):t('Poznámka ke skladbě','Song note');
 node.insertBefore(noteIcon(label,issue),node.id==='resume-title'?null:node.firstChild);
}
function expandPlayNote(open){
 var panel=el('song-note'),target=el(open?'score-keys':'status');
 el('play-note').setAttribute('aria-expanded',String(open));
 el('head-note').setAttribute('aria-expanded',String(open));
 panel.classList.toggle('expanded',open);
 if(panel.nextElementSibling!==target)target.parentNode.insertBefore(panel,target);
}
el('head-note').appendChild(noteIcon());
el('head-note').onclick=el('play-note').onclick=function(){
 expandPlayNote(this.getAttribute('aria-expanded')!=='true');
 schedulePages();
};
function renderSongNote(song){
 var text=noteText(song),panel=el('song-note');
 var dismissed=noteDismissed(song,text);
 el('note-setting').hidden=!text;
 el('show-note').checked=!dismissed;
 panel.hidden=el('head-note').hidden=el('play-note').hidden=!text || dismissed;
 expandPlayNote(false);
 clear(panel);
 if(panel.hidden)return;
 panel.appendChild(noteIcon());
 var copy=make('div');
 copy.appendChild(make('strong',t('Poznámka ke skladbě','Song note')));
 copy.appendChild(make('span',songLabel(text)));
 var dismiss=make('button',t('✓ V pořádku, už nezobrazovat','✓ Looks good, don’t show again'));
 dismiss.type='button';dismiss.id='dismiss-note';
 dismiss.onclick=function(){
  if(!setNoteVisible(false))return;
  el(document.body.classList.contains('playing')?'exit-play':'score').focus({preventScroll:true});
 };
 copy.appendChild(dismiss);
 var warning=make('span');
 warning.setAttribute('role','alert');
 copy.appendChild(warning);
 panel.appendChild(copy);
}
function updateResume(){
 var key=resolveSongKey(get('last-opened',''));
 var recent=songs.find(function(song){return visible(song)&&songKey(song)===key});
 var button=el('resume-song');
 button.hidden=!recent;
 if(!recent)return;
 el('resume-title').textContent=recent.title;
 showNoteIcon(el('resume-title'),recent);
 el('resume-artist').textContent=artistLabel(recent);
 button.onclick=function(){openSong(recent)};
}
// Keep the full text local. Build the lyric index lazily, once per song version.
var lyricsBySong=new WeakMap();
function searchable(value){
 return fold(value).replace(/['’]/g,'').replace(/[^a-z0-9\u00c0-\u024f]+/g,' ').trim();
}
function songLyrics(song){
 if(lyricsBySong.has(song))return lyricsBySong.get(song);
 var inTab=false,lines=[];
 song.cho.split(/\r?\n/).forEach(function(line){
  var d=directive(line);
  if(d){
   if(/^(start_of_tab|sot)$/.test(d[1]))inTab=true;
   if(/^(end_of_tab|eot)$/.test(d[1]))inTab=false;
   return;
  }
  if(!inTab && !/^\s*#/.test(line))lines.push(line.replace(/\[[^\]]*\]/g,''));
 });
 var text=lines.join(' ').replace(/\s+/g,' ').trim();
 var result={text:text,key:searchable(text)};
 lyricsBySong.set(song,result);
 return result;
}
// Resolve offsets only for visible snippets and the open score. The full
// library keeps its compact search keys, without a per-character index.
var searchQuery='',searchPhrase='';
function hitRanges(text,lyrics){
 var needle=lyrics?searchPhrase:searchQuery;
 if(!needle)return [];
 var source=fold(text),offsets=null;
 if(source.length!==text.length){
  offsets=[];
  for(var i=0;i<text.length;i++){
   for(var j=0;j<fold(text[i]).length;j++)offsets.push(i);
  }
  offsets.push(text.length);
 }
 var positions=[],key=source;
 if(lyrics){
  key='';
  var space=-1;
  for(var k=0;k<source.length;k++){
   var c=source[k];
   if(c==="'" || c==='’')continue;
   if(!/[a-z0-9\u00c0-\u024f]/.test(c)){space=k;continue}
   if(space>=0 && key){positions.push(space);key+=' '}
   space=-1;
   positions.push(k);key+=c;
  }
 }
 var ranges=[],start=0;
 while((start=key.indexOf(needle,start))>=0){
  var end=start+needle.length;
  var left=lyrics?positions[start]:start,right=lyrics?positions[end-1]+1:end;
  ranges.push(offsets?[offsets[left],offsets[right]]:[left,right]);
  start=end;
 }
 return ranges;
}
function paintText(node,text,ranges,base){
 var next=0;
 ranges.forEach(function(r){
  var start=Math.max(0,r[0]-base),end=Math.min(text.length,r[1]-base);
  if(start>=end)return;
  if(start>next)node.appendChild(document.createTextNode(text.slice(next,start)));
  node.appendChild(make('mark',text.slice(start,end),'search-hit'));
  next=end;
 });
 if(next<text.length)node.appendChild(document.createTextNode(text.slice(next)));
}
function paintLabel(node,text){
 var ranges=hitRanges(text,false);
 if(!ranges.length && searchPhrase && searchPhrase===searchQuery)ranges=hitRanges(text,true);
 clear(node);
 paintText(node,text,ranges,0);
}
function paintExcerpt(node,text){
 clear(node);
 var hits=hitRanges(text,true);
 if(!hits.length)return;
 var start=Math.max(0,hits[0][0]-12),end=Math.min(text.length,Math.max(start+90,hits[0][1]));
 if(start)node.appendChild(document.createTextNode('…'));
 paintText(node,text.slice(start,end),hits,start);
 if(end<text.length)node.appendChild(document.createTextNode('…'));
}
var libraryRows=[],matches=[],listBox=el('list'),listWindow=el('list-window');
var listFrame=0,firstShown=-1,lastShown=-1,hasLyrics=false;
var headerBar=document.querySelector('body > header'),headerHeight=0;
function measureHeader(){
 // Includes the safe area, text scaling and any wrapped content.
 var height=headerBar.offsetHeight;
 if(height===headerHeight)return;
 headerHeight=height;
 document.documentElement.style.setProperty('--header-height',height+'px');
}
if(window.ResizeObserver)new ResizeObserver(measureHeader).observe(headerBar);
window.addEventListener('resize',measureHeader);
function list(){
 showBuildInfo();
 personal.controls();reportCount();updateResume();
 libraryRows=songs.filter(visible).filter(personal.filter).map(function(song){
  var artist=artistLabel(song);
  var search=fold(song.title+' '+artist);
  return {song:song,artist:artist,search:search,words:searchable(search)};
 });
 filterLibrary();
}
function libraryButton(row){
 var song=row.song,button=make('button',undefined,'item');
 button.appendChild(make('span',undefined,'song-name'));
 button.appendChild(make('small',undefined,'song-artist'));
 if(order.value!=='title')button.appendChild(make('small',formatLibraryDate(song)));
 showNoteIcon(button,song);
 button.dataset.file=song.file;
 button.title=song.title+' · '+row.artist;
 button.onclick=function(){openSong(song,button)};
 return button;
}
// Keep a small cache across searches, but do not retain hundreds of detached buttons.
var buttonCache=new Map();
function rowButton(row){
 var button=buttonCache.get(row);
 if(!button)button=libraryButton(row);
 buttonCache.delete(row);
 buttonCache.set(row,button);
 if(buttonCache.size>96)buttonCache.delete(buttonCache.keys().next().value);
 if(button.searchQuery!==searchQuery){
  paintLabel(button.querySelector('.song-name'),row.song.title);
  var artist=button.querySelector('.song-artist');
  paintLabel(artist,row.artist);
  if(row.song.personal)artist.insertBefore(document.createTextNode(t('Moje','Mine')+(row.artist?' · ':'')),artist.firstChild);
  button.searchQuery=searchQuery;
 }
 var snippet=button.querySelector('.lyric-match');
 if(row.snippet){
  if(!snippet){snippet=make('small',undefined,'lyric-match');button.appendChild(snippet)}
  if(snippet.phrase!==searchPhrase){
   paintExcerpt(snippet,songLyrics(row.song).text);
   snippet.phrase=searchPhrase;
  }
 }else if(snippet)snippet.remove();
 button.setAttribute('aria-current',String(row.song===current));
 return button;
}
function drawLibrary(){
 listFrame=0;
 var browsing=document.body.classList.contains('browse');
 if(!listBox.offsetWidth)return;
 var style=getComputedStyle(listWindow);
 var columns=Number(style.getPropertyValue('--columns'))||1;
 var height=Math.ceil(parseFloat(style.fontSize)*(5.15+(order.value==='title'?0:1.4)+(hasLyrics?1.5:0)));
 var top=browsing?-listBox.getBoundingClientRect().top:listBox.scrollTop;
 var viewport=browsing?innerHeight:listBox.clientHeight;
 var total=Math.ceil(matches.length/columns);
 var start=Math.max(0,Math.min(total-1,Math.floor(top/height)-3));
 var end=Math.min(total,Math.max(start+1,Math.ceil((top+viewport)/height)+3));
 var first=start*columns,last=Math.min(matches.length,end*columns);
 var geometry=columns+'-'+height;
 if(first===firstShown && last===lastShown && listWindow.dataset.geometry===geometry)return;
 listWindow.dataset.geometry=geometry;
 listWindow.style.setProperty('--row-height',height+'px');
 listWindow.style.paddingTop=start*height+'px';
 listWindow.style.paddingBottom=(total-end)*height+'px';
 // Leave overlapping buttons in place during a scroll, including the focused row.
 while(listWindow.firstChild && firstShown<first){listWindow.removeChild(listWindow.firstChild);firstShown++}
 while(listWindow.lastChild && lastShown>last){listWindow.removeChild(listWindow.lastChild);lastShown--}
 if(!listWindow.firstChild)firstShown=lastShown=first;
 for(var i=firstShown-1;i>=first;i--)listWindow.insertBefore(rowButton(matches[i]),listWindow.firstChild);
 for(var j=lastShown;j<last;j++)listWindow.appendChild(rowButton(matches[j]));
 firstShown=first;lastShown=last;
}
function scheduleLibrary(){
 if(!listFrame)listFrame=requestAnimationFrame(drawLibrary);
}
window.addEventListener('scroll',scheduleLibrary,{passive:true});
window.addEventListener('resize',scheduleLibrary);
listBox.addEventListener('scroll',scheduleLibrary,{passive:true});
function focusMatch(index){
 if(index<0 || index>=matches.length)return;
 var columns=Number(getComputedStyle(listWindow).getPropertyValue('--columns'))||1;
 if(index<firstShown || index>=lastShown){
  var y=Math.floor(index/columns)*parseFloat(listWindow.style.getPropertyValue('--row-height'));
  if(document.body.classList.contains('browse')){
   window.scrollTo(0,window.pageYOffset+listBox.getBoundingClientRect().top+y-headerHeight-82);
  }else listBox.scrollTop=y;
  drawLibrary();
 }
 var item=listWindow.children[index-firstShown];
 if(item){
  item.focus({preventScroll:true});
  item.scrollIntoView({block:'nearest'});
  drawLibrary();
 }
}
listWindow.addEventListener('keydown',function(event){
 var item=event.target.closest('.item');
 if(!item || event.altKey || event.metaKey || event.ctrlKey)return;
 var index=firstShown+Array.prototype.indexOf.call(listWindow.children,item);
 var step=Number(getComputedStyle(listWindow).getPropertyValue('--columns'))||1;
 var moves={ArrowDown:Math.min(matches.length-1,index+step),ArrowUp:Math.max(0,index-step),
  ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:matches.length-1};
 if(event.key==='Escape'){event.preventDefault();el('search').focus();return}
 if(typeof moves[event.key]==='number'){
  event.preventDefault();focusMatch(moves[event.key]);
 }
});
var settingsButton=el('library-settings'),settingsPanel=el('library-tools');
var packagedBuild=el('count').dataset.apk;
var androidPage=location.hostname==='appassets.androidplatform.net';
var launchInfo=androidPage?new URLSearchParams(location.search):null;
var installedBuild=launchInfo && launchInfo.get('apk');
function showBuildInfo(){
 var version=launchInfo && launchInfo.get('version'),apk=installedBuild||packagedBuild;
 el('build-label').textContent=apk?'APK '+apk:location.protocol==='file:'?'HTML':'Web';
 el('build-version-row').hidden=!version;
 el('build-version').textContent=version||'';
 el('build-ui-row').hidden=!packagedBuild;
 el('build-ui').textContent=packagedBuild?'APK '+packagedBuild:'';
 el('build-id').textContent=appBuild;
 el('build-library').textContent=libraryVersion;
 el('build-mismatch').hidden=!(installedBuild && packagedBuild && installedBuild!==packagedBuild);
}
function showLibrarySettings(open){
 if(open===!settingsPanel.hidden)return;
 settingsPanel.hidden=!open;
 document.querySelector('.library-filters').classList.toggle('expanded',open);
 settingsButton.setAttribute('aria-expanded',String(open));
 if(open)publicReports.refresh();
 if(!open){hideClearReports();el('clear-result').hidden=true;weather.closePicker()}
 placeUpdates();
 scheduleLibrary();
}
settingsButton.onclick=function(event){
 showLibrarySettings(settingsPanel.hidden);
 if(event.detail===0 && !settingsPanel.hidden)el('share-songbook').focus();
};
settingsPanel.addEventListener('keydown',function(e){
 if(e.key==='Escape' && pendingReports){el('clear-cancel').click();return}
 if(e.key==='Escape'){showLibrarySettings(false);settingsButton.focus()}
});
if(window.ResizeObserver)new ResizeObserver(scheduleLibrary).observe(el('library'));
function filterLibrary(){
 var query=fold(el('search').value.trim()),phrase=searchable(query);
 var titles=[],lyrics=[];
 searchQuery=query;searchPhrase=phrase;hasLyrics=false;
 el('reset-query').hidden=!el('search').value;
 document.body.classList.toggle('searching',!!query);
 libraryRows.forEach(function(row){
  row.snippet=!!phrase && songLyrics(row.song).key.indexOf(phrase)>=0;
  if(row.snippet)hasLyrics=true;
  if(row.search.indexOf(query)>=0 || (phrase===query && row.words.indexOf(query)>=0))titles.push(row);
  else if(row.snippet)lyrics.push(row);
 });
 matches=titles.concat(lyrics);
 var count=matches.length;
 var noun=count===1?' skladba':(count>=2&&count<=4?' skladby':' skladeb');
 var counter=el('count'),apk=installedBuild||packagedBuild;
 counter.textContent=count+t(noun,count===1?' song':' songs')+(apk?' · APK '+apk:'');
 el('random-song').disabled=!count;
 updateDice();
 el('empty-search').hidden=count!==0;
 el('clear-search').hidden=!query;
 listBox.scrollTop=0;
 listWindow.textContent='';
 firstShown=lastShown=-1;
 drawLibrary();
 scheduleLibrary();
}
function randomSong(inSong){
 // A title search often leaves just the open song. Keep language and Mine filters.
 var pool=inSong && matches.length<2?libraryRows:matches;
 var choices=!inSong && pool.length===1?pool:pool.filter(function(row){return row.song!==current});
 if(!choices.length)return;
 var playing=document.body.classList.contains('playing');
 if(playing){
  setAutoScroll(false);setMetronome(false);
  pages=[];el('score').scrollTop=0;
 }
 openSong(choices[Math.floor(Math.random()*choices.length)].song);
 if(playing)el('playing-title').textContent=current.title;
}
el('random-song').onclick=function(){randomSong(false)};
el('song-random').onclick=el('play-random').onclick=function(){randomSong(true)};
function updateDice(){
 var disabled=!libraryRows.some(function(row){return row.song!==current});
 el('song-random').disabled=el('play-random').disabled=disabled;
 el('song-random').hidden=!current || !current.cho;
}
el('reset-query').onclick=el('clear-search').onclick=function(){
 el('search').value='';
 el('search').oninput();
 el('search').focus();
};
el('search').addEventListener('keydown',function(event){
 if(event.isComposing)return;
 if(event.key==='ArrowDown' && matches.length){event.preventDefault();focusMatch(0)}
 if(event.key==='Enter'){event.preventDefault();this.blur()}
});
function openSong(s,button){
 if(document.body.classList.contains('browse'))returnItem=button||document.activeElement;
 el('search').blur();
 rememberLibrary();
 if(document.body.classList.contains('browse')){prepareHistory();pushView('song')}
 songScroll=0;current=s;loadSongSettings();
 var active=el('list').querySelector('[aria-current="true"]');
 if(active)active.setAttribute('aria-current','false');
 if(!button)button=Array.from(listWindow.children).find(function(row){return row.dataset.file===s.file});
 if(button)button.setAttribute('aria-current','true');
 save('last-opened',songKey(s));updateResume();
 document.body.classList.remove('browse');
 render();window.scrollTo(0,0);scheduleLibrary();rememberLibrary();
 if(!document.body.classList.contains('playing'))el('title').focus({preventScroll:true});
}
function note(n,lang){
 var m=/^([A-H])(is|es|s(?!us)|#|b|♭|♯)?$/.exec(n);if(!m)return null;
 var p={C:0,D:2,E:4,F:5,G:7,A:9,B:lang==='cz'&&!m[2]?10:11,H:11}[m[1]];
 if(m[2])p+=/^(is|#|♯)$/.test(m[2])?1:-1;
 return (p+12)%12;
}
function transpose(symbol,lang){

 var m=/^([A-H](?:is|es|s(?!us)|#|b|♯|♭)?)([^/]*)(?:\/([A-H](?:is|es|s(?!us)|#|b|♯|♭)?))?$/.exec(symbol);if(!m)return symbol;
 function move(n){
 if(!shift){
  if(lang==='en' && n==='B')return 'H';
  if(/^B[b♭]$/.test(n))return 'B';
  return n;
 }
 var flat=/b|es|♭/.test(n)||shift<0,p=(note(n,lang)+shift+24)%12;
 var names=(flat?'C Db D Eb E F Gb G Ab A Bb B':'C C# D D# E F F# G G# A A# B').split(' ');names[10]='B';names[11]='H';return names[p]}
 return move(m[1])+m[2]+(m[3]?'/'+move(m[3]):'');
}
function directive(line){return /^\{\s*([^}:]+?)(?:\s*:\s*([^}]*))?\s*\}$/.exec(line.trim())}
function meta(text,key){var lines=text.split(/\r?\n/);for(var k=0;k<lines.length;k++){var d=directive(lines[k]);if(d&&d[1]===key)return (d[2]||'').trim()}return ''}
function drawLine(line,lang,seen){
 var row=make('div',undefined,line.indexOf('[')<0?'line lyrics-only':'line');
 line=line.trim().replace(/^(\[[^\]]+\])\s+(?=[A-Za-zÀ-ž])/, '$1').replace(/\](?=\[(?!\*\d+×\]))/g,'] ');
 line.split(/\s+/).forEach(function(word,i){
  var lastMark=null;
  if(i)row.appendChild(document.createTextNode(' '));
  var w=make('span',undefined,'word'),rx=/\[([^\]]+)\](?:\[\*(\d+)×\])?([^\[]*)/g,m,first=word.indexOf('[');
  if(first!==0)w.appendChild(document.createTextNode(first<0?word:word.slice(0,first)));
  w.freePrefix=first<0?word.length:first;
  var offset=w.freePrefix;
  while((m=rx.exec(word))){
   var chunk=make('span',undefined,'chunk'),c=transpose(m[1],lang);
   if(c!=='N.C.'&&seen.indexOf(c)<0)seen.push(c);
   // The lyric stays intact. If badges compete for a syllable, use the
   // unused space before the first change, then reserve room at the word end.
   var start=offset,width=(c.length+(m[2]?m[2].length+1:0))*.99+1.06;
   if(lastMark && lastMark.end>start){
    if(lastMark.first && first>0){
     var left=Math.min(first,lastMark.width/2,lastMark.end-start);
     lastMark.lane.style.left=-left+'ch';
     lastMark.end-=left;
     w.freePrefix-=left;
    }
    start=lastMark.end;
   }
   var lane=make('span',undefined,'chord-lane');
   if(start>offset)lane.style.left=(start-offset)+'ch';
   lastMark={first:!lastMark,end:start+width,width:width,lane:lane};
   offset+=m[3].length;
   var badge=make('span',c,'ch');
   if(m[2])badge.appendChild(make('small',' '+m[2]+'×'));
   lane.appendChild(badge);chunk.appendChild(lane);
   chunk.appendChild(document.createTextNode(m[3]||'\u200b'));w.appendChild(chunk);
  }
  if(lastMark && lastMark.end>offset)w.style.paddingRight=(lastMark.end-offset)+'ch';
  w.lyric=word.replace(/\[[^\]]+\]/g,'');
  if(w.lyric.length>20)w.className+=' long-word';
  row.appendChild(w);
 });
 return row;
}
// Frets run from the low E string to the high E string. -1 mutes a string.
var openShapes={
 'C':'x32010','D':'xx0232','E':'022100','F':'133211','G':'320003','A':'x02220',
 'Am':'x02210','Em':'022000','Dm':'xx0231','Cmaj7':'x32000','Fmaj7':'xx3210',
 'G7':'320001','E7':'020100','D7':'xx0212','A7':'x02020','H7':'x21202',
 'Am7':'x02010','Em7':'022030','Dm7':'xx0211','Dsus4':'xx0233','Dsus2':'xx0230',
 'Asus2':'x02200','Asus4':'x02230','Cadd9':'x32033','D/F#':'200232','G/H':'x20033'
};
var intervals={'':[0,4,7],m:[0,3,7],maj:[0,4,7],5:[0,7],7:[0,4,7,10],
 m7:[0,3,7,10],maj7:[0,4,7,11],6:[0,4,7,9],m6:[0,3,7,9],dim:[0,3,6],
 dim7:[0,3,6,9],aug:[0,4,8],sus2:[0,2,7],sus4:[0,5,7],'7sus4':[0,5,7,10],
 add9:[0,2,4,7],madd9:[0,2,3,7],add11:[0,4,5,7],add4:[0,4,5,7],
 '6add9':[0,2,4,7,9],'6add11':[0,4,5,7,9],9:[0,2,4,7,10],m9:[0,2,3,7,10],
 maj9:[0,2,4,7,11],m7b5:[0,3,6,10],'m7#5':[0,3,8,10]};
var shapeCache=Object.create(null),voicingCache=new Map(),tuning=[40,45,50,55,59,64];
var chordPattern=/^([A-H](?:is|es|s(?!us)|#|b|♭|♯)?)([^/]*)(?:\/([A-H](?:is|es|s|#|b|♭|♯)?))?$/;
function chordSpec(symbol){
 var match=chordPattern.exec(symbol);
 if(!match)return null;
 var quality=match[2].replace(/^(?:min|mi)/,'m').replace(/^\+$/,'aug').replace(/^(4|sus|4sus)$/,'sus4').replace(/^7sus$/,'7sus4');
 var tones=intervals[quality],root=note(match[1],'cz'),bass=match[3]?note(match[3],'cz'):root;
 if(!Array.isArray(tones)||root===null||bass===null)return null;
 return {name:match[1],quality:quality,root:root,bass:bass,slash:match[3],
  tones:tones.map(function(n){return (n+root)%12})};
}
function guitarShape(symbol){
 if(Object.prototype.hasOwnProperty.call(shapeCache,symbol))return shapeCache[symbol];
 var spec=chordSpec(symbol);
 if(!spec)return null;
 var preset=openShapes[spec.name+spec.quality+(spec.slash?'/'+spec.slash:'')];
 if(preset)return (shapeCache[symbol]=preset.split('').map(function(c){return c==='x'?-1:Number(c)}));
 var required=spec.tones,bass=spec.bass;
 var best=null,bestCost=Infinity;
 // Search contiguous strings in a four-fret window; the lowest pitch must be the requested bass.
 for(var start=1;start<=9;start++){
  for(var first=0;first<=3;first++)visit(first,[],[],0,0);
 }
 function visit(string,frets,pitches,fingers,sum){
  if(frets.length>=3 && required.every(function(n){return pitches.indexOf(n)>=0})){
   var cost=(6-frets.length)*3+Math.max.apply(null,frets)*1.7+sum*.16+fingers*.4;
   if(cost<bestCost){
    bestCost=cost;best=[-1,-1,-1,-1,-1,-1];
    frets.forEach(function(f,i){best[first+i]=f});
   }
  }
  if(string===6)return;
  for(var f=0;f<=start+3;f++){
   if(f && f<start)continue;
   var pitch=(tuning[string]+f)%12;
   if((!frets.length && pitch!==bass)||(frets.length && required.indexOf(pitch)<0))continue;
   if(f && fingers>=4)continue;
   visit(string+1,frets.concat(f),pitches.concat(pitch),fingers+(f?1:0),sum+f);
  }
 }
 shapeCache[symbol]=best;return best;
}
function guitarDiagram(frets){
 var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 100 94');svg.setAttribute('aria-hidden','true');
 function draw(tag,attrs){
  var item=document.createElementNS(svg.namespaceURI,tag);
  Object.keys(attrs).forEach(function(k){item.setAttribute(k,attrs[k])});svg.appendChild(item);return item;
 }
 function line(x,y,end,bottom,width){draw('line',{x1:x,y1:y,x2:end,y2:bottom,stroke:'currentColor','stroke-width':width})}
 var positive=frets.filter(function(n){return n>0});
 var base=Math.max.apply(null,positive)>4?Math.min.apply(null,positive):1;
 if(base>1)draw('text',{x:1,y:33,fill:'currentColor','font-size':10}).textContent=base;
 for(var r=0;r<=4;r++)line(20,20+r*16,85,20+r*16,r===0 && base===1?3:1);
 frets.forEach(function(f,i){
  var x=20+i*13;line(x,20,x,84,1);
  if(f===-1){line(x-3,7,x+3,13,1.3);line(x+3,7,x-3,13,1.3)}
  else draw('circle',{cx:x,cy:f?28+(f-base)*16:10,r:f?4.8:3,fill:f?'currentColor':'none',stroke:'currentColor'});
 });
 return svg;
}
// A barre saves one finger per extra string if the lowest fret can be
// held across the intervening strings without muting a ringing open note.
function fingerCount(frets){
 var pressed=frets.filter(function(fret){return fret>0}),base=Math.min.apply(null,pressed);
 var span=frets.slice(frets.indexOf(base),frets.lastIndexOf(base)+1);
 var barre=span.length>1 && !span.includes(0);
 return {count:pressed.length-(barre?span.filter(function(fret){return fret===base}).length-1:0),barre:barre};
}
function guitarVoicings(symbol,spec){
 if(voicingCache.has(symbol))return voicingCache.get(symbol);
 var candidates=new Map();
 for(var start=1;start<=12;start++){
  for(var first=0;first<=3;first++)visit(first,first,[]);
 }
 function visit(first,string,frets){
  if(frets.length>=3){
   var pitches=frets.map(function(fret,i){return fret+tuning[first+i]});
   var bass=Math.min.apply(null,pitches)%12;
   var fingers=fingerCount(frets),butNotBass=pitches.slice(1);
   if(fingers.count<=4 && (!spec.slash || bass===spec.bass) &&
      butNotBass.every(function(pitch){return spec.tones.includes(pitch%12)}) &&
      spec.tones.every(function(tone){return pitches.some(function(pitch){return pitch%12===tone})})){
    var shape=Array(6).fill(-1);
    frets.forEach(function(fret,i){shape[first+i]=fret});
    var top=Math.max.apply(null,frets),base=top?Math.min.apply(null,frets.filter(function(fret){return fret>0})):0;
    var cost=(6-frets.length)*1.1+fingers.count*.9+top*.22+(top-base)*.55;
    var group=bass!==spec.bass?'inversion':frets.includes(0)?'open':fingers.barre?'barre':'higher';
    var key=shape.join(',');
    candidates.set(key,{shape:shape,bass:bass,group:group,position:base,cost:cost});
   }
  }
  if(string===6)return;
  var options=[0,start,start+1,start+2,start+3];
  options.forEach(function(fret){
   var tone=(tuning[string]+fret)%12;
   if(spec.tones.includes(tone) || (string===first && spec.slash && tone===spec.bass)){
    visit(first,string+1,frets.concat(fret));
   }
  });
 }
 var sorted=Array.from(candidates.values()).sort(function(a,b){return a.cost-b.cost});
 voicingCache.set(symbol,sorted);
 return sorted;
}
var czechNotes='C C# D Eb E F F# G Ab A B H'.split(' ');
function sameChordOptions(symbol,spec,defaultShape){
 var used=new Set(),options=[],defaultKey=defaultShape?defaultShape.join(','):'';
 var defaultPosition=defaultShape?Math.min.apply(null,defaultShape.filter(function(fret){return fret>0})):1;
 guitarVoicings(symbol,spec).forEach(function(option){
  if(options.length===4 || used.has(option.group) || option.shape.join(',')===defaultKey)return;
  if(option.group==='higher' && Math.abs(option.position-defaultPosition)<2)return;
  used.add(option.group);
  var descriptions={
   open:t('Doznívající otevřené struny','Ringing open strings'),
   barre:t('Barré hmat','Barre shape'),
   higher:t('Jiná poloha na hmatníku','Different neck position'),
   inversion:t('Obrat · bas ','Inversion · bass ')+czechNotes[option.bass]
  };
  options.push({symbol:symbol,shape:option.shape,description:descriptions[option.group]});
 });
 return options;
}
function likelyScale(symbols){
 var triads=symbols.map(chordSpec).filter(function(spec){return spec && ['','maj','m'].includes(spec.quality)});
 if(triads.length<3)return null;
 var scores=czechNotes.map(function(_,root){
  var notes=[0,2,4,5,7,9,11].map(function(interval){return (root+interval)%12});
  var matching=triads.filter(function(spec){return spec.tones.every(function(tone){return notes.includes(tone)})});
  return {root:root,notes:notes,count:matching.length};
 }).sort(function(a,b){return b.count-a.count});
 return scores[0].count>scores[1].count && scores[0].count>=triads.length*.75?scores[0]:null;
}
function harmonicOptions(spec,scale){
 if(spec.slash || !['','maj','m'].includes(spec.quality))return [];
 var major=spec.quality!=='m',fifth=czechNotes[(spec.root+7)%12];
 var candidates=major?[
  ['add9',t('Jasnější zvuk s přidanou nónou','Brighter sound with an added ninth')],
  ['maj7',t('Jemné napětí velké septimy','Soft major-seventh tension')],
  ['/'+fifth,t('Jiný bas pro plynulý přechod','Different bass for a smoother transition')],
  ['6',t('Měkčí zvuk s velkou sextou','Softer sound with a major sixth')],
  ['sus2',t('Otevřený zvuk bez tercie','Open sound without the third')],
  ['sus4',t('Průchod s napětím kvarty','Suspended fourth for a passing chord')]
 ]:[
  ['m7',t('Měkčí mollový doprovod','Softer minor accompaniment')],
  ['madd9',t('Moll s doznívající nónou','Minor with a ringing ninth')],
  ['/'+fifth,t('Jiný bas pro plynulý přechod','Different bass for a smoother transition')]
 ];
 if(major && scale){
  var degree=(spec.root-scale.root+12)%12;
  var priorities={5:['sus2','maj7','6'],7:['sus4','add9','/'+fifth]}[degree];
  if(priorities)candidates.sort(function(a,b){
   var rank=function(entry){var index=priorities.indexOf(entry[0]);return index<0?priorities.length:index};
   return rank(a)-rank(b);
  });
 }
 var playable=[];
 candidates.some(function(candidate){
  var suffix=candidate[0],symbol=spec.name+(suffix[0]==='/'?spec.quality:'')+suffix;
  var variation=chordSpec(symbol);
  if(scale && !variation.tones.every(function(tone){return scale.notes.includes(tone)}))return false;
  if(!scale && suffix==='maj7')return false;
  var shape=guitarShape(symbol);
  if(shape)playable.push({symbol:symbol,shape:shape,description:candidate[1]});
  return playable.length===3;
 });
 return playable;
}
function chartCard(symbol,shape,description){
 var card=make('div',undefined,'chart');
 card.appendChild(make('b',symbol));
 if(shape){
  card.appendChild(guitarDiagram(shape));
  card.appendChild(make('small',shape.map(function(n){return n<0?'×':n}).join(' ')));
 }else card.appendChild(make('small',t('Hmat neurčen','Unknown shape')));
 if(description)card.appendChild(make('p',description));
 return card;
}
var chartSymbols=[], selectedChart='', chartMode='basic';
function showCharts(){
 var box=el('charts');
 clear(box);
 if(!el('chart-dialog').open || !chartSymbols.length)return;
 var picker=make('div',undefined,'chart-picker');
 var modes=make('div',undefined,'chart-modes');
 var panel=make('div',undefined,'chart-options');
 box.appendChild(picker);box.appendChild(modes);box.appendChild(panel);
 if(chartSymbols.indexOf(selectedChart)<0)selectedChart=chartSymbols[0];
 function draw(){
  var spec=chordSpec(selectedChart),shape=guitarShape(selectedChart);
  var modesAvailable=[
   ['basic',t('Základní hmat','Basic shape')],
   ['other',t('Další hmaty','Other shapes')],
   ['variation',t('Obměny akordu','Chord variations')]
  ].filter(function(mode){
   return mode[0]==='basic'||(spec&&(mode[0]==='other'||(!spec.slash&&['','maj','m'].includes(spec.quality))));
  });
  if(!modesAvailable.some(function(mode){return mode[0]===chartMode}))chartMode='basic';
  clear(modes);clear(panel);explanation.textContent='';
  modesAvailable.forEach(function(mode){
   var b=make('button',mode[1]);b.setAttribute('aria-pressed',String(chartMode===mode[0]));
   b.onclick=function(){chartMode=mode[0];draw();modes.querySelector('[aria-pressed=true]').focus({preventScroll:true})};
   modes.appendChild(b);
  });
  if(chartMode==='basic'){panel.appendChild(chartCard(selectedChart,shape));return}
  var other=chartMode==='other';
  explanation.textContent=other?t('Stejný akord v jiné poloze na hmatníku.','The same chord elsewhere on the fretboard.'):t('Jiný souzvuk k vyzkoušení. Zápis skladby zůstává stejný.','Try a different sound. The written arrangement stays the same.');
  var options=other?sameChordOptions(selectedChart,spec,shape):harmonicOptions(spec,likelyScale(chartSymbols));
  options.forEach(function(opt){panel.appendChild(chartCard(opt.symbol,opt.shape,opt.description))});
  if(!options.length)panel.appendChild(make('small',t('Další vhodný hmat nenalezen.','No suitable alternative found.')));
 }
 var explanation=make('p',undefined,'chart-explanation');
 box.insertBefore(explanation,panel);
 chartSymbols.forEach(function(symbol){
  var b=make('button',symbol);
  b.setAttribute('aria-pressed',String(selectedChart===symbol));
  b.onclick=function(){
   picker.querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false');
   selectedChart=symbol;b.setAttribute('aria-pressed','true');draw();
  };
  picker.appendChild(b);
 });
 draw();
}
var chartDialog=el('chart-dialog');
el('guitar').onclick=function(){
 selectedChart=chartSymbols[0];chartMode='basic';
 chartDialog.showModal();
 document.body.classList.add('chart-open');
 showCharts();
};
el('chart-close').onclick=function(){chartDialog.close()};
chartDialog.addEventListener('close',function(){
 document.body.classList.remove('chart-open');
});
chartDialog.addEventListener('click',function(event){
 if(event.target!==chartDialog)return;
 var rect=chartDialog.getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)chartDialog.close();
});

function songLabel(value){
 if(!english || !value)return value;
 var labels={'Text s akordy':'Lyrics and chords','Text bez akordů':'Lyrics only','Akordový doprovod':'Chord accompaniment','Refrén':'Chorus','Sloka':'Verse','Mezihra':'Interlude','PDF uvádí 3. pražec, původní název souboru uvádí 2.':'The PDF specifies fret 3; the original filename specifies fret 2.','Umístění doplněných akordů ve slokách je odvozené podle předchozí sloky.':'Added verse chord positions follow the preceding verse.'};
 var sections={'Závěr':'Ending','Sólo':'Solo','Sólo · banjo':'Banjo solo','Sólo · flétna':'Flute solo',
  'Recitativ':'Spoken','Recitativ · doprovod sloky':'Spoken · verse accompaniment','Recitativ · Krof':'Spoken · Krof',
  'Připojený úryvek · ověřit původ':'Appended fragment · check origin'};
 return labels[value] || sections[value] || value.replace(/^(\d+)\. sloka$/i,'Verse $1');
}
function render(){updateDice();personal.songControls();var s=current,score=el('score'),ch=[];clear(score);el('status').textContent='';renderSongNote(s);el('chords').textContent='';el('cap').textContent='';el('tools').style.display=s.cho?'flex':'none';el('text-size').value=size;score.style.fontSize=size+'px';el('play').hidden=!s.cho;
 el('title').textContent=s.title;
 el('artist').textContent=s.cho?artistLabel(s):s.artist;
 if(!s.cho){el('guitar').hidden=true;if(document.body.classList.contains('playing'))playMode(false)}
 var harmonicas=['C','','D','','E','F','','G','','A','','H'];
 var tuning=meta(s.cho||'','tuning');
 var notes=tuning.split(' ').map(function(note){return note==='B'?'H':note==='Bb'?'B':note}).join(' ');
 el('chart-tuning').hidden=!tuning || tuning==='E A D G B E';
 el('tuning').textContent=tuning && tuning!=='E A D G B E'?t('Ladění · ','Tuning · ')+notes:'';
 var sourceCapo=Number(meta(s.cho||'','capo'))||0;
 var capo=capoSetting(sourceCapo);
 var harp=typeof s.minor==='number'?harmonicas[(s.minor+shift+capo-sourceCapo+27)%12]:'';
 el('harp').textContent=harp?t('Foukací harmonika · ','Harmonica · ')+harp+t(' dur (4. poloha)',' major (4th position)'):'';
 el('harp-setting').hidden=!harp;
 el('show-harp').checked=get('harp.'+songKey(s),'1')!=='0';
 el('harp').hidden=!harp || !el('show-harp').checked;
 score.lang=/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(s.lyricsLanguage||'')?s.lyricsLanguage:document.documentElement.lang;
 if(s.cho){if(capo>0)el('cap').textContent=t('Kapodastr · '+capo+'. pražec','Capo · fret '+capo);
 var rows=s.cho.split(/\r?\n/), verseLabel=false,sectionName='',tab=null;
 rows.forEach(function(line,i){
  var d=directive(line);
  if(d && d[1]==='image'){
   var source=/^src="(tabs\/[a-z0-9-]+\.png)"$/.exec(d[2]||'');
   if(source && s.tabImages && s.tabImages[source[1]]){
    var panel=make('details'),pic=make('img');panel.appendChild(make('summary',t('Tabulatura','Guitar tab')));
    pic.alt=t('Prstoklad z předlohy','Fingering from the source arrangement');
    pic.src='data:image/png;base64,'+s.tabImages[source[1]];pic.style.maxWidth='100%';panel.appendChild(pic);score.appendChild(panel);
   }
   return;
  }
  if(d && /^(start_of_tab|sot)$/.test(d[1])){
   var details=make('details');details.appendChild(make('summary',t('Tabulatura','Guitar tab')));
   tab=make('pre');tab.style.overflowX='auto';details.appendChild(tab);score.appendChild(details);return;
  }
  if(d && /^(end_of_tab|eot)$/.test(d[1])){tab=null;return}
  if(tab){tab.appendChild(document.createTextNode(line+'\n'));return}
  if(!line.trim()||/^\s*#/.test(line))return;
  if(d){
   var lbl={start_of_chorus:'Refrén',soc:'Refrén',start_of_verse:'Sloka',sov:'Sloka',start_of_bridge:'Mezihra'};
   if(d[1]==='comment'||d[1]==='c'||lbl[d[1]]){
    var heading=d[2]||lbl[d[1]]||'';sectionName=heading;verseLabel=/sloka|verse/i.test(heading);
    var label=make('div',songLabel(heading),'section');
    if(s.review && s.review[i+1]){label.dataset.sourceLine=i;label.dataset.section=heading;label.tabIndex=-1}
    score.appendChild(label);
   }
   return;
  }
  var row=drawLine(line,s.lang||'en',ch),next=rows[i+1]||'';
  row.dataset.sourceLine=i;row.dataset.section=sectionName;row.tabIndex=-1;
  if(verseLabel && /^\s*(?:\[[^\]]+\]\s*)+$/.test(line) && next.trim() && !/[{}\[\]]/.test(next) && !/^\s*#/.test(next)){
   row.className+=' progression';
   var lyric=make('div',next.trim(),'progression-text');lyric.dataset.sourceLine=i+1;lyric.dataset.section=sectionName;lyric.tabIndex=-1;row.appendChild(lyric);
  }else if(i && score.lastChild && score.lastChild.classList.contains('progression') && /^\s*(?:\[[^\]]+\]\s*)+$/.test(rows[i-1]))return;
  // Respect stanza breaks between sung lines without detaching a chord-only line.
  if(i && !rows[i-1].trim() && score.lastChild && score.lastChild.classList.contains('line')){
   var previous=i-1;
   while(previous>=0 && !rows[previous].trim())previous--;
   function hasLyric(value){return /[A-Za-zÀ-ž]/.test(value.replace(/\[[^\]]*\]/g,''))}
   if(previous>=0 && hasLyric(rows[previous]) && hasLyric(line))row.style.marginTop='.9em';
  }
  score.appendChild(row);
 });
 groupStanzas(score);
 var firstLine=score.querySelector('.line');
 if(firstLine){firstLine.tabIndex=0;firstLine.setAttribute('aria-describedby','score-keys')}
 markChecks(score);markReports(score);compactRepeats(score,rows);schedulePages();
 chartSymbols=ch;el('guitar').hidden=!ch.length;el('chords').textContent=ch.join(' · ');showCharts();el('pitch').textContent=pitchText(shift);el('pitch-hint').hidden=!shift;el('pitch-hint').textContent=pitchText(shift);el('small').disabled=size<=14;el('big').disabled=size>=40;el('down').disabled=shift<=-12;el('up').disabled=shift>=12}
}
var settingKinds=['capo','pitch','zoom','tempo','speed','harp'],songAliases=new Map();
function songKey(song){return song.id?'id:'+song.id:song.file}
function resolveSongKey(key){return songAliases.get(key)||key}
function indexSongSettings(){
 songAliases=new Map();
 // An earlier filename still identifies its original arrangement if the name is reused.
 songs.forEach(function(song){
  (song.legacyFiles||[]).forEach(function(file){songAliases.set(file,songKey(song))});
 });
 songs.forEach(function(song){
  if(!songAliases.has(song.file))songAliases.set(song.file,songKey(song));
 });
 try{
  // Avoid thousands of synchronous storage reads on a fresh device.
  var storedKeys=new Set();
  for(var i=0;i<localStorage.length;i++)storedKeys.add(localStorage.key(i));
  songAliases.forEach(function(key,file){
   if(key===file)return;
   settingKinds.forEach(function(kind){
    var legacy='zpevnik.'+kind+'.'+file, target='zpevnik.'+kind+'.'+key;
    if(!storedKeys.has(legacy))return;
    var value=localStorage.getItem(legacy);
    if(value===null)return;
    if(localStorage.getItem(target)===null)localStorage.setItem(target,value);
    localStorage.removeItem(legacy);
   });
  });
 }catch(ignore){}
}
function capoSetting(original){
 var select=el('capo-fret'),stored=get('capo.'+songKey(current),'');
 clear(select);
 function option(value,label){
  var item=make('option',label);item.value=value;select.appendChild(item);
 }
 option('',t('Dle předlohy','As written')+' ('+original+')');
 option('0',t('Bez kapodastru','No capo'));
 for(var fret=1;fret<=12;fret++)option(String(fret),String(fret));
 select.value=/^(?:[0-9]|1[0-2])$/.test(stored)?stored:'';
 return select.value===''?original:Number(select.value);
}
el('capo-fret').onchange=function(){
 try{
  var key='zpevnik.capo.'+songKey(current);
  if(this.value==='')localStorage.removeItem(key);
  else localStorage.setItem(key,this.value);
  render();
 }catch(error){
  render();el('status').textContent=t('Kapodastr se nepodařilo uložit.','Could not save the capo setting.');
 }
};
el('show-harp').onchange=function(){
 try{
  localStorage.setItem('zpevnik.harp.'+songKey(current),this.checked?'1':'0');
  el('harp').hidden=!this.checked;
 }catch(error){
  this.checked=!this.checked;
  el('status').textContent=t('Nastavení harmoniky se nepodařilo uložit.','Could not save harmonica visibility.');
 }
};
function storedPitch(){
 var value=get('pitch.'+songKey(current),null);
 return value!==null && /^-?\d+$/.test(value) && Math.abs(Number(value))<=12?Number(value):null;
}
function pitchText(n){return (n>0?'+':'')+n}
function showSongSettings(open){
 el('song-settings').hidden=!open;
 el('song-settings-button').setAttribute('aria-expanded',String(open));
}
el('song-settings-button').onclick=function(){showSongSettings(el('song-settings').hidden)};
function setPitch(value){
 var next=Math.max(-12,Math.min(12,value));
 try{
  var key='zpevnik.pitch.'+songKey(current);
  if(next===0)localStorage.removeItem(key);else localStorage.setItem(key,String(next));
 }catch(error){el('status').textContent=t('Transpozici se nepodařilo uložit.','Could not save transposition.');return}
 shift=next;render();
}
function loadTempo(){
 el('scroll-speed').value=get('speed.'+songKey(current),get('scroll-speed','25'));
 updateSpeed();
 var written=Number(meta(current.cho||'','tempo'));
 var fallback=validSetting('tempo',written)?written:get('beat-tempo','90');
 el('beat-tempo').value=get('tempo.'+songKey(current),fallback);
 updateTempo();
}
function loadSongSettings(){
 loadTempo();
 showSongSettings(false);
 shift=storedPitch()||0;
 size=Math.min(40,Math.max(14,Number(get('zoom.'+songKey(current),get('text','21')))||21));
}
var pages=[],pageTail,layoutFrame=0,measuredWidth=0;
function pageIndexAt(position){
 return pages.findIndex(function(page,i){
  return !pages[i+1] || Math.floor(pages[i+1].start)>position+.49;
 });
}
function pageState(){
 if(!document.body.classList.contains('playing'))return;
 var area=el('score'),position=area.scrollTop;
 var index=pageIndexAt(position),currentPage=pages[index];
 var label=currentPage?t('Strana ','Page ')+(index+1)+t(' z ',' of ')+pages.length:'';
 var counter=el('page-count');
 if(counter.textContent!==label)counter.textContent=label;
 var page=!scrollFrame && currentPage && Math.abs(Math.floor(currentPage.start)-position)<.5 && currentPage;
 var gap=page?Math.max(0,area.clientHeight-(page.end-position)):0;
 var frame=el('score-frame');
 // Avoid invalidating the entire score on every pixel of auto-scroll.
 var topGap=page?Math.max(0,page.start-position):0;
 if(frame.style.getPropertyValue('--page-gap')!==gap+'px')frame.style.setProperty('--page-gap',gap+'px');
 if(frame.style.getPropertyValue('--page-top-gap')!==topGap+'px')frame.style.setProperty('--page-top-gap',topGap+'px');
 var prev=el('prev-page'),next=el('next-page');
 var first=position<=0,last=!pages.length || position>=Math.floor(pages[pages.length-1].start)-.5;
 if(first && !last && document.activeElement===prev)next.focus({preventScroll:true});
 if(last && !first && document.activeElement===next)prev.focus({preventScroll:true});
 if(prev.disabled!==first)prev.disabled=first;
 if(next.disabled!==last)next.disabled=last;
}
// Choose line ends from the lyrics. Chord widths constrain what fits, but don't
// determine the phrase length. A complete verse line always wins if it fits.
function phraseBreaks(words,width,unit,cs){
 var best=[],next=[],n=words.length;
 best[n]=0;
 for(var i=n-1;i>=0;i--){
  var used=i?unit:0,letters=0,score=Infinity;
  for(var j=i;j<n;j++){
   var word=words[j],text=word.lyric;
   used+=word.width+(j>i?unit-words[j-1].reclaim:0);
   if(used>width && j>i)break;
   letters+=text.length+(text && j>i?1:0);
   var cost=best[j+1]+100+36*Math.pow(1-Math.min(1,letters*unit/width),2);
   if(!letters)cost+=100;
   if(j<n-1){
    if(/[.!?…,:;–—]$/.test(text))cost-=12;
    if(cs && /^(?:a|i|k|o|s|u|v|z|ke|na|do|za|po|ve|ze|od|pro|bez|před|pod|nad)$/i.test(text))cost+=35;
    if(!cs && /^(?:a|an|the|of|to|in|and|my|your|for|with)$/i.test(text))cost+=25;
    if(cs && /^(?:se|je|jsou|bych|bys|jsme|dvě|dva)$/i.test(text))cost+=7;
    if(cs && /^(?:a|ale|když|že|po|na|do|pro|od|za|bez|před|pod|nad)$/i.test(words[j+1].lyric))cost-=5;
    if(!cs && /^(?:but|and|when|if|that|with|for|from)$/i.test(words[j+1].lyric))cost-=4;
    if(!words[j+1].lyric)cost+=32;
    if(cs && /^(?:se|si|mě|mi|tě|ti|ho|jsem|jsi)$/i.test(words[j+1].lyric))cost+=9;
   }
   if(cost<score){score=cost;next[i]=j+1}
  }
  best[i]=score;
 }
 var breaks=[];
 for(var k=next[0];k<n;k=next[k])breaks.push(k);
 return breaks;
}
function wrapVerses(area){
 var first=area.querySelector('.line');
 if(!first || !first.clientWidth)return;
 var width=first.getBoundingClientRect().width;
 if(first.wrapWidth===width && first.wrapSize===size)return;
 first.wrapWidth=width;first.wrapSize=size;
 var unit=parseFloat(getComputedStyle(first).fontSize)*.605,plans=[];
 // Read all geometry before writing breaks so the tablet lays out the song once.
 Array.prototype.forEach.call(area.querySelectorAll('.line:not(.progression)'),function(row){
  var words=Array.from(row.querySelectorAll('.word'));
  if(words.length<2 || !words.some(function(word){return word.lyric}))return;
  var metrics=words.map(function(word,i){
   // Use free space above the following syllables, stopping before their first chord.
   var following=words[i+1],tail=parseFloat(word.style.paddingRight)||0;
   // The ordinary inter-word space also fits under a trailing chord.
   var reclaim=tail && following?Math.min(tail,following.freePrefix+(word.lyric && following.lyric?1:0))*unit*.98:0;
   return {lyric:word.lyric,width:word.getBoundingClientRect().width,reclaim:reclaim};
  });
  var breaks=phraseBreaks(metrics,width,unit,area.lang==='cs');
  plans.push({row:row,words:words,metrics:metrics,breaks:breaks});
 });
 plans.forEach(function(plan){
  var row=plan.row;
  Array.prototype.forEach.call(row.querySelectorAll('.verse-break'),function(br){br.remove()});
  Array.prototype.forEach.call(row.querySelectorAll('.continuation'),function(word){word.classList.remove('continuation')});
  row.classList.toggle('wrapped-verse',plan.breaks.length>0);
  plan.metrics.forEach(function(word,i){
   if(word.reclaim)plan.words[i].style.marginRight=plan.breaks.indexOf(i+1)<0?-word.reclaim+'px':'';
  });
  plan.breaks.forEach(function(index){
   var word=plan.words[index];
   row.insertBefore(make('br',undefined,'verse-break'),word);
   if(plan.metrics[index].width<width-unit)word.classList.add('continuation');
  });
 });
}
function scoreBreaks(area,positions){
 var origin=area.getBoundingClientRect().top-area.scrollTop;
 var breaks=[0],keepHeading=false;
 Array.prototype.forEach.call(area.querySelectorAll('.stanza-block > *'),function(row,index){
  var rect=row.getBoundingClientRect(),top=rect.top-origin;
  positions.push({row:row,top:top,bottom:rect.bottom-origin});
  if(index && !keepHeading)breaks.push(top);
  keepHeading=row.classList.contains('section') && !row.classList.contains('repeat-cue');
  if(!row.classList.contains('line'))return;
  // Keep a wrapped line on one page, including its heading if there is one.
  if(rect.bottom-origin-Math.floor(breaks[breaks.length-1])<=area.clientHeight)return;
  // Inline-block words keep a chord with its lyric. Words in the same visual
  // row can have different heights, so combine their overlapping rectangles.
  var bands=[];
  for(var i=0;i<row.children.length;i++){
   var word=row.children[i];
   if(!word.classList.contains('word'))continue;
   var rect=word.getBoundingClientRect(),last=bands[bands.length-1];
   if(last && rect.top<last.bottom-.5){
    last.top=Math.min(last.top,rect.top);last.bottom=Math.max(last.bottom,rect.bottom);
   }else bands.push({top:rect.top,bottom:rect.bottom});
  }
  bands.slice(1).forEach(function(band){breaks.push(band.top-origin)});
  var lyric=row.querySelector('.progression-text');
  if(lyric){
   // Keep the opening lyric with the progression. Later wraps can start a page.
   var range=document.createRange();range.selectNodeContents(lyric);
   if(lyric.lastElementChild && lyric.lastElementChild.classList.contains('check-mark'))range.setEndBefore(lyric.lastElementChild);
   var leading=(parseFloat(getComputedStyle(lyric).lineHeight)-parseFloat(getComputedStyle(lyric).fontSize))/2;
   Array.from(range.getClientRects()).slice(1).forEach(function(rect){breaks.push(rect.top-origin-leading)});
  }
 });
 return Array.from(new Set(breaks)).sort(function(a,b){return a-b});
}
function measurePages(){
 layoutFrame=0;
 wrapVerses(el('score'));
 if(!document.body.classList.contains('playing'))return;
 var area=el('score'),position=area.scrollTop,height=area.clientHeight;
 if(!height)return;
 var oldPage=pages[pageIndexAt(position)];
 var wasPaged=oldPage && Math.abs(Math.floor(oldPage.start)-position)<.5;
 var anchor=wasPaged && position>0 && measuredWidth!==area.clientWidth && oldPage.anchor;
 measuredWidth=area.clientWidth;
 if(pageTail)pageTail.remove();
 var positions=[],breaks=scoreBreaks(area,positions),end=area.scrollHeight,index=0,start=0;
 pages=[];
 // If most of a page is filled, start a short stanza intact on the next page.
 var stanzas=[];
 positions.forEach(function(pos){
  var block=pos.row.parentNode,last=stanzas[stanzas.length-1];
  if(!last || last.block!==block)stanzas.push({block:block,top:pos.top,bottom:pos.bottom});
  else last.bottom=pos.bottom;
 });
 var stanzaIndex=0;
 // An oversized item such as a tab image
 // gets consecutive viewports with overlap so its entire content is reachable.
 while(Math.floor(start)+height<end){
  var limit=Math.floor(start)+height;
  while(index+1<breaks.length && breaks[index+1]<=limit)index++;
  var fits=Math.floor(breaks[index])>Math.floor(start);
  var boundary=fits?breaks[index]:limit;
  while(stanzaIndex+1<stanzas.length && stanzas[stanzaIndex+1].top<=boundary)stanzaIndex++;
  var stanza=stanzas[stanzaIndex];
  if(fits && stanza && stanza.top-start>=height*.55 && stanza.bottom>limit &&
     stanza.bottom-Math.floor(stanza.top)<=height && breaks.indexOf(stanza.top)!==-1)boundary=stanza.top;
  pages.push({start:start,end:boundary});
  var overlap=Math.min(24,Math.floor(height/4));
  start=fits?boundary:boundary-overlap;
 }
 pages.push({start:start,end:end});
 // On rotation the same pixel offset can be several verses away. Keep the
 // source row that was visible at the start of the active page in view.
 var at=0;
 pages.forEach(function(page){
  while(at+1<positions.length && positions[at+1].top<=page.start+.5)at++;
  page.anchor=positions[at] && positions[at].row;
 });
 if(anchor){
  var entry=positions.find(function(item){return item.row===anchor});
  if(entry)position=entry.top;
 }
 pageTail=make('div');
 pageTail.setAttribute('aria-hidden','true');
 pageTail.style.height=Math.max(0,Math.ceil(start)+height-end)+'px';
 area.appendChild(pageTail);
 el('score-frame').style.setProperty('--score-scrollbar',(area.offsetWidth-area.clientWidth)+'px');
 if(wasPaged){
  var containing=pages[pageIndexAt(position)];
  area.scrollTop=Math.floor(containing.start);
 }else area.scrollTop=position;
 pageState();
}
function schedulePages(){
 if(!layoutFrame)layoutFrame=requestAnimationFrame(measurePages);
}
var scrollFrame=0, previousTick=0, scrollRemainder=0, touchingScore=false, resumeAfter=0;
var scrollArea=el('score');
function configureSlider(id,unit,onChange){
 var input=el(id),output=document.querySelector('output[for="'+id+'"]');
 input.value=get(id,input.value);
 function update(){
  output.textContent=input.value+' '+unit;
  if(onChange)onChange(Number(input.value));
 }
 input.oninput=function(){
  update();
  save((id==='beat-tempo'?'tempo.':'speed.')+songKey(current),input.value);
 };
 update();
 return update;
}
var updateSpeed=configureSlider('scroll-speed','px/s');
var updateTempo=configureSlider('beat-tempo','BPM',function(bpm){el('beat').style.setProperty('--beat-period',(60000/bpm)+'ms')});
var countTimer=0;
el('scroll-delay').checked=get('scroll-delay','0')==='1';
el('scroll-delay').onchange=function(){save('scroll-delay',this.checked?'1':'0')};
function setAutoScroll(on){
 clearInterval(countTimer);countTimer=0;
 el('scroll-countdown').hidden=true;
 cancelAnimationFrame(scrollFrame);
 previousTick=0;scrollRemainder=0;resumeAfter=0;
 scrollFrame=on?requestAnimationFrame(scrollTick):0;
 el('auto-scroll').setAttribute('aria-pressed',String(on));
 pageState();
}
function scrollTick(now){
 var elapsed=previousTick?Math.min(80,now-previousTick):0;
 previousTick=now;
 if(!touchingScore && now>=resumeAfter && !selectedLine && !document.hidden){
  resumeAfter=0;
  var bottom=scrollArea.scrollHeight-(pageTail?pageTail.offsetHeight:0)-scrollArea.clientHeight;
  if(scrollArea.scrollTop>=bottom-0.5){setAutoScroll(false);return}
  scrollRemainder+=Number(el('scroll-speed').value)*elapsed/1000;
  var step=Math.floor(scrollRemainder);
  if(step){scrollArea.scrollTop=Math.min(bottom,scrollArea.scrollTop+step);scrollRemainder-=step}
 }
 scrollFrame=requestAnimationFrame(scrollTick);
}
function yieldToScroll(){if(scrollFrame)resumeAfter=performance.now()+700}
scrollArea.addEventListener('touchstart',function(){touchingScore=true;yieldToScroll()},{passive:true});
function releaseTouch(e){touchingScore=e.touches.length>0;yieldToScroll()}
scrollArea.addEventListener('touchend',releaseTouch);
scrollArea.addEventListener('touchcancel',releaseTouch);
scrollArea.addEventListener('wheel',yieldToScroll,{passive:true});
scrollArea.addEventListener('scroll',function(){if(resumeAfter)yieldToScroll()});
function setMetronome(on){
 el('metronome').setAttribute('aria-pressed',String(on));
 el('beat').hidden=!on;
}
el('auto-scroll').onclick=function(){
 if(scrollFrame || countTimer){setAutoScroll(false);return}
 if(!el('scroll-delay').checked){setAutoScroll(true);return}
 var seconds=3,badge=el('scroll-countdown');
 badge.hidden=false;badge.textContent=seconds;
 el('auto-scroll').setAttribute('aria-pressed','true');
 countTimer=setInterval(function(){
  seconds--;
  if(!seconds)setAutoScroll(true);
  else badge.textContent=seconds;
 },1000);
};
document.addEventListener('visibilitychange',function(){
 if(document.hidden && countTimer)setAutoScroll(false);
});
el('metronome').onclick=function(){setMetronome(el('beat').hidden)};
el('play-controls-toggle').onclick=function(){
 var controls=el('play-controls');
 controls.hidden=!controls.hidden;
 this.setAttribute('aria-expanded',String(!controls.hidden));
 schedulePages();
};
// Keep the score visible during play. iOS may revoke a lock when Safari is hidden.
var screenLock=null,lockPending=false;
function syncScreenLock(){
 if(!navigator.wakeLock || !isAppleTouch)return;
 if(document.hidden || !document.body.classList.contains('playing')){
  if(screenLock){screenLock.release().catch(function(){});screenLock=null}
  return;
 }
 if(screenLock || lockPending)return;
 lockPending=true;
 navigator.wakeLock.request('screen').then(function(lock){
  lockPending=false;screenLock=lock;
  lock.addEventListener('release',function(){if(screenLock===lock)screenLock=null});
  if(document.hidden || !document.body.classList.contains('playing'))syncScreenLock();
 }).catch(function(){lockPending=false});
}
document.addEventListener('visibilitychange',syncScreenLock);
function playMode(on){
 expandPlayNote(false);
 if(on)songScroll=window.pageYOffset;
 if(!on){
  setAutoScroll(false);setMetronome(false);touchingScore=false;
  el('play-controls').hidden=true;el('play-controls-toggle').setAttribute('aria-expanded','false');
 }
 document.body.classList.toggle('playing',on);
 refreshSky();
 syncScreenLock();
 el('play').setAttribute('aria-pressed',String(on));
 el('play').textContent=on?t('Zavřít hraní','Exit play mode'):t('Hrát','Play');
 el('score').scrollTop=0;
 pages=[];
 schedulePages();
 if(on)el('exit-play').focus()
 else if(pageTail){pageTail.remove();pageTail=null}
 el('playing-title').textContent=current.title;
 window.scrollTo(0,on?0:songScroll);
}
el('play').onclick=function(){prepareHistory();pushView('play');playMode(true)};
el('exit-play').onclick=backView;
function turnPage(direction){
 yieldToScroll();
 var area=el('score');
 if(layoutFrame){cancelAnimationFrame(layoutFrame);measurePages()}
 var position=area.scrollTop,ordered=direction>0?pages:pages.slice().reverse();
 var target=ordered.find(function(page){return (Math.floor(page.start)-position)*direction>.5});
 if(target)area.scrollTop=Math.floor(target.start);
 pageState();
}
el('score').addEventListener('scroll',pageState);
el('score').addEventListener('toggle',schedulePages,true);
el('score').addEventListener('load',schedulePages,true);
window.addEventListener('resize',schedulePages);
if(window.ResizeObserver){
 var scoreObserver=new ResizeObserver(schedulePages);
 scoreObserver.observe(el('score-frame'));
 scoreObserver.observe(el('score'));
}
el('prev-page').onclick=function(){turnPage(-1)};
el('next-page').onclick=function(){turnPage(1)};
function groupStanzas(score){
 var nodes=Array.prototype.slice.call(score.children),group=null,number=0;
 nodes.forEach(function(row){
  if(!group||row.classList.contains('section')||row.style.marginTop){
   group=make('div',undefined,'stanza-block');group.dataset.block=++number;score.appendChild(group);
  }
  group.appendChild(row);
 });
 // Number unlabelled verses only where the song has a repeated stanza structure.
 // Preserve explicit verse numbers, instrumental passages and section names.
 if(nodes.some(function(node){return node.classList.contains('section') && /sloka|verse|^\d+[.)]/i.test(node.textContent)}))return;
 var verses=Array.from(score.children).filter(function(block){
  if(block.children.length<3 || block.querySelector('.section,details,.progression'))return false;
  return Array.from(block.children).filter(function(line){
   return Array.from(line.children).some(function(w){return /[A-Za-zÀ-ž]{2}/.test(w.lyric||'')});
  }).length>=3;
 });
 if(verses.length<2)return;
 verses.forEach(function(block,i){
  var title=t((i+1)+'. sloka','Verse '+(i+1));
  block.firstElementChild.style.marginTop='';
  block.insertBefore(make('div',title,'section auto-verse'),block.firstChild);
  Array.prototype.forEach.call(block.children,function(line){line.dataset.section=title});
 });
}
/* include:repeats.js */
/* include:report-schema.js */
/* include:report-device.js */
/* include:public-reports.js */
var notePrefix='zpevnik.line-note.',selectedLine=null,triggerRow=null;
// Advisory markers belong to one revision and never change ChordPro text.
var checksToggle=el('show-checks');
checksToggle.checked=get('show-checks','1')==='1';
checksToggle.onchange=function(){
 save('show-checks',this.checked?'1':'0');
 el('score').classList.toggle('checks-off',!this.checked);
 refreshLibraryMarkers();
 schedulePages();
};
function reviewPrompt(code){
 switch(code){
  case 'hold':return ['wrong-chord',t('Zde je navržené držení předchozího akordu. Sedí při hraní až do další změny?', 'This passage suggests holding the previous chord. Does it work until the next change?')];
  case 'fragment':return ['section-break',t('Patří tento úryvek ke skladbě? Ověř také doprovod podle připojených akordů.', 'Does this fragment belong to this song? Check the accompaniment against the attached chord chart too.')];
  case 'placement':return ['move-chord',t('Sedí nástupy doplněných akordů v této části?', 'Do the added chord changes line up in this section?')];
  case 'harmony':return ['wrong-chord',t('Sedí upravený doprovod při hraní?', 'Do the revised chords sound right when played?')];
  case 'keychange':return ['wrong-chord',t('Vrací se doprovod po změně tóniny už tady do F?', 'Does the accompaniment return to F here after the key change?')];
  case 'ocr':return ['lyrics',t('Je text správně přepsaný z předlohy?', 'Was this line transcribed correctly?')];
  case 'variant':return ['wrong-chord',t('Sedí v tomto opakování akordy i jejich pořadí?', 'Are the chords and their order correct in this repeat?')];
  case 'repeat':return ['missing-chord',t('Jsou v opakování všechny potřebné akordy?', 'Are all the chords present in this repeat?')];
  case 'missing':return ['missing-chord',t('Má tato část pokračovat bez akordů?', 'Should this passage continue without chord symbols?')];
  case 'plain':return ['missing-chord',t('Mají tyto akordy zůstat přímo v textu?', 'Should these chords stay inline with the lyrics?')];
  case 'section':return ['section-break',t('Stačí tu pokyn k opakování?', 'Is a repeat cue enough here?')];
  case 'word':return ['spacing',t('Jsou slova správně oddělená?', 'Are the words separated correctly?')];
  case 'gap':return ['spacing',t('Odpovídá mezera načasování akordů?', 'Does the spacing match the chord timing?')];
  case 'overlap':return ['spacing',t('Jsou sousední akordy dobře čitelné?', 'Can you read the adjacent chords clearly?')];
  case 'footer':return ['lyrics',t('Patří tento text do písně?', 'Does this text belong in the song?')];
  case 'anchor':return ['move-chord',t('Je poslední D na správném slově a platí až do konce řádku?', 'Is the last D on the right word and held to the end of the line?')];
  case 'notation':return ['wrong-chord',t('Jsou značky a závorky správně?', 'Are the symbols and brackets correct?')];
 }
}
function validReviewCode(value){
 return typeof value==='string' && /^[a-z]+(?::[1-9]\d{0,4})?$/.test(value) && !!reviewPrompt(value.split(':')[0]);
}
function markChecks(score){
 score.classList.toggle('checks-off',!checksToggle.checked);
 score.classList.remove('has-checks','has-notes');
 var groups=reviewGroups(current);
 if(!groups.length)return;
 var rows=new Map();
 Array.prototype.forEach.call(score.querySelectorAll('[data-source-line]'),function(row){
  rows.set(Number(row.dataset.sourceLine)+1,row);
 });
 groups.forEach(function(group){
  var peers=[];
  group.forEach(function(item){
   var row=rows.get(item.line);
   if(!row)return;
   row.classList.add('check-line');
   row.reviewCodes=item.codes;
   row.reviewContext=item.context;
   row.checkPeers=peers;
   peers.push(row);
  });
  if(!peers.length)return;
  score.classList.add('has-checks');
  addLineButton(peers[0],Number(peers[0].dataset.sourceLine)+1);
 });
}
function addLineButton(row,line){
  row.classList.add('check-line');
  var button=make('button',undefined,'check-mark');
  button.type='button';button.lang=document.documentElement.lang;
  button.setAttribute('aria-haspopup','dialog');
  button.title=t('Zkontrolovat řádek ','Check line ')+line;
  button.setAttribute('aria-label',button.title);
  button.onclick=function(){openReport(row)};
  row.appendChild(button);
  return button;
}
function prepareCheck(row,lines){
 var codes=row.reviewCodes||[],messages=[],refs=[],kind='missing-chord';
 codes.forEach(function(value,i){
  var parts=value.split(':'),prompt=reviewPrompt(parts[0]),ref=Number(parts[1]);
  if(!i)kind=prompt[0];
  messages.push(prompt[1]);
  if(ref && lines[ref-1])refs.push(t('Pro srovnání · řádek ','Compare line ')+ref+'\n'+lines[ref-1]);
 });
 var check=el('report-check'),reference=el('report-reference'),select=el('report-kind');
 check.hidden=!codes.length;check.textContent=messages.join(' ');
 reference.hidden=!refs.length;reference.textContent=refs.join('\n');
 el('report-title').textContent=codes.length?t('Kontrola řádku','Check this line'):t('Připomínka k řádku','Report a line');
 var peers=row.checkPeers||[],multiple=peers.length>1;
 el('check-group').hidden=!multiple;
 el('check-group').textContent=multiple?t('Shodné řádky: ','Matching lines: ')+peers.map(function(peer){return Number(peer.dataset.sourceLine)+1}).join(', '):'';
 el('check-accept').textContent=multiple?t('✓ Potvrdit všechny výskyty','✓ Confirm all occurrences')+' ('+peers.length+')':t('✓ Označit řádek jako správný','✓ Mark this line as correct');
 el('check-confirmed').textContent=multiple?t('✓ Všechny shodné řádky jsou potvrzené','✓ All matching lines confirmed'):t('✓ Řádek už je označený jako správný','✓ Already marked as correct');
 el('report-kind-label').textContent=multiple?t('Typ chyby · jen řádek ','Issue type · only line ')+selectedLine.line:t('Typ chyby','Issue type');
 el('check-choice').hidden=!codes.length;
 el('check-accept').hidden=!codes.length || !!row.confirmed;
 el('check-confirmed').hidden=!row.confirmed;
 el('check-hint').hidden=!!row.confirmed;
 select.value=row.lastReportType||kind;
 if(!select.value)select.value=kind;
 if(codes.length)selectedLine.checks=codes;
}
function openReport(row,restoring){
 if(!row || selectedLine)return;
 if(!restoring){
  var state=history.state||{songbookView:document.body.classList.contains('playing')?'play':'song'};
  try{history.pushState(Object.assign({},state,{reportLine:Number(row.dataset.sourceLine)}),'')}catch(ignore){}
 }
 var index=Number(row.dataset.sourceLine),lines=current.cho.split(/\r?\n/);
 var focused=document.activeElement;
 row.returnControl=focused && focused.classList.contains('check-mark') && row.contains(focused)?focused:null;
 selectedLine={revision:current.revision||1,line:index+1};
 if(current.id)selectedLine.id=current.id;else selectedLine.file=current.file;
 triggerRow=row;publicReports.start();prepareCheck(row,lines);
 var saved=el('saved-notes');
 saved.hidden=!row.savedNotes;
 saved.textContent=row.savedNotes?t('Uložené poznámky','Saved notes')+'\n'+row.savedNotes.join('\n\n'):'';
 var section=row.dataset.section||t('Blok ','Block ')+row.closest('.stanza-block').dataset.block;
 el('report-context').textContent=[current.title,section,t('řádek ','line ')+(index+1)].join(' · ');
 el('report-text').textContent=lines[index];el('report-detail').value='';el('report-error').textContent='';
 el('report-overlay').hidden=false;
 el('report-form').scrollTop=0;
 el('report-title').focus({preventScroll:true});
 document.querySelector('main').setAttribute('inert','');
 document.querySelector('header').setAttribute('inert','');
}
function closeReport(){
 if(history.state && Number.isInteger(history.state.reportLine)){history.back();return}
 hideReport();
}
function hideReport(){
 el('report-overlay').hidden=true;selectedLine=null;
 document.querySelector('main').removeAttribute('inert');
 document.querySelector('header').removeAttribute('inert');
 if(triggerRow){(triggerRow.returnControl||triggerRow).focus({preventScroll:true});triggerRow=null}
}
el('report-cancel').onclick=closeReport;
var reportOverlay=el('report-overlay'),startedOnBackdrop=false;
reportOverlay.addEventListener('pointerdown',function(event){
 startedOnBackdrop=event.target===reportOverlay;
});
reportOverlay.addEventListener('click',function(event){
 if(event.target===reportOverlay && (startedOnBackdrop || !window.PointerEvent))closeReport();
 startedOnBackdrop=false;
});
el('check-accept').onclick=function(){if(selectedLine && selectedLine.checks)saveReport('as-written')};
el('report-form').onsubmit=function(event){
 event.preventDefault();if(!publicReports.active())saveReport(el('report-kind').value);
};
function saveReport(kind){
 if(!selectedLine || publicReports.active())return;
 var record=Object.assign({},selectedLine,{type:kind,created:new Date().toISOString()});
 if(shift)record.displayShift=shift;
 var detail=el('report-detail').value.trim();
 if(detail)record.detail=detail;
 if(kind==='as-written' && !detail)record.reviewContext=triggerRow.reviewContext;
 else delete record.reviewContext;
 try{
  var repeated=reports().some(function(old){
   return reportSong(old)===reportSong(record) && old.revision===record.revision && old.line===record.line &&
    old.type===record.type && old.detail===record.detail && (old.displayShift||0)===(record.displayShift||0) &&
    old.reviewContext===record.reviewContext && JSON.stringify(old.checks)===JSON.stringify(record.checks);
  });
  if(repeated){closeReport();return}
  localStorage.setItem(notePrefix+Date.now()+'.'+Math.random().toString(36).slice(2),JSON.stringify(record));
 }
 catch(error){el('report-error').textContent=t('Připomínku se nepodařilo uložit.','Could not save this report.');return}
 flagReported(triggerRow,record);closeReport();reportCount();
 refreshNoteIcons();
 if(reportLabel(record))schedulePages();
};
function reports(snapshot){
 var items=[];
 for(var i=0;i<localStorage.length;i++){
  var key=localStorage.key(i);
  if(!key || key.indexOf(notePrefix)!==0)continue;
  var record;
  try{record=JSON.parse(localStorage.getItem(key))}catch(ignore){continue}
  if(!record || !(typeof record.id==='string' || typeof record.file==='string') ||
     !Number.isInteger(record.line) || record.line<1)continue;
  var resolved=resolveSongKey(record.file);
  if(!record.id && resolved && resolved.indexOf('id:')===0){
   record.id=resolved.slice(3);
   try{localStorage.setItem(key,JSON.stringify(record))}catch(ignore){}
  }
  if(snapshot)snapshot.set(key,localStorage.getItem(key));
  items.push(record);
 }
 return items.sort(function(a,b){return String(a.created||'').localeCompare(String(b.created||''))});
}
function reportLabel(record){
 var detail=typeof record.detail==='string'?record.detail.trim():'';
 if(record.type==='as-written' && !detail)return '';
 var option=Array.prototype.find.call(el('report-kind').options,function(o){return o.value===record.type});
 var label=option?option.textContent:record.type==='as-written'?t('✓ Řádek je v pořádku','✓ Line confirmed'):'';
 return [label,detail].filter(Boolean).join(' · ');
}
function flagReported(row,record){
 // One confirmation covers the group. Personal feedback stays on its original line.
 if(record.type==='as-written' && row.checkPeers){
  row.checkPeers.forEach(function(peer){
   markReportedLine(peer,peer===row?record:{type:'as-written'});
  });
 }else{
  markReportedLine(row,record);
  if(row.checkPeers && row.checkPeers[0]!==row){
   var first=row.checkPeers[0];
   if(!first.savedNotes && !first.confirmed)first.querySelector('.check-mark').hidden=true;
  }
 }
}
function markReportedLine(row,record){
 row.classList.add('reported');
 if(record.type==='as-written')row.confirmed=true;
 var mark=row.lastElementChild,line=Number(row.dataset.sourceLine)+1;
 if(mark && !mark.classList.contains('check-mark'))mark=null;
 var label=reportLabel(record);
 if(label){
  if(!row.savedNotes)row.savedNotes=[];
  row.savedNotes.push(label);
  if(record.type!=='as-written')row.lastReportType=record.type;
  el('score').classList.add('has-notes');
  if(!mark)mark=addLineButton(row,line);
  if(!mark.classList.contains('saved-note')){
   mark.classList.add('saved-note');
   mark.appendChild(noteIcon(null,true));
  }
 }
 if(mark){
  mark.hidden=false;
  mark.title=(row.savedNotes?t('Připomínka na řádku ','Feedback on line '):t('Řádek označený jako správný','Line marked as correct')+' · ')+line;
  if(row.lastReportType)mark.title+=' · '+reportLabel({type:row.lastReportType});
  mark.setAttribute('aria-label',mark.title);
 }
}
function reportSong(record){
 return record.id?'id:'+record.id:resolveSongKey(record.file);
}
function matchReport(record,song){
 if(!song || reportSong(record)!==songKey(song))return null;
 var revision=song.revision||1;
 // Legacy line numbers and personal notes belong only to their source revision.
 if(record.type!=='as-written' || record.detail || !record.reviewContext)
  return (record.revision||1)===revision?record:null;
 if((record.revision||1)>revision)return null;
 var groups=reviewGroups(song);
 for(var i=0;i<groups.length;i++){
  var item=groups[i].find(function(entry){return entry.context===record.reviewContext});
  if(item)return Object.assign({},record,{revision:revision,line:item.line});
 }
 return null;
}
function markReports(score){
 try{
  reports().forEach(function(record){
   var r=matchReport(record,current);
   if(!r)return;
   var row=score.querySelector('[data-source-line="'+(r.line-1)+'"]');
   if(row)flagReported(row,r);
  });
 }catch(ignore){}
}
// Keep saved issues visible even if a line was also confirmed or has an audit prompt.
var lineReports=new Map();
function reportKey(item){
 return JSON.stringify([reportSong(item),item.revision||1]);
}
function reportCount(){
 var button=el('export-notes');
 lineReports.clear();
 try{
  var items=reports();
  var bySong=new Map();
  if(items.length)songs.forEach(function(s){bySong.set(songKey(s),s)});
  items.forEach(function(record){
   var r=matchReport(record,bySong.get(reportSong(record)));
   if(!r)return;
   var key=reportKey(r),state=lineReports.get(key);
   if(!state){
    state={issues:new Set(),confirmed:new Set(),hasNotes:false};
    lineReports.set(key,state);
   }
   if(r.type==='as-written')state.confirmed.add(r.line);
   else state.issues.add(r.line);
   if(reportLabel(r))state.hasNotes=true;
  });
  button.disabled=el('clear-notes').disabled=!items.length;
  button.textContent=t('Export připomínek','Export reports')+' ('+items.length+')';
 }
 catch(error){button.disabled=el('clear-notes').disabled=true}
}
var pendingReports=null;
function hideClearReports(){
 pendingReports=null;
 el('clear-confirm').hidden=true;
 el('clear-notes').hidden=false;
}
function reportMessage(message){
 var status=el('clear-result');
 status.textContent=message;
 status.hidden=false;
 status.focus();
}
el('clear-notes').onclick=function(){
 var entries=new Map();
 try{reports(entries)}catch(error){
  reportMessage(t('Připomínky se nepodařilo načíst.','Could not read reports.'));
  return;
 }
 if(!entries.size){reportCount();return}
 pendingReports=entries;
 this.hidden=el('clear-result').hidden=true;
 el('clear-question').textContent=t('Smazat všechny místní připomínky','Delete all local reports')+' ('+entries.size+')?';
 el('clear-confirm').hidden=false;
 el('clear-cancel').focus();
};
el('clear-cancel').onclick=function(){
 hideClearReports();
 el('clear-notes').focus();
};
el('clear-accept').onclick=function(){
 if(!pendingReports)return;
 var failed=false;
 try{
  pendingReports.forEach(function(value,key){
   if(localStorage.getItem(key)===value)localStorage.removeItem(key);
   else failed=true;
  });
 }catch(error){failed=true}
 hideClearReports();
 reportCount();
 refreshLibraryMarkers();
 if(current)render();
 reportMessage(failed?t('Některé záznamy se změnily nebo je nešlo smazat. Zkontroluj počet připomínek.','Some reports changed or could not be deleted. Check the report count.'):
  t('Místní připomínky byly smazány.','Local reports deleted.'));
};
function downloadJson(filename,data){
 var url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 var link=make('a');link.download=filename;link.href=url;document.body.appendChild(link);link.click();link.remove();
 setTimeout(function(){URL.revokeObjectURL(url)},30000);
}
function exportReport(record){
 var item={revision:record.revision,line:record.line,type:record.type};
 if(record.id)item.id=record.id;else item.file=record.file;
 if(record.detail)item.detail=record.detail;
 if(Array.isArray(record.checks))item.checks=record.checks;
 if(record.displayShift && /^(missing-chord|move-chord|wrong-chord)$/.test(record.type))item.displayShift=record.displayShift;
 return item;
}
el('export-notes').onclick=function(){downloadJson('songbook-reports.json',reports().map(exportReport))};
function settingsMessage(message){
 var status=el('settings-status');status.hidden=false;status.textContent=message;
}
function validSetting(kind,n){
 if(kind==='harp')return n===0 || n===1;
 return typeof n==='number' && Math.floor(n)===n && (kind==='speed'?n>=5 && n<=100:kind==='tempo'?n>=30 && n<=240:kind==='zoom'?n>=14 && n<=40:n<=12 && n>=(kind==='pitch'?-12:0));
}
el('export-settings').onclick=function(){
 try{
  var entries=Object.create(null);
  for(var i=0;i<localStorage.length;i++){
   var key=localStorage.key(i),match=/^zpevnik\.(capo|pitch|zoom|tempo|speed|harp)\.(.+)$/.exec(key);
   if(!match)continue;
   var raw=localStorage.getItem(key),n=Number(raw);
   if(raw!==String(n)||!validSetting(match[1],n))throw Error();
   var file=resolveSongKey(match[2]);
   if(!entries[file])entries[file]={};
   entries[file][match[1]]=n;
  }
  downloadJson('songbook-settings.json',{format:'kk-songbook-settings',version:2,songs:entries});
  settingsMessage(t('Záloha nastavení je připravená. Počet skladeb: ','Settings backup ready. Song count: ')+Object.keys(entries).length);
 }catch(error){settingsMessage(t('Nastavení se nepodařilo exportovat.','Could not export settings.'))}
};
function importSettings(data){
 if(!data || data.format!=='kk-songbook-settings' || [1,2].indexOf(data.version)<0 || !data.songs ||
    typeof data.songs!=='object' || Array.isArray(data.songs))throw Error();
 var files=Object.keys(data.songs),changes=new Map();
 files.forEach(function(file){
  var entry=data.songs[file];
  if(!file || !entry || typeof entry!=='object' || Array.isArray(entry) || !Object.keys(entry).length)throw Error();
  Object.keys(entry).forEach(function(kind){
   if(settingKinds.indexOf(kind)<0 || !validSetting(kind,entry[kind]))throw Error();
   var resolved=resolveSongKey(file),key='zpevnik.'+kind+'.'+resolved;
   if(file===resolved || !changes.has(key)){
    changes.set(key,{key:key,value:String(entry[kind]),previous:localStorage.getItem(key)});
   }
  });
 });
 changes=Array.from(changes.values());
 var written=0;
 try{
  for(;written<changes.length;written++)localStorage.setItem(changes[written].key,changes[written].value);
 }catch(error){
  while(written){
   var old=changes[--written];
   if(old.previous===null)localStorage.removeItem(old.key);else localStorage.setItem(old.key,old.previous);
  }
  throw error;
 }
 var active=songKey(current);
 if(settingKinds.some(function(kind){return changes.some(function(change){return change.key==='zpevnik.'+kind+'.'+active})})){
  shift=storedPitch()||0;
  loadTempo();
  size=Math.min(40,Math.max(14,Number(get('zoom.'+active,get('text','21')))||21));
  render();
 }
 return files.length;
}
el('import-settings').onclick=function(){el('settings-file').click()};
el('settings-file').onchange=function(){
 var file=this.files[0];if(!file)return;
 this.value='';
 var reader=new FileReader();
 function failed(){settingsMessage(t('Import se nezdařil. Vyber soubor s exportovaným nastavením skladeb.','Import failed. Choose a song settings backup.'))}
 reader.onload=function(){
  try{var count=importSettings(JSON.parse(reader.result));settingsMessage(t('Nastavení obnoveno. Počet skladeb: ','Settings restored. Song count: ')+count)}
  catch(error){failed()}
 };
 reader.onerror=failed;reader.readAsText(file);
};
function reportRow(target){
 var row=target.closest('.line,.section.check-line');if(!row)return null;
 if(target.closest('.progression-text'))return target.closest('.progression-text');
 return row;
}
var holdTimer,holdX,holdY;
function cancelHold(){clearTimeout(holdTimer)}
function startHold(e){
 cancelHold();var r=reportRow(e.target);if(!r)return;
 var point=e.touches?e.touches[0]:e;holdX=point.clientX;holdY=point.clientY;
 holdTimer=setTimeout(function(){openReport(r)},550);
}
var scoreBox=el('score');
// The outer thirds of the score turn pages. Leave the centre and controls alone.
var tapStart=null,lastTouch=0;
function beginPageTap(e){
 tapStart=null;
 if(!document.body.classList.contains('playing') || selectedLine ||
    e.target.closest('button,a,input,select,textarea,summary,details,[contenteditable=true]'))return;
 if(e.touches ? e.touches.length!==1 : (e.button!==0 || Date.now()-lastTouch<700))return;
 var p=e.touches?e.touches[0]:e;
 tapStart={x:p.clientX,y:p.clientY,top:scoreBox.scrollTop,time:Date.now()};
}
function cancelPageTap(){tapStart=null}
function movedPageTap(p){
 return Math.abs(p.clientX-tapStart.x)+Math.abs(p.clientY-tapStart.y)>12;
}
function endPageTap(e){
 if(e.changedTouches)lastTouch=Date.now();
 if(!tapStart)return;
 var p=e.changedTouches?e.changedTouches[0]:e;
 var valid=Date.now()-tapStart.time<400 && !movedPageTap(p) &&
  Math.abs(scoreBox.scrollTop-tapStart.top)<3 && !selectedLine && !pinch;
 cancelPageTap();
 if(!valid || !document.body.classList.contains('playing') || !window.getSelection().isCollapsed)return;
 var rect=scoreBox.getBoundingClientRect(),x=(p.clientX-rect.left)/rect.width;
 if(x<1/3 || x>2/3)turnPage(x<1/3?-1:1);
}
scoreBox.addEventListener('touchstart',beginPageTap,{passive:true});
scoreBox.addEventListener('touchmove',function(e){
 if(tapStart && (e.touches.length!==1 || movedPageTap(e.touches[0])))cancelPageTap();
},{passive:true});
scoreBox.addEventListener('touchcancel',cancelPageTap);
scoreBox.addEventListener('touchend',endPageTap);
scoreBox.addEventListener('mousedown',beginPageTap);
scoreBox.addEventListener('mouseup',endPageTap);
scoreBox.addEventListener('mouseleave',cancelPageTap);

scoreBox.addEventListener('touchstart',startHold);
scoreBox.addEventListener('touchmove',function(e){var p=e.touches[0];if(Math.abs(p.clientX-holdX)+Math.abs(p.clientY-holdY)>12)cancelHold()});
['touchend','touchcancel'].forEach(function(type){scoreBox.addEventListener(type,cancelHold)});
scoreBox.oncontextmenu=function(e){var r=reportRow(e.target);if(r){e.preventDefault();cancelHold();if(!selectedLine)openReport(r)}};
scoreBox.onkeydown=function(e){
 if(e.target.closest('button'))return;
 var row=reportRow(e.target);
 if(!row)return;
 if(e.key==='Enter'){e.preventDefault();openReport(row);return}
 if(!['ArrowDown','ArrowUp'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey)return;
 var lines=scoreBox.querySelectorAll('.line,.progression-text');
 var index=Array.prototype.indexOf.call(lines,row);
 var next=lines[index+(e.key==='ArrowDown'?1:-1)];
 if(index<0 || !next)return;
 e.preventDefault();e.stopPropagation();
 row.tabIndex=-1;next.tabIndex=0;next.focus();
 next.scrollIntoView({block:'nearest'});
};
document.addEventListener('keydown',function(e){
 if(!el('editor').hidden){if(e.key==='Escape'){e.preventDefault();personal.escape()}return}
 if(selectedLine){
  if(e.key==='Escape'){closeReport();return}
  if(e.key==='Tab'){
   var first=publicReports.active() || el('check-accept').hidden?el('report-kind'):el('check-accept'),last=el('report-cancel');
   if(e.shiftKey && (document.activeElement===first || document.activeElement===el('report-title'))){e.preventDefault();last.focus()}
   if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus()}
  }
  return;
 }
 if(!document.body.classList.contains('playing'))return;
 if(e.key==='Escape')backView();
 if(e.target.closest('input,select,textarea,[contenteditable=true]'))return;
 if(['PageDown','PageUp','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].indexOf(e.key)>=0){e.preventDefault();turnPage(['PageDown','ArrowRight','ArrowDown'].indexOf(e.key)>=0?1:-1)}
});

el('search').oninput=function(){
 var filters=this.parentNode.parentNode;
 showLibrarySettings(false);
 if(document.body.classList.contains('browse') && window.pageYOffset>0){
  var start=window.pageYOffset+filters.parentNode.querySelector('.library-top').getBoundingClientRect().bottom-headerHeight;
  if(window.pageYOffset>start)window.scrollTo(0,Math.max(0,start));
 }
 filterLibrary();
};
function saveZoom(){
 save('text',size);save('zoom.'+songKey(current),size);
}
function resize(d){size=Math.max(14,Math.min(40,size+d));saveZoom();render()}
var pinch=null;
function fingerDistance(points){
 var x=points[0].clientX-points[1].clientX,y=points[0].clientY-points[1].clientY;
 return Math.sqrt(x*x+y*y);
}
scoreBox.addEventListener('touchstart',function(e){
 if(e.touches.length!==2)return;
 cancelHold();var distance=fingerDistance(e.touches);
 if(distance>0){pinch={distance:distance,size:size};e.preventDefault()}
},{passive:false});
scoreBox.addEventListener('touchmove',function(e){
 if(!pinch||e.touches.length!==2)return;
 e.preventDefault();
 var nextSize=Math.max(14,Math.min(40,Math.round(pinch.size*fingerDistance(e.touches)/pinch.distance)));
 if(nextSize===size)return;
 size=nextSize;
 el('text-size').value=size;scoreBox.style.fontSize=size+'px';schedulePages();
},{passive:false});
function endPinch(e){
 if(pinch && e.touches.length<2){pinch=null;saveZoom();el('small').disabled=size<=14;el('big').disabled=size>=40;schedulePages()}
}
scoreBox.addEventListener('touchend',endPinch);
scoreBox.addEventListener('touchcancel',endPinch);
el('small').onclick=function(){resize(-2)};el('big').onclick=function(){resize(2)};
el('up').onclick=function(){setPitch(shift+1)};el('down').onclick=function(){setPitch(shift-1)};el('pitch').onclick=function(){setPitch(0)};
/* include:personal.js */
var cacheKey='zpevnik.library.v1';
function validateLibrary(data){
 if(!data || data.schema!==1 || !Number.isSafeInteger(data.version) || data.version<1 ||
    !Array.isArray(data.songs) || !data.songs.length || !Array.isArray(data.catalog))throw Error('format');
 if(!data.songs.every(function(s){return s && typeof s.title==='string' && typeof s.artist==='string' &&
    typeof s.file==='string' && s.file.length>0 &&
    ['sourceDate','sourceTimestamp','addedAt','lang','lyricsLanguage'].every(function(key){
     return s[key]===undefined || typeof s[key]==='string';
    }) &&
    (s.tabImages===undefined || (s.tabImages && typeof s.tabImages==='object' &&
     Object.keys(s.tabImages).every(function(key){return typeof s.tabImages[key]==='string'}))) &&
    (s.id===undefined || (typeof s.id==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s.id))) &&
    (s.legacyFiles===undefined || (Array.isArray(s.legacyFiles) &&
     s.legacyFiles.every(function(file){return typeof file==='string' && file.length>0}))) && typeof s.cho==='string' && s.cho.length>0 &&
    (!s.changes || (Array.isArray(s.changes) && s.changes.every(function(c){
     return c && typeof c.author==='string' && typeof c.revision==='number' && typeof c.date==='string' && isFinite(Date.parse(c.date));
    })))}) ||
    new Set(data.songs.map(songKey)).size!==data.songs.length ||
    new Set(data.songs.map(function(s){return s.file})).size!==data.songs.length ||
    !data.catalog.every(function(r){return r && typeof r.name==='string'}))throw Error('format');
}
function useLibrary(data){
 var known=new Map(songs.map(function(song){return [song.file,song]}));
 songs=data.songs.map(function(song){
  var previous=known.get(song.file);
  if(song.id || !previous || !previous.id)return song;
  return Object.assign({},song,{id:previous.id,legacyFiles:previous.legacyFiles});
 });
 catalog=data.catalog;libraryVersion=data.version;
 personal.merge();
}
try{
 var stored=JSON.parse(localStorage.getItem(cacheKey));
 if(stored && stored.version>libraryVersion){validateLibrary(stored);useLibrary(stored)}
}catch(ignore){}
function placeUpdates(){
 var updates=el('updates');
 var available=!el('update-notice').hidden;
 var slot=el(settingsPanel.hidden && available?'library-update':'update-slot');
 if(updates.parentNode!==slot)slot.appendChild(updates);
}
function updateMessage(cs,en){
 var status=el('update-status');
 status.dataset.cs=cs;
 status.dataset.en=en;
 status.hidden=false;status.textContent=t(cs,en);
 placeUpdates();
}
function updateSummary(data){
 var newer=data.version>libraryVersion;
 // Only a published release can be newer. A different content hash alone
 // may be an older cached manifest or a local development build.
 var app=Number.isSafeInteger(data.release) && data.release>appRelease && data.version>=libraryVersion;
 var webApple=isAppleTouch && hosted;
 el('update-notice').hidden=!newer && !app;
 el('update-app').hidden=!app || webApple;
 el('refresh-app').hidden=!app || !webApple;
 el('update-library').hidden=!newer || app;
 el('update-fallback').hidden=true;
 var cs=app?'Nová verze zpěvníku '+data.release:newer?'Nové skladby v knihovně '+data.version:'Zpěvník je aktuální';
 var en=app?'Songbook update '+data.release:newer?'Song library update '+data.version:'Songbook is up to date';
 var time=new Date().toTimeString().slice(0,5);
 updateMessage(cs+' · ověřeno v '+time,en+' · checked at '+time);
}
function installLibrary(data){
 validateLibrary(data);
 if(startupCheck){startupCheck.abort();startupCheck=null}
 el('update-notice').hidden=el('update-app').hidden && el('refresh-app').hidden;
 el('update-library').hidden=true;
 if(data.version<=libraryVersion){
  el('update-fallback').hidden=true;
  updateMessage('Už máš nejnovější dostupná data.','Your library is already up to date.');return;
 }
 // Write the complete replacement before changing the current view.
 try{localStorage.setItem(cacheKey,JSON.stringify(data))}
 catch(error){updateMessage('Data se nepodařilo uložit. Stáhni si nové vydání aplikace.','Unable to save offline data. Download the latest app release.');return}
 var selected=songKey(current);
 useLibrary(data);
 current=songs.find(function(s){return songKey(s)===resolveSongKey(selected) && visible(s)}) || songs.find(visible) || noSong;
 loadSongSettings();list();render();el('update-fallback').hidden=true;
 updateMessage('Aktualizováno. Skladeb v knihovně: '+songs.length,'Updated. Songs in the library: '+songs.length);
}
var sessionToken='',lastWasCheck=true;
el('private-update').onclick=function(){
 sessionToken=el('library-token').value.trim();el('library-token').value='';
 if(sessionToken)requestLibrary(lastWasCheck);
};
el('check-library').onclick=function(){requestLibrary(true)};
el('update-library').onclick=function(){requestLibrary(false)};
el('refresh-app').onclick=function(){el('ios-refresh').click()};
var startupCheck=null;
if(!privateRepository)el('private-access').hidden=true;
function checkOnce(){
 if(privateRepository || navigator.onLine===false){
  updateMessage('Knihovna '+libraryVersion+' · aktuálnost neověřena','Library '+libraryVersion+' · not checked');
  return;
 }
 updateMessage('Kontroluji aktualizace…','Checking for updates…');
 requestLibrary(true,true);
}
function requestLibrary(check,automatic){
 if(startupCheck){startupCheck.abort();startupCheck=null}

 lastWasCheck=check;
 function accessRequired(cs,en){
  el('update-fallback').hidden=false;
  el('private-access').open=true;
  updateMessage(cs,en);
 }
 if(privateRepository && !sessionToken){
  accessRequired('Pro kontrolu soukromé knihovny zadej token s přístupem pro čtení, nebo stáhni a načti library.json.',
   'To check this private library, enter a read-only token or download and load library.json.');
  return;
 }
 function busy(value){
  el('check-library').disabled=value;el('update-library').disabled=value;el('private-update').disabled=value;
 }
 if(!automatic){
  busy(true);
  if(check){
   el('update-notice').hidden=el('update-library').hidden=el('update-app').hidden=el('refresh-app').hidden=true;
  }
  updateMessage(check?'Kontroluji verzi knihovny…':'Stahuji skladby…',check?'Checking library version…':'Downloading songs…');
 }
 var request=new XMLHttpRequest();
 if(automatic)startupCheck=request;
 function failed(){
  if(automatic){
   startupCheck=null;
   updateMessage('Knihovna '+libraryVersion+' · aktuálnost nelze ověřit','Library '+libraryVersion+' · could not check for updates');
   return;
  }
  busy(false);el('update-fallback').hidden=false;
  if(!check)showLibrarySettings(true);
  updateMessage('Aktuálnost nelze ověřit. Místní verze: '+libraryVersion+'. Zkontroluj připojení nebo otevři možnosti níže.',
   'Could not verify the latest version. Local version: '+libraryVersion+'. Check your connection or use the options below.');
 }
 request.onload=function(){
  if(automatic)startupCheck=null;else busy(false);
  if(sessionToken && [401,403,404].indexOf(request.status)>=0){
   sessionToken='';
   accessRequired('GitHub přístup odmítl. Ověř, že token má pro tento repozitář oprávnění Contents: Read.',
    'GitHub denied access. Check that the token has Contents: Read for this repository.');
   return;
  }
  if(request.status!==200){failed();return}
  try{
   var data=JSON.parse(request.responseText);
   if(!check){installLibrary(data);return}
   if(!Number.isSafeInteger(data.version)||data.version<1)throw Error('version');
   updateSummary(data);
  }catch(error){failed()}
 };
 request.onerror=request.ontimeout=failed;
 var file=check?'version.json':'library.json';
 var url=sessionToken?'https://api.github.com/repos/krystofkomanec/zpevnik-kk/contents/'+file+'?ref=main&v=':'https://krystofkomanec.github.io/zpevnik-kk/'+file+'?v=';
 request.open('GET',url+Date.now(),true);
 if(sessionToken){
  request.setRequestHeader('Accept','application/vnd.github.raw+json');
  request.setRequestHeader('Authorization','Bearer '+sessionToken);
 }
 request.timeout=automatic?6000:20000;
 try{request.send()}catch(error){failed()}
}
el('update-file').onchange=function(){
 var input=this,file=input.files[0];if(!file)return;
 var reader=new FileReader();
 function failed(){updateMessage('Soubor knihovny se nepodařilo načíst.','Could not load the library file.')}
 reader.onload=function(){try{installLibrary(JSON.parse(reader.result))}catch(error){failed()}};
 reader.onerror=failed;reader.readAsText(file);input.value='';
};

var isAppleTouch=/iPad|iPhone|iPod/.test(navigator.userAgent) ||
 (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
var hosted=location.protocol==='https:' || location.hostname==='localhost' || location.hostname==='127.0.0.1';
if(/Android/i.test(navigator.userAgent) || isAppleTouch){
 var appLink=el('update-app');
 appLink.href=isAppleTouch?'https://krystofkomanec.github.io/zpevnik-kk/':appLink.href.replace(/\.html$/,'.apk');
 appLink.textContent=isAppleTouch?'Otevřít v Safari':'Stáhnout nové APK';
 appLink.dataset.en=isAppleTouch?'Open in Safari':'Download new APK';
}
function iosStatus(ok){
 var badge=el('ios-status');
 badge.dataset.cs=ok?'Připraveno offline':'Offline nedostupné';
 badge.dataset.en=ok?'Offline ready':'Offline unavailable';
 badge.textContent=t(badge.dataset.cs,badge.dataset.en);
 badge.classList.toggle('ready',ok);
}
if(isAppleTouch && hosted){
 el('ios-access').hidden=false;
 el('ios-install').hidden=!!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
 var shareLink=el('ios-share');
 shareLink.hidden=typeof navigator.share!=='function';
 shareLink.onclick=function(){
  navigator.share({title:document.title,url:new URL('./',location.href).href}).catch(function(error){
   if(error.name!=='AbortError')window.prompt(t('Odkaz na zpěvník','Songbook link'),new URL('./',location.href).href);
  });
 };
 if(!('serviceWorker' in navigator)){
  iosStatus(false);
  el('ios-refresh').onclick=function(){location.reload()};
 }
}
personal.load().then(function(){
 publicReports.refresh();
translatePage();theme();
el('search').value=libraryView.query;
var initialView=history.state && history.state.songbookView;
if(initialView==='editor'){initialView='library';history.replaceState({songbookView:'library'},'')}
current=songs.find(function(song){return visible(song)&&songKey(song)===resolveSongKey(libraryView.file)}) || noSong;
var startHome=current===noSong || (initialView!=='song' && initialView!=='play');
loadSongSettings();
list();render();
document.body.classList.remove('preview-mode','android-start');
showLibrary(startHome);
if('scrollRestoration' in history)history.scrollRestoration='manual';
prepareHistory();
if(!startHome && initialView==='play')playMode(true);
if(!startHome && history.state && Number.isInteger(history.state.reportLine)){
 openReport(el('score').querySelector('[data-source-line="'+history.state.reportLine+'"]'),true);
}
checkOnce();
});
if(hosted && 'serviceWorker' in navigator && location.hostname!=='appassets.androidplatform.net'){
 var cacheName='kk-songbook-offline-v1',cacheUrl=new URL('./index.html',location.href).href;
 function offlineReady(ready){
  el('offline-ready').hidden=isAppleTouch || !ready;
  if(isAppleTouch)iosStatus(ready);
 }
 function checkOffline(){
  return Promise.resolve().then(function(){
   return caches.match(cacheUrl,{cacheName:cacheName});
  }).then(function(saved){
   return !!(saved && saved.ok);
  }).catch(function(){return false});
 }
 function readyWorker(){
  return navigator.serviceWorker.register('./sw.js').then(function(registration){
   if(registration.active)return registration;
   return new Promise(function(resolve,reject){
    var worker=registration.installing || registration.waiting;
    if(worker)worker.addEventListener('statechange',function(){
     if(worker.state==='redundant')reject(Error('Install failed'));
    });
    navigator.serviceWorker.ready.then(resolve,reject);
   });
  });
 }
 function withDeadline(promise){
  return new Promise(function(resolve,reject){
   var timer=setTimeout(function(){reject(Error('Timed out'))},15000);
   promise.then(function(value){clearTimeout(timer);resolve(value)},function(error){clearTimeout(timer);reject(error)});
  });
 }
 function iosMessage(cs,en){
  var message=el('ios-message');
  message.dataset.cs=cs;message.dataset.en=en;
  message.textContent=t(cs,en);message.hidden=false;
 }
 var refreshButton=el('ios-refresh');
 function refreshReader(){
  if(refreshButton.disabled)return;
  refreshButton.disabled=true;
  iosMessage('Obnovuji zpěvník…','Refreshing songbook…');
  var channel=new MessageChannel();
  withDeadline(readyWorker().then(function(registration){
   return new Promise(function(resolve,reject){
    channel.port1.onmessage=function(event){if(event.data.ok)resolve(event.data);else reject(Error('Refresh failed'))};
    registration.active.postMessage('refresh-songbook',[channel.port2]);
   });
  })).then(function(info){
   offlineReady(true);
   if(info.build!==appBuild || info.version>libraryVersion){location.reload();return}
   iosMessage('Offline kopie je aktuální.','Offline copy is up to date.');
  }).catch(function(){
   return checkOffline().then(function(ready){
    offlineReady(ready);
    if(ready)iosMessage('Obnovení se nezdařilo. Uložená kopie zůstává dostupná.','Refresh failed. Your saved copy is still available.');
    else iosMessage('Zkontroluj připojení a volné místo. Pak klepni na Obnovit.','Check your connection and free space, then tap Refresh.');
   });
  }).then(function(){channel.port1.close();refreshButton.disabled=false});
 }
 refreshButton.onclick=refreshReader;
 withDeadline(readyWorker()).then(checkOffline,checkOffline).then(function(ready){
  offlineReady(ready);
  if(isAppleTouch && !ready && navigator.onLine!==false)refreshReader();
 });
}
})();
