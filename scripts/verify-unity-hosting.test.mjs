import { strict as assert } from 'node:assert';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const script = fileURLToPath(new URL('./prepare-unity-webgl.mjs', import.meta.url));
const commit = 'a'.repeat(40);
function fixture(fn) {
  const dir=mkdtempSync(join(tmpdir(),'lobo-hosting-test-'));
  try {
    const root=join(dir,'public','unity'); mkdirSync(join(root,'Build'),{recursive:true});
    writeFileSync(join(root,'index.html'),'<base href="/unity/"><script>createUnityInstance()</script>');
    for (const name of ['unity.loader.js','unity.framework.js','unity.data']) writeFileSync(join(root,'Build',name),'fixture');
    writeFileSync(join(root,'Build','unity.wasm'),Buffer.from([0,97,115,109,1,0,0,0]));
    const run=(arg,sha=commit)=>spawnSync(process.execPath,[script,arg],{cwd:dir,env:{...process.env,COMMIT_REF:sha},encoding:'utf8'});
    fn(root,run);
  } finally { rmSync(dir,{recursive:true,force:true}); }
}
test('stamp and verify matching Unity output',()=>fixture((_,run)=>{
  assert.equal(run('--stamp').status,0); assert.equal(run('--check').status,0);
}));
test('reject a stale or wrong commit',()=>fixture((_,run)=>{
  assert.equal(run('--stamp').status,0); assert.notEqual(run('--check','b'.repeat(40)).status,0);
}));
test('reject altered or missing player data',()=>fixture((root,run)=>{
  assert.equal(run('--stamp').status,0); writeFileSync(join(root,'Build','unity.data'),'altered');
  assert.notEqual(run('--check').status,0); rmSync(join(root,'Build','unity.wasm'));
  assert.notEqual(run('--check').status,0);
}));
test('reject fake WebAssembly and wrong base routing',()=>fixture((root,run)=>{
  writeFileSync(join(root,'Build','unity.wasm'),'not wasm'); assert.notEqual(run('--stamp').status,0);
  writeFileSync(join(root,'Build','unity.wasm'),Buffer.from([0,97,115,109,1,0,0,0]));
  writeFileSync(join(root,'index.html'),'<base href="/"><script>createUnityInstance()</script>');
  assert.notEqual(run('--stamp').status,0);
}));
test('bind the loading cover to the verified release',()=>fixture((root,run)=>{
  const cover=join(root,'cover.jpg');
  writeFileSync(cover,'original');
  assert.equal(run('--stamp').status,0);
  assert.equal(run('--check').status,0);
  writeFileSync(cover,'modified');
  assert.notEqual(run('--check').status,0);
  rmSync(cover);
  assert.notEqual(run('--check').status,0);
}));

// Resolution policy is shared verbatim with the generated WebGL entry page.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const resolutionSource=readFileSync(new URL('../Unity/Assets/Editor/PlayerResolution.js.txt',import.meta.url),'utf8');
const resolutionCtx={};
runInNewContext(resolutionSource,resolutionCtx);
const scale=resolutionCtx.loboComputeScale;
test('high-density phone uses a sharper automatic render target',()=>{
  assert.ok(scale(390,844,3,0)>=2);
});
test('resolution choices offer performance and sharper output',()=>{
  assert.ok(scale(390,844,3,1)<scale(390,844,3,0));
  assert.ok(scale(390,844,3,2)>scale(390,844,3,0));
  assert.ok(scale(1920,1080,1,2)>1);
});
test('resolution respects mode-specific pixel budgets',()=>{
  for (const [mode,budget] of [[0,3600000],[1,1800000],[2,5200000]]) {
    assert.ok(1920*1080*scale(1920,1080,3,mode)**2<=budget+1);
    assert.ok(3840*2160*scale(3840,2160,3,mode)**2<=budget+1);
  }
  assert.equal(scale(0,0,0,0),1);
});

// Native web clipboard requires a browser click, not a Unity canvas callback.
const inviteScript=readFileSync(new URL('../Unity/Assets/Editor/PlayerInvite.js.txt',import.meta.url),'utf8');
function inviteContext({clip,legacy=false}={}) {
  const context={window:{location:{origin:'https://lobo-unity.vercel.app'}},navigator:{clipboard:clip},document:{execCommand:()=>legacy},URL};
  runInNewContext(inviteScript,context);
  return context;
}
test('valid room is exposed as a direct Unity invite on the current origin',()=>{
  const {window}=inviteContext();
  assert.equal(window.loboRoomInviteUrl('ABCDE'),'https://lobo-unity.vercel.app/unity/index.html?room=ABCDE');
  assert.equal(window.loboRoomInviteUrl('O111X'),'');
  assert.equal(window.loboRoomInviteUrl('<img>'),'');
});
test('copy reports success only after clipboard promise resolves',async()=>{
  let captured='';
  const {window}=inviteContext({clip:{writeText:async text=>{captured=text;}}});
  const field={value:'ABCDE',focus(){},select(){},setSelectionRange(){}};
  assert.equal(await window.loboCopyRoomInvite(field),true);
  assert.equal(captured,'ABCDE');
});
test('blocked clipboard selects the field for manual copying without false success',async()=>{
  let selected=false;
  const {window}=inviteContext({clip:{writeText:async()=>{throw new Error('denied');}}});
  const field={value:'ABCDE',focus(){},select(){selected=true;},setSelectionRange(){}};
  assert.equal(await window.loboCopyRoomInvite(field),false);
  assert.equal(selected,true);
});
test('legacy clipboard fallback is allowed when browser confirms copy',async()=>{
  const {window}=inviteContext({legacy:true});
  const field={value:'ABCDE',focus(){},select(){},setSelectionRange(){}};
  assert.equal(await window.loboCopyRoomInvite(field),true);
});
test('native invite presents code, link and independent copy controls', async()=>{
  const nodes=[];
  function element(tag){
    const handlers={};
    return {tag,children:[],handlers,appendChild(child){this.children.push(child);},setAttribute(){},addEventListener(type,fn){handlers[type]=fn;},showModal(){this.open=true;},close(){this.open=false;},remove(){this.removed=true;},focus(){},select(){},setSelectionRange(){}};
  }
  let copied='';
  const context={window:{location:{origin:'https://lobo-unity.vercel.app'}},URL,navigator:{clipboard:{writeText:async text=>{copied=text;}}},document:{getElementById:()=>null,createElement:element,body:{appendChild(n){nodes.push(n);}}}};
  runInNewContext(inviteScript,context);
  assert.equal(context.window.loboOpenRoomInvite('ABCDE'),true);
  assert.equal(nodes[0].open,true);
  const inputs=nodes[0].children.filter(e=>e.tag==='input');
  assert.equal(inputs[0].value,'ABCDE');
  assert.equal(inputs[1].value,'https://lobo-unity.vercel.app/unity/index.html?room=ABCDE');
  const linkButton=nodes[0].children.find(e=>e.textContent==='Kopiuj link');
  await linkButton.handlers.click();
  assert.equal(copied,inputs[1].value);
  assert.equal(nodes[0].children.find(e=>e.className==='lobo-invite-status').textContent,'Link skopiowany.');
  nodes[0].children.find(e=>e.textContent==='Wróć do gry').handlers.click();
  assert.equal(nodes[0].removed,true);
});
