'use strict';
// Run only from the default branch. The queue is untrusted and cannot choose
// a URL, a repository, a label, an assignee or which credentials to send.
const schema = require('../app/report-schema.js');
const { songs } = require('../library.json');
const catalog = new Map(songs.map(song => [song.id, song]));
const api = 'https://api.github.com/repos/krystofkomanec/zpevnik-kk/issues';
const receiver = 'https://krystofkomanec.cz/zpevnik/report.php';

function validate(data) {
  const song = catalog.get(data?.id);
  const problem = schema.validate(song, data);
  if (problem) return {state:problem==='revision' ? 'stale' : 'invalid'};
  const request=data.type==='song-request';
  if(request && schema.alreadyListed(songs,data))return {state:'listed'};
  return {state:'valid',issue:schema.format(song,data),label:request?'enhancement':'bug'};
}

function signature(report) {
  if (!report || typeof report!=='object' || Array.isArray(report)) return null;
  if(report.type==='song-request')return schema.validate(null,report)?null:'request:'+schema.requestKey(report);
  return JSON.stringify(report,Object.keys(report).sort());
}

async function request(url,headers,body) {
  const response = await fetch(url,{
    redirect:'error', signal:AbortSignal.timeout(15000), headers:{...headers,'Content-Type':'application/json'},
    method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
  });
  if (!response.ok) throw Error('Request failed with status '+response.status);
  return response.status===204 ? null : response.json();
}
function github(path,body) {
  return request(api+path,{Authorization:'Bearer '+process.env.GITHUB_TOKEN, Accept:'application/vnd.github+json',
    'User-Agent':'KK-Songbook-Reports'},body);
}
function queue(body) {
  if (!process.env.QUEUE_KEY) throw Error('Missing queue key');
  return request(receiver,{'X-Queue-Key':process.env.QUEUE_KEY},body);
}
async function knownReports(client) {
  const known=new Map();
  for(let page=1; ; page++){
    const issues=await client('?state=all&sort=created&direction=desc&per_page=100&page='+page);
    for(const issue of issues){
      // A public issue with copied JSON must never suppress an approved submission.
      if(issue.pull_request || issue.user?.login!=='github-actions[bot]' || issue.user.type!=='Bot')continue;
      const data=schema.parse(issue.body);
      if(!data)continue;
      const key=signature(data);
      if(!known.has(key)||issue.state==='open')known.set(key,issue.number);
    }
    if(issues.length<100)break;
  }
  return known;
}

async function pull(exchange){
  const {items}=await exchange({action:'pull'});
  if(!Array.isArray(items) || items.length>20) throw Error('Unexpected queue response');
  return items;
}

// Check transport and both access paths without publishing or acknowledging items.
async function probe(exchange=queue, send=fetch){
  const response=await send(receiver,{
    method:'POST', redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'pull'}),
  });
  if(response.status!==403)throw Error('Unsigned requests must be rejected');
  await pull(exchange);
}

async function processQueue(exchange=queue,client=github){
  const items=await pull(exchange);
  let known;
  for(const entry of items){
    if(typeof entry?.id!=='string'|| !/^[a-f0-9]{32}$/.test(entry.id))throw Error('Invalid receipt');
    const ack={action:'ack',id:entry.id};
    const result=validate(entry.data);
    if(result.state!=='valid')ack.state=result.state;
    else {
      known ??= await knownReports(client);
      const key=signature(entry.data);
      let number=known.get(key);
      if(!number){
        const issue=await client('',{...result.issue,labels:[result.label]});
        number=issue.number;
        if(!Number.isSafeInteger(number) || number<1)throw Error('Missing issue number');
        known.set(key,number);
      }
      Object.assign(ack,{state:'published',number});
    }
    await exchange(ack);
  }
  return items.length;
}

async function manage(action,raw,exchange=queue){
  if(!['approve','revoke'].includes(action))throw Error('Unknown device operation');
  const device=(raw||'').trim().toLowerCase();
  if(!/^(?:[0-9a-f]{32}|[0-9a-f]{4}(?:-[0-9a-f]{4}){7})$/.test(device)){
    throw Error('Copy the device code from the songbook');
  }
  const response=await exchange({action,device:device.replaceAll('-','')});
  if(response?.state!==action+'d')throw Error('Unable to confirm access change');
}
if(require.main===module){
  const operation=process.env.REPORT_OPERATION || 'process';
  const task=operation==='probe'?probe():
    operation==='process'?processQueue():manage(operation,process.env.DEVICE_CODE);
  task.catch(error=>{console.error(error.message);process.exitCode=1});
}
module.exports={validate,processQueue,manage,probe};
