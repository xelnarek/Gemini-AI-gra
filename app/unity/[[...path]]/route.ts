import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { NextRequest, NextResponse } from 'next/server';

const execFileAsync = promisify(execFile);

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PUBLIC_UNITY_DIR = resolve(process.cwd(), 'public', 'unity');
const TMP_UNITY_DIR = '/tmp/lobo-unity';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

let inflightFetch: Promise<string> | null = null;

async function ensureUnityRoot(): Promise<string | null> {
  if (existsSync(join(PUBLIC_UNITY_DIR, 'index.html'))) {
    return PUBLIC_UNITY_DIR;
  }
  if (existsSync(join(TMP_UNITY_DIR, 'index.html'))) {
    return TMP_UNITY_DIR;
  }

  if (!inflightFetch) {
    const scriptPath = resolve(process.cwd(), 'scripts', 'prepare-unity-webgl.mjs');
    inflightFetch = execFileAsync(
      process.execPath,
      [scriptPath, '--latest-preview', '--dir', TMP_UNITY_DIR],
      { timeout: 60_000 }
    )
      .then(() => TMP_UNITY_DIR)
      .finally(() => {
        inflightFetch = null;
      });
  }

  try {
    return await inflightFetch;
  } catch {
    return null;
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path?: string[] }> }
) {
  const { path: rawSegments } = await context.params;
  const segments = rawSegments && rawSegments.length > 0 ? rawSegments : ['index.html'];

  if (segments.some((seg) => !seg || seg === '.' || seg === '..' || seg.includes('\0'))) {
    return NextResponse.json({ error: 'Invalid Unity asset path' }, { status: 400 });
  }

  const root = await ensureUnityRoot();
  if (!root) {
    if (segments.length === 1 && segments[0] === 'index.html') {
      return NextResponse.redirect(new URL('/?client=web', req.url));
    }
    return NextResponse.json({ error: 'Unity WebGL release unavailable' }, { status: 503 });
  }

  const target = resolve(root, ...segments);
  if (target !== root && !target.startsWith(root + sep)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const fileStat = await stat(target);
    if (!fileStat.isFile()) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const data = await readFile(target);
    const ext = extname(target).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const isEntry = segments.length === 1 && segments[0] === 'index.html';

    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(data.byteLength),
        'Cache-Control': isEntry ? 'no-store, max-age=0' : 'public, max-age=3600',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
}
