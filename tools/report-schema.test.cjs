const test = require('node:test');
const assert = require('node:assert/strict');
const schema = require('../app/report-schema.js');
const song = {
  id:'00000000-0000-4000-8000-000000000001', revision:3,
  cho:'{title: Test}\n[C]one [C][*2×]two\nThree\n\n# private\n{sot}\nfret 3\n{eot}\n{c: Chorus}',
  review:{9:['section']},
};
const input={id:song.id, revision:3, line:2, type:'wrong-chord', chord:2, displayShift:1, detail:''};

test('accepts a precise chord position and a missing chord on a plain line',()=>{
  assert.deepEqual(schema.target(song,2),['C','C']);
  assert.equal(schema.validate(song,input),'');
  const {chord,...missing}=input;
  assert.equal(schema.validate(song,{...missing,line:3,type:'missing-chord'}),'');
  assert.equal(schema.validate(song,{...input,line:3}),'chord');
  assert.deepEqual(schema.target(song,9),[]);
  for(const n of [0,1,4,5,6,7,8,10,2.1,'2',null])assert.equal(schema.target(song,n),null);
});
test('rejects personal, stale, malformed and unintended fields',()=>{
  assert.equal(schema.validate({...song,personal:true},input),'song');
  for(const invalid of [{id:'different'},{revision:4},{line:99999},{line:0},{chord:3},
    {type:'as-written'},{type:'constructor'},{type:'unknown'},{displayShift:99},{displayShift:0.2},
    {detail:15},{detail:'\udc00'},{detail:'\ud800'},{detail:'x'.repeat(301)},{detail:'a\u0000b'},{source:'private'},{reviewContext:'private'}]){
    assert.ok(schema.validate(song,{...input,...invalid}),Object.keys(invalid)[0]);
  }
});
test('layout reports carry a bounded score width, zoom, mode and release',()=>{
  const report={id:song.id,revision:3,line:3,type:'line-break',detail:'',zoom:20,width:390,mode:'play',release:50};
  assert.equal(schema.validate(song,report),'');
  assert.equal(schema.validate(song,{...report,width:0}),'layout');
  assert.equal(schema.validate(song,{...report,zoom:41}),'layout');
});
test('all reviewed rows in the bundled catalog remain selectable',()=>{
  const {songs}=require('../library.json');
  for(const value of songs) {
    assert.ok(schema.shared(value),value.file);
    for(const n of Object.keys(value.review||{}))assert.ok(schema.target(value,+n),value.file+' '+n);
  }
});
const {processQueue,manage,probe}=require('../reporting/process.cjs');
test('the setup probe requires rejection of unsigned requests and never processes items', async()=>{
  const calls=[];
  const request=async data=>{calls.push(data);return {items:[{}]}};
  const unsigned=async (url,options)=>{
    assert.equal(options.redirect,'error');
    assert.equal(options.headers['X-Queue-Key'],undefined);
    return {status:403};
  };
  await probe(request,unsigned);
  await assert.rejects(probe(request,async()=>({status:200})),/Unsigned/);
  await assert.rejects(probe(async()=>({items:'error'}),unsigned),/Unexpected/);
  assert.deepEqual(calls,[{action:'pull'}]);
});
const shared=require('../library.json').songs[0];
const current={id:shared.id,revision:shared.revision,type:'lyrics',line:shared.cho.split('\n').findIndex((_,i)=>schema.target(shared,i+1))+1,detail:'Test ```\nline'};
test('retries, identical reports, changed comments and stale lines', async()=>{
  const reports=[current,current,{...current,revision:shared.revision+1},{...current,line:999999},{...current,detail:'Another correction'}];
  const issues=[],receipts=[];
  const queue=async req=>{
    if(req.action==='pull')return {items:reports.map((data,i)=>({data,id:String(i).repeat(32)}))};
    receipts.push(req);
  };
  const git=async (path,issue)=>{
    if(!issue)return issues;
    assert.deepEqual(schema.parse(issue.body),reports[issues.length===0?0:4]);
    issues.push({...issue,user:{login:'github-actions[bot]',type:'Bot'},number:issues.length+1});
    return issues.at(-1);
  };
  await processQueue(queue,git);
  assert.deepEqual(receipts.map(r=>r.number||r.state),[1,1,'stale','invalid',2]);
  await processQueue(queue,git);
  assert.equal(issues.length,2);
});
test('a manually created public issue cannot impersonate a verified report',async()=>{
  const existing={...schema.format(shared,current),user:{login:'a-reader',type:'User'},number:1};
  const ack=[];
  await processQueue(async req=>{
    if(req.action==='pull')return {items:[{id:'a'.repeat(32),data:current}]};
    ack.push(req);
  },async(path,issue)=>issue?{number:2}:[existing]);
  assert.equal(ack[0].number,2);
});
test('owner operation accepts only a device code and an explicit decision',async()=>{
  const sent=[];
  const request=async data=>{sent.push(data);return {state:data.action+'d'}};
  const code='ABCD-0000-0000-0000-0000-0000-0000-FFFF';
  await manage('approve',code,request);
  await manage('revoke',code.toLowerCase(),request);
  await assert.rejects(manage('pull',code,request));
  await assert.rejects(manage('approve','person '+code,request));
  await assert.rejects(manage('approve','12345',request));
  assert.deepEqual(sent,['approve','revoke'].map(action=>({action,device:'abcd'+'0'.repeat(24)+'ffff'})));
});
test('requests use only title and artist, skip existing songs and merge spelling variants', async()=>{
  const suggestion={type:'song-request',artist:'Test band',title:'Žlutý most'};
  assert.equal(schema.validate(null,suggestion),'');
  for(const change of [{artist:''},{artist:'user@example.test'},{title:' '},{title:'a\nb'},{title:'https://example.test'},{cho:'private'},{detail:'private'}]){
    assert.ok(schema.validate(null,{...suggestion,...change}));
  }
  const input=[suggestion,{...suggestion,title:'ZLUTY MOST'}, {...suggestion,title:shared.title,artist:shared.artist}];
  const receipts=[],published=[];
  await processQueue(async req=>{
    if(req.action==='pull')return {items:input.map((data,i)=>({data,id:String(i).repeat(32)}))};
    receipts.push(req);
  },async(path,issue)=>{
    if(!issue)return [];
    published.push(issue);return {number:17};
  });
  assert.equal(published.length,1);
  assert.deepEqual(published[0].labels,['enhancement']);
  assert.deepEqual(schema.parse(published[0].body),suggestion);
  assert.deepEqual(receipts.map(r=>r.number||r.state),[17,17,'listed']);
});
