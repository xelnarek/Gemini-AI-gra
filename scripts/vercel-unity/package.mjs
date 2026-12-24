// Run from the repository root at a commit with a published GitHub Unity release.
// Upload the resulting directory as the source for the standalone Vercel player.
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const target = process.argv[2];
if (!target) throw Error('Specify an empty output directory');
const commit = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
mkdirSync(join(target,'api'),{recursive:true});
copyFileSync('scripts/vercel-unity/gateway.mjs',join(target,'api/gateway.mjs'));
copyFileSync('scripts/vercel-unity/vercel.json',join(target,'vercel.json'));
writeFileSync(join(target,'build.mjs'),'process.env.COMMIT_REF="'+commit+'";\n'+readFileSync('scripts/prepare-unity-webgl.mjs','utf8'));
