import { test, after } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir=mkdtempSync(join(tmpdir(),'lobo-gateway-'));
mkdirSync(join(dir,'api'));mkdirSync(join(dir,'lib'));
copyFileSync(new URL('./gateway.mjs',import.meta.url),join(dir,'api','gateway.mjs'));
copyFileSync(process.env.LOBO_ARCHIVE_ENGINE,join(dir,'lib','archive-engine.mjs'));
after(()=>rmSync(dir,{recursive:true,force:true}));
process.env.APP_SECRET='local-test-secret-only';
const {default:handler}=await import(pathToFileURL(join(dir,'api','gateway.mjs')));
async function req(route,method='GET',body,headers={}){
  const result={status:0,body:null,headers:{}};
  const res={setHeader(k,v){result.headers[k]=v;},status(s){result.status=s;return this;},json(x){result.body=x;return this;},end(x){result.body=x;return this;}};
  await handler({query:{route},method,body,headers:{host:'lobo-unity.vercel.app','content-type':'application/json',...headers}},res);
  return result;
}
test('real gateway serves catalog, creates cases and answers witness without any upstream fetch',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw new Error('unexpected network call');});
  const catalog=await req('gm/catalog');
  assert.equal(catalog.status,200);assert.ok(catalog.body.cases.length>13);
  assert.equal((await req('health')).body.archiveReady,true);
  const settings={mode:'solo_action',theme:'custom'};
  const created=await req('gm/intro','POST',{settings,presetId:'case-custom-01'});
  assert.equal(created.status,200);
  const c=created.body;
  const response=await req('gm/twist','POST',{type:'interrogate',gameId:c.gameId,solutionBlob:c.solutionBlob,settings,caseTitle:c.title,npcId:'npc-anna',question:'Czy suszarka ma znaczenie?'});
  assert.equal(response.status,200);assert.match(response.body.npcAnswer,/Roman/);
  const finale=await req('gm/finale','POST',{gameId:c.gameId,solutionBlob:c.solutionBlob,settings,caseTitle:c.title,verdict:{actionScore:200}});
  assert.equal(finale.status,200);assert.ok(finale.body.won);
});
test('legacy quota response is sanitized, no new model call is requested and archive stays unchanged',async t=>{
  let payload;
  t.mock.method(globalThis,'fetch',async(_url,options)=>{
    payload=JSON.parse(options.body);
    return Response.json({error:'usage_exceeded',request_id:'private-id'},{status:503});
  });
  const result=await req('gm/twist','POST',{gameId:'legacy',settings:{apiUsage:'dynamic'}});
  assert.equal(payload.settings.apiUsage,'ultra');
  assert.equal(result.status,503);
  assert.doesNotMatch(JSON.stringify(result.body),/usage_exceeded|private-id/);
  assert.match(result.body.error,/Zapis pozostaje/);
});
test('gateway rejects wrong method, cross-origin and invalid JSON',async()=>{
  assert.equal((await req('gm/finale')).status,405);
  assert.equal((await req('gm/intro','POST',{}, {origin:'https://other.example'})).status,403);
  assert.equal((await req('gm/intro','POST','not json')).status,400);
});
