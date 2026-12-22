// The sky owns the clock. Never start a second polling loop or track movement.
function localWeather(){
 var toggle=el('show-weather'),panel=el('weather-panel'),choice=el('weather-choice');
 var locate=el('weather-locate'),city=el('weather-city'),results=el('weather-results');
 var action=el('weather-actions'),status=el('weather-status'),retry=el('weather-refresh');
 var layer=sky.querySelector('.weather-layer'),temp=el('weather-temp');
 var place=null,sample=null,mode='',pending=null,sequence=0,retryAt=0,changing=false;
 var hour=3600000;
 function rounded(n){return Math.round(n*10)/10}
 function locationFor(lat,lon,name){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
  return {lat:rounded(lat),lon:rounded(lon),name:typeof name==='string'?name.slice(0,120):''};
 }
 function condition(code){
  if(!Number.isInteger(code))return null;
  if(code===0)return ['clear',t('Jasno','Clear')];
  if(code===1||code===2)return ['partly',t('Polojasno','Partly cloudy')];
  if(code===3)return ['overcast',t('Zataženo','Overcast')];
  if(code===45||code===48)return ['fog',t('Mlha','Fog')];
  if([51,53,55,56,57,61,63,65,66,67,80,81,82].indexOf(code)>=0)return ['rain',t('Déšť','Rain')];
  if([71,73,75,77,85,86].indexOf(code)>=0)return ['snow',t('Sněžení','Snow')];
  if([95,96,99].indexOf(code)>=0)return ['storm',t('Bouřka','Thunderstorm')];
  return null;
 }
 function usable(data){
  return data && condition(data.code) && Number.isFinite(data.c) && Math.abs(data.c)<=100 &&
    Number.isFinite(data.at) && data.at<=Date.now() && Date.now()-data.at<hour;
 }
 try{
  var saved=JSON.parse(get('weather','null'));
  if(saved && saved.place){
   place=locationFor(saved.place.lat,saved.place.lon,saved.place.name);
   if(place && usable(saved.sample))sample=saved.sample;
  }
 }catch(ignore){}
 toggle.checked=!!place;
 function storePlace(){
  if(place)save('weather',JSON.stringify({place:place,sample:sample}));
  else try{localStorage.removeItem('zpevnik.weather')}catch(ignore){}
 }
 function enabled(){return skySetting.checked && toggle.checked}
 function draw(){
  el('weather-settings').hidden=!skySetting.checked;
  panel.hidden=!enabled();
  choice.hidden=!!place && !changing;
  action.hidden=!place;
  el('weather-change').textContent=changing?t('Zrušit změnu','Cancel'):t('Změnit místo','Change location');
  retry.hidden=changing;
  locate.disabled=mode==='locating';
  retry.disabled=!!pending || mode==='locating' || navigator.onLine===false;
  var show=enabled() && place && usable(sample);
  var title=place?(place.name || t('Vybraná poloha','Selected location')):'';
  var report='';
  temp.hidden=layer.hidden=!show;
  if(show){
   var info=condition(sample.code);
   sky.dataset.weather=info[0];
   temp.textContent=Math.round(sample.c)+'°';
   report=title+' · '+info[1]+' · '+temp.textContent+'C';
   sky.removeAttribute('aria-hidden');
   sky.setAttribute('role','img');
   sky.setAttribute('aria-label',report);
   var stamp=new Date(sample.at);
   report+=' · '+stamp.getHours()+':'+('0'+stamp.getMinutes()).slice(-2);
  }else{
   delete sky.dataset.weather;
   temp.textContent='';
   sky.setAttribute('aria-hidden','true');
   sky.removeAttribute('role');sky.removeAttribute('aria-label');
  }
  var notes={
   locating:t('Zjišťuji polohu…','Finding your location…'),
   searching:t('Hledám obec…','Looking up places…'),
   choose:t('Vyber obec ze seznamu.','Choose a place below.'),
   empty:t('Obec nenalezena. Zkus jiný název.','No results. Try another name.'),
   denied:t('Polohu se nepodařilo zjistit. Zadej obec ručně.','Location unavailable. Enter a town instead.'),
   loading:t('Načítám počasí…','Getting the weather…'),
   failed:t('Data nejsou dostupná. Zkus to později.','Unavailable. Please try again later.'),
   offline:t('Bez připojení.','Offline.')
  };
  var message=notes[mode]||'';
  if(!message && navigator.onLine===false)message=notes.offline;
  if(!place && !message)message=t('Pro které místo?','Where should we check?');
  status.textContent=[report||title,message].filter(Boolean).join(' · ');
 }
 function cancel(){
  sequence++;
  if(pending)pending.abort();
  pending=null;mode='';
 }
 function request(url,kind,success){
  cancel();
  if(navigator.onLine===false){mode='offline';draw();return}
  var id=sequence,ctrl=window.AbortController?new AbortController():null;
  var timeout=setTimeout(function(){if(ctrl)ctrl.abort();finish(null)},10000);
  function finish(data){
   clearTimeout(timeout);
   if(id!==sequence)return;
   sequence++;
   pending=null;mode='';
   if(!data || !success(data)){
    mode=navigator.onLine===false?'offline':'failed';
    if(kind==='loading')retryAt=Date.now()+600000;
   }
   draw();
  }
  pending={abort:function(){clearTimeout(timeout);if(ctrl)ctrl.abort()}};
  mode=kind;draw();
  var options={credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
  if(ctrl)options.signal=ctrl.signal;
  if(!window.fetch){finish(null);return}
  fetch(url,options).then(function(response){
   return response.ok?response.json():null;
  }).then(finish,function(){finish(null)});
 }
 function forecast(){
  if(!enabled() || !place || sky.classList.contains('still'))return;
  request('https://api.open-meteo.com/v1/forecast?latitude='+place.lat+'&longitude='+place.lon+
    '&current=temperature_2m,weather_code','loading',function(data){
   var now=data.current;
   if(!now)return false;
   var result={c:now.temperature_2m,code:now.weather_code,at:Date.now()};
   if(!usable(result))return false;
   sample=result;retryAt=0;storePlace();return true;
  });
 }
 function refresh(paused){
  if(!enabled() || paused){
   if(mode!=='locating' || !enabled())cancel();
   if(!enabled()){clear(results);city.value='';changing=false}
   draw();return;
  }
  if(mode==='offline' && navigator.onLine!==false)mode='';
  if(place && !usable(sample) && !pending && !changing && Date.now()>=retryAt && navigator.onLine!==false)forecast();
  else draw();
 }
 function choose(p){
  cancel();changing=false;place=p;sample=null;retryAt=0;
  city.value='';clear(results);storePlace();draw();forecast();
 }
 toggle.onchange=function(){
  if(!toggle.checked){place=sample=null;retryAt=0;storePlace()}
  refreshSky();
 };
 function closePicker(){
  if(place && !changing)return;
  cancel();changing=false;city.value='';clear(results);
  toggle.checked=!!place;
  refreshSky();
 }
 el('weather-change').onclick=function(){
  if(changing){closePicker();return}
  cancel();changing=true;clear(results);draw();city.focus();
 };
 retry.onclick=function(){changing=false;clear(results);forecast()};
 locate.onclick=function(){
  if(!enabled())return;
  cancel();clear(results);
  var id=sequence;
  mode='locating';draw();
  function denied(){if(id===sequence){mode='denied';draw()}}
  try{
   navigator.geolocation.getCurrentPosition(function(pos){
    if(id!==sequence || !enabled())return;
    var p=locationFor(pos.coords.latitude,pos.coords.longitude,'');
    if(p)choose(p);else denied();
   },denied,{enableHighAccuracy:false,timeout:12000,maximumAge:600000});
  }catch(ignore){denied()}
 };
 city.oninput=function(){
  if(changing || !place){cancel();clear(results);draw()}
 };
 el('weather-search').onsubmit=function(event){
  event.preventDefault();
  var query=city.value.trim();
  if(!enabled() || query.length<2)return;
  clear(results);
  request('https://geocoding-api.open-meteo.com/v1/search?count=5&language='+t('cs','en')+
    '&name='+encodeURIComponent(query),'searching',function(data){
   if(data.results!==undefined && !Array.isArray(data.results))return false;
   (data.results||[]).slice(0,5).forEach(function(item){
    if(!item || typeof item.name!=='string' || !item.name.trim())return;
    var name=[item.name,item.admin1,item.country].filter(function(part,i,parts){
     return typeof part==='string' && part && parts.indexOf(part)===i;
    }).join(', ');
    var p=locationFor(item.latitude,item.longitude,name);
    if(!p)return;
    var button=make('button',p.name);button.type='button';
    button.onclick=function(){choose(p);el('weather-change').focus()};
    results.appendChild(button);
   });
   mode=results.childElementCount?'choose':'empty';
   return true;
  });
 };
 window.addEventListener('online',function(){retryAt=0;refreshSky()});
 window.addEventListener('offline',function(){if(pending)cancel();draw()});
 return {refresh:refresh,translate:draw,closePicker:closePicker};
}
