import crypto from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveRoute, shouldUseArchive } from './archive-engine';
import { ALL_FALLBACK_CASES } from './fallback';
import { IntroResponseSchema, TwistResponseSchema, FinaleResponseSchema } from '@/src/types/game';

process.env.APP_SECRET = 'test-only-archive-key-not-for-production';
const settings = {theme:'custom',mode:'solo_action'};
const request = {settings,players:[],presetId:'case-custom-01'};
const run = (route:string, body:unknown = {}) => archiveRoute(route, body, null);
test('archive catalog and all three solo modes run without upstream or AI', async () => {
  const cat = await run('gm/catalog');
  assert.equal(cat.status,200);
  assert.ok((cat.body as {cases:unknown[]}).cases.length >= 13);
  for(const mode of ['solo_noir','solo_action','solo_interrogate']){
    const intro = await run('gm/intro',{...request,settings:{...settings,mode}});
    assert.equal(intro.status,200);
    const c = IntroResponseSchema.parse(intro.body);
    assert.ok(c.gameId.startsWith('va-'));
    assert.equal(c.caseId,request.presetId);
    if(mode==='solo_action') assert.ok(c.actionScenes.length>0);
    if(mode==='solo_interrogate') assert.ok(c.interrogationRounds.length>0);
    const finale = await run('gm/finale',{gameId:c.gameId,solutionBlob:c.solutionBlob,settings:{...settings,mode},caseTitle:c.title,verdict:{actionScore:200}});
    assert.equal(finale.status,200);
    assert.ok(FinaleResponseSchema.parse(finale.body).culpritName);
  }
});
test('witness uses existing testimony; cannot invent a new fact or leak solution',async()=>{
  const intro=IntroResponseSchema.parse((await run('gm/intro',request)).body);
  const witness=intro.suspects.find(s=>s.id==='npc-anna')!;
  const result=await run('gm/twist',{type:'interrogate',gameId:intro.gameId,solutionBlob:intro.solutionBlob,settings,caseTitle:intro.title,npcId:witness.id,npcName:witness.name,question:'Czy suszarka ma znaczenie?'});
  assert.equal(result.status,200);
  const reply=TwistResponseSchema.parse(result.body);
  assert.ok(reply.npcAnswer?.includes(witness.testimony));
  assert.equal(reply.bonusPoints,0);
  assert.equal(reply.fallbackUsed,true);
});
test('scan, confrontation, twist and finale preserve seal and reject tampering or mode mismatch',async()=>{
  const intro=IntroResponseSchema.parse((await run('gm/intro',request)).body);
  const base={gameId:intro.gameId,solutionBlob:intro.solutionBlob,settings,caseTitle:intro.title};
  const known=ALL_FALLBACK_CASES.find(c=>c.id===intro.caseId)!;
  const lie=known.plan.lieMatrix[0];
  const hit=await run('gm/twist',{...base,type:'confront',npcId:lie.npcId,evidenceId:lie.evidenceId});
  assert.equal(hit.status,200);assert.equal(TwistResponseSchema.parse(hit.body).confrontOutcome,'hit');
  for(const type of ['scan','twist']) assert.equal((await run('gm/twist',{...base,type,npcId:lie.npcId})).status,200);
  const swapped=await run('gm/finale',{...base,settings:{...settings,mode:'solo_noir'},verdict:{}});
  assert.equal(swapped.status,400);
  const corrupt=await run('gm/finale',{...base,solutionBlob:intro.solutionBlob+'x',verdict:{}});
  assert.equal(corrupt.status,400);
});
test('recovery requires exact matching public archive, otherwise preserves original',async()=>{
  const known=ALL_FALLBACK_CASES.find(c=>c.id===request.presetId)!;
  const data={...request,caseId:known.id,title:known.title,suspects:known.suspects.map(s=>({id:s.id,name:s.name,testimony:s.testimony})),evidence:known.evidence.map(e=>({id:e.id,title:e.title,description:e.description})),actionScenes:known.actionScenes};
  const recovered=await run('gm/recover',data);
  assert.equal(recovered.status,200);
  assert.ok((recovered.body as {gameId:string}).gameId.startsWith('va-'));
  assert.equal((await run('gm/recover',{...data,title:'Inna sprawa'})).status,409);
  assert.equal((await run('gm/recover',{...data,actionScenes:[]})).status,409);
  assert.equal((await run('gm/recover',{...data,evidence:[]})).status,400);
});
test('protected room and private role requests cannot be downgraded to solo',async()=>{
  assert.equal((await run('gm/intro',{settings:{mode:'duo_coop'},roomCode:'ABCDE',players:[{uid:'a',nick:'A'},{uid:'b',nick:'B'}]})).status,401);
  assert.equal((await run('gm/unseal',{kind:'secret',sealed:'x'.repeat(30),roomCode:'solo',gameId:'va-test',uid:'a'})).status,401);
  assert.equal((await run('gm/intro',{settings:{mode:'duo_coop'}})).status,400);
  assert.equal(shouldUseArchive('gm/finale',{gameId:'legacy'}),false);
  assert.equal(shouldUseArchive('gm/finale',{gameId:'va-new'}),true);
  assert.equal(shouldUseArchive('gm/intro',{}),true);
});
test('every catalog entry creates complete acts and a valid report for each solo mode', async()=>{
  for(const entry of ALL_FALLBACK_CASES){
    for(const mode of ['solo_noir','solo_action','solo_interrogate']){
      const settings={mode,theme:entry.theme};
      const response=await run('gm/intro',{settings,presetId:entry.id});
      assert.equal(response.status,200,entry.id+' / '+mode);
      const c=IntroResponseSchema.parse(response.body);
      if(mode==='solo_action') assert.ok(c.actionScenes.length>=2,entry.id);
      if(mode==='solo_interrogate') assert.ok(c.interrogationRounds.length>=2,entry.id);
      const result=await run('gm/finale',{gameId:c.gameId,solutionBlob:c.solutionBlob,settings,caseTitle:c.title,verdict:{}});
      assert.equal(result.status,200,entry.id+' / '+mode);
    }
  }
});
test('private roles require a valid identity for the same seat; host checks use the named database', async t=>{
  const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
  const project='gen-lang-client-0740045763';
  const now=Math.floor(Date.now()/1000);
  function token(uid:string){
    const header=Buffer.from(JSON.stringify({alg:'RS256',kid:'test-key'})).toString('base64url');
    const payload=Buffer.from(JSON.stringify({iss:'https://securetoken.google.com/'+project,aud:project,sub:uid,iat:now,exp:now+60})).toString('base64url');
    const signing=header+'.'+payload;
    return 'Bearer '+signing+'.'+crypto.sign('RSA-SHA256',Buffer.from(signing),privateKey).toString('base64url');
  }
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    if(url.includes('www.googleapis.com/service_accounts/')) return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test-key'}]});
    assert.ok(url.includes('/databases/ai-studio-lobogame-62531563-a326-4b04-b2c9-73a20b56b9e3/documents/rooms/ABCDE'));
    return Response.json({fields:{hostUid:{stringValue:'a'}}});
  });
  const players=[{uid:'a',nick:'A'},{uid:'b',nick:'B'}];
  const intro=IntroResponseSchema.parse((await run('gm/intro',{settings:{mode:'pass_play',theme:'custom'},players})).body);
  const role={kind:'secret',gameId:intro.gameId,roomCode:'solo',uid:'a',sealed:intro.sealedSecrets.a};
  assert.equal((await archiveRoute('gm/unseal',role,token('a'))).status,200);
  assert.equal((await archiveRoute('gm/unseal',role,token('b'))).status,403);
  const online={settings:{mode:'duo_coop',theme:'custom'},roomCode:'ABCDE',players};
  assert.equal((await archiveRoute('gm/intro',online,token('b'))).status,403);
  for (const mode of ['duo_coop','duo_duel','duo_blackmail','party_saboteur','party_liars','party_chain','party_coop','party_double','party_court']) {
    const request={...online,settings:{...online.settings,mode}};
    assert.equal((await archiveRoute('gm/intro',{...request,players:players.slice(0,1)},token('a'))).status,400,mode+' rejects one player');
    const two=await archiveRoute('gm/intro',request,token('a'));
    assert.equal(two.status,200,mode+' accepts two players');
    const dossier=IntroResponseSchema.parse(two.body);
    assert.deepEqual(Object.keys(dossier.sealedSecrets).sort(),['a','b'],mode+' deals both roles');
  }
  const room=await archiveRoute('gm/intro',online,token('a'));
  assert.equal(room.status,200);
  const d=IntroResponseSchema.parse(room.body);
  assert.equal((await archiveRoute('gm/unseal',{...role,roomCode:'ABCDE',gameId:d.gameId,sealed:d.sealedSecrets.a},token('a'))).status,200);
});
