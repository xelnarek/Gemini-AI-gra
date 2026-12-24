import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const files = ['index.html', 'Build/unity.loader.js', 'Build/unity.framework.js', 'Build/unity.data', 'Build/unity.wasm'];
const dirArgIndex = process.argv.indexOf('--dir');
const root = resolve(
  dirArgIndex !== -1 && process.argv[dirArgIndex + 1]
    ? process.argv[dirArgIndex + 1]
    : 'public/unity'
);
const manifestName = 'unity-build.json';
const latestPreview = process.argv.includes('--latest-preview');
const hash = data => createHash('sha256').update(data).digest('hex');

function resolveCommit() {
  const raw = (process.env.COMMIT_REF || process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' })).trim().toLowerCase();
  if (!/^[a-f0-9]{40}$/.test(raw)) throw Error('A full Git commit SHA is required for a Unity deployment');
  return raw;
}

function regular(path) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size === 0 || stat.isSymbolicLink()) throw Error('Missing or invalid Unity file: '+path);
}
function inspect(directory) {
  const result = {};
  for (const file of (existsSync(join(directory,'cover.jpg')) ? [...files,'cover.jpg'] : files)) {
    const path = join(directory,file); regular(path);
    result[file] = hash(readFileSync(path));
  }
  const html = readFileSync(join(directory,'index.html'),'utf8');
  const wasm = readFileSync(join(directory,'Build/unity.wasm'));
  if (!html.includes('<base href="/unity/">') || !html.includes('createUnityInstance')) throw Error('Invalid Unity WebGL entry page');
  if (!wasm.subarray(0,4).equals(Buffer.from([0,97,115,109]))) throw Error('Invalid WebAssembly header');
  return result;
}
function verify(directory, expectedCommit) {
  const manifestPath = join(directory,manifestName); regular(manifestPath);
  const manifest = JSON.parse(readFileSync(manifestPath,'utf8'));
  if (manifest.commit !== expectedCommit) throw Error('Unity was built from a different commit');
  const actual = inspect(directory);
  if (actual['cover.jpg'] !== manifest.sha256?.['cover.jpg']) throw Error('Unity cover checksum mismatch');
  for (const file of files) if (manifest.sha256?.[file] !== actual[file]) throw Error('Unity checksum mismatch: '+file);
  console.log('Verified Unity WebGL for '+expectedCommit);
}
async function fetchBounded(url,max,headers={}) {
  const response = await fetch(url,{headers,signal:AbortSignal.timeout(60000)});
  if (!response.ok) throw Error('Required verified Unity release is not available yet: HTTP '+response.status);
  const declared = Number(response.headers.get('content-length'));
  if (declared > max) throw Error('Unity download exceeds limit');
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > max) throw Error('Unity download exceeds limit');
  return data;
}
async function installRelease(commitSha) {
  const base = `https://github.com/xelnarek/Lobo-gam-/releases/download/unity-webgl-${commitSha}/`;
  const [zip,checksum] = await Promise.all([
    fetchBounded(base+'LOBO-Unity-WebGL.zip',64*1024*1024),
    fetchBounded(base+'LOBO-Unity-WebGL.sha256',1024),
  ]);
  const expected = checksum.toString('utf8').trim().split(/\s+/)[0];
  if (!/^[a-f0-9]{64}$/.test(expected) || hash(zip) !== expected) throw Error('Downloaded Unity archive checksum mismatch');
  mkdirSync(dirname(root),{recursive:true});
  const temp=mkdtempSync(join(dirname(root),'.unity-stage-'));
  try {
    const archive=join(temp,'player.zip'), stage=join(temp,'player');
    writeFileSync(archive,zip); mkdirSync(stage);
    const members=execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trim().split('\n');
    // Unity build uses only root index/manifest and single-level asset directories.
    if (!members.length || members.length > 200 || members.some(n=>!(/^(?:index\.html|cover\.jpg|unity-build\.json|(?:Build|TemplateData)\/(?:[A-Za-z0-9_.-]+)?)$/.test(n)) || n.includes('..'))) throw Error('Unexpected Unity archive entries');
    const listing=execFileSync('zipinfo',['-l',archive],{encoding:'utf8'});
    if (listing.split('\n').some(line=>/^l[rwx-]/.test(line))) throw Error('Symlinks are forbidden in Unity archives');
    execFileSync('unzip',['-q',archive,'-d',stage]);
    verify(stage, commitSha);
    rmSync(root,{recursive:true,force:true});
    renameSync(stage,root);
  } finally { rmSync(temp,{recursive:true,force:true}); }
}

if (latestPreview) {
  const manifestPath = join(root, manifestName);
  if (existsSync(root) && existsSync(manifestPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    if (typeof manifest.commit === 'string' && /^[a-f0-9]{40}$/.test(manifest.commit)) {
      verify(root, manifest.commit);
      process.exit(0);
    }
  }
  const releasesJson = await fetchBounded(
    'https://api.github.com/repos/xelnarek/Lobo-gam-/releases?per_page=10',
    1024 * 1024,
    { Accept: 'application/vnd.github+json', 'User-Agent': 'lobo-unity-preview' }
  );
  const releases = JSON.parse(releasesJson.toString('utf8'));
  const match = Array.isArray(releases)
    ? releases.find(r => /^unity-webgl-([a-f0-9]{40})$/.test(r?.tag_name ?? '') && Array.isArray(r.assets) && r.assets.some(a => a?.name === 'LOBO-Unity-WebGL.zip'))
    : null;
  if (!match) throw Error('No verified Unity WebGL release found on GitHub');
  const previewCommit = match.tag_name.slice('unity-webgl-'.length);
  await installRelease(previewCommit);
} else {
  const commit = resolveCommit();
  if (process.argv.includes('--stamp')) {
    writeFileSync(join(root,manifestName),JSON.stringify({commit,sha256:inspect(root)},null,2)+'\n');
    verify(root, commit);
  } else if (process.argv.includes('--check') || existsSync(root)) {
    // An existing directory is never silently replaced or passed through stale.
    verify(root, commit);
  } else {
    // Direct Netlify builds do not contain the GitHub Actions artifact. Fetch the
    // immutable, commit-specific public release, never another commit or a fallback.
    await installRelease(commit);
  }
}
