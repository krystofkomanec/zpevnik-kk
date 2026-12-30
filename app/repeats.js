// Compact the score only. The editor, backups and reporting keep every source line.
var repeatSong=null,expandedRepeats=new Set();
function compactRepeats(score,source){
 if(repeatSong!==current){repeatSong=current;expandedRepeats.clear()}
 var blocks=Array.from(score.children);
 var previous=new Map(),parts=blocks.map(function(block){
  var rows=Array.from(block.children);
  var label=rows[0].classList.contains('section')?rows.shift():null;
  var name=label && !label.classList.contains('auto-verse')?label.textContent.trim().toLowerCase():'';
  // Never suppress a review marker, an existing note, a tab or a printed repeat instruction.
  if(!rows.length || block.querySelector('details,.check-line,.reported') ||
     /\d+\s*[×x]|[×x]\s*\d+/.test(name))return null;
  var keys=rows.map(function(row){
   var line=Number(row.dataset.sourceLine);
   var key=source[line].trim();
   if(row.classList.contains('progression'))key+='\n'+source[line+1].trim();
   return key;
  });
  if(keys.some(function(key){return /(?:\(\s*\d+\s*[x×]\s*\)|\b\d+\s*[x×])\s*$/i.test(key)}))return null;
  // Find the shortest unit that fills the entire stanza without a variant ending.
  var length=keys.length;
  for(var i=1;i<=keys.length/2;i++){
   if(keys.length%i || keys[i]!==keys[0])continue;
   var k=i;
   while(k<keys.length && keys[k]===keys[k%i])k++;
   if(k===keys.length){length=i;break}
  }
  return {block:block,rows:rows,label:label,name:name,length:length,
   key:JSON.stringify(keys.slice(0,length)),count:keys.length/length};
 });

 for(var i=0;i<parts.length;i++){
  var first=parts[i];
  if(!first){previous.clear();continue}
  var extra=[],next;
  // A blank line can separate two copies under the same heading.
  while((next=parts[i+1]) && next.key===first.key && (!next.name || next.name===first.name)){
   extra.push(next.block);first.count+=next.count;i++;
  }
  var occurrence=1;
  if(first.name){
   var prior=previous.get(first.name);
   // A following anonymous block may be a different ending to the same section.
   if(parts[i+1] && !parts[i+1].name)previous.delete(first.name);
   else{
    if(prior && prior.key===first.key)occurrence=prior.occurrence+1;
    previous.set(first.name,{key:first.key,occurrence:occurrence});
   }
  }
  if(first.count>1 || occurrence>1)attach(first,extra,occurrence);
 }

 function attach(part,extra,occurrence){
  var later=part.count===1,from=part.rows[0].dataset.sourceLine;
  var label=part.label,rows=part.rows.slice(later?0:part.length);
  if(!label){
   label=make('div',undefined,'section repeat-only');
   part.block.insertBefore(label,part.block.firstChild);
  }
  var count=later?occurrence:part.count;
  var toggle=make('button',undefined,'repeat-toggle');
  toggle.type='button';
  var anchor=document.createComment('repeat');
  var end=extra.length?extra[extra.length-1]:part.block;
  score.insertBefore(anchor,end.nextSibling);
  label.classList.add('repeat-label');
  label.appendChild(toggle);
  var expanded;
  function show(on){
   if(on===expanded)return;
   expanded=on;
   if(on)expandedRepeats.add(from);else expandedRepeats.delete(from);
   rows.forEach(function(row){if(on)part.block.appendChild(row);else row.remove()});
   extra.forEach(function(block){if(on)score.insertBefore(block,anchor);else block.remove()});
   label.classList.toggle('repeat-cue',later && !on);
   toggle.textContent=on?t('Sbalit','Collapse'):'('+count+(later?'':'×')+')';
   toggle.setAttribute('aria-expanded',String(on));
   var explanation=later?t('Výskyt č. ','Occurrence ')+count:t('Hrát celkem ','Play ')+count+'×';
   toggle.title=explanation+' · '+(on?t('Sbalit','Collapse'):t('Rozepsat','Expand'));
   toggle.setAttribute('aria-label',toggle.title);
  }
  toggle.onclick=function(){
   show(!expanded);
   // Newly restored lines need measuring even if the font and viewport did not change.
   var firstLine=score.querySelector('.line');
   if(firstLine)firstLine.wrapWidth=null;
   schedulePages();
  };
  var restore=history.state && history.state.reportLine;
  var target=Number.isInteger(restore)?'[data-source-line="'+restore+'"]':'';
  show(expandedRepeats.has(from) || !!(target && (part.block.querySelector(target) ||
   extra.some(function(block){return block.querySelector(target)}))));
 }
}
