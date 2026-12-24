import { archiveRoute, shouldUseArchive } from '../lib/archive-engine.mjs';
const upstream = 'https://lobo-gam-1506803969.netlify.app';
const routes = new Set(['gm/intro','gm/twist','gm/finale','gm/unseal','gm/recover','gm/interrogate-check','gm/solo-verify','tts','archive','health','gm/catalog']);
const reads = new Set(['gm/catalog','health','archive']);
const buckets = new Map();
function limit(req) {
  const key=String(req.headers['x-vercel-forwarded-for'] || 'unknown').split(',')[0].trim();
  const now=Date.now();
  let bucket=buckets.get(key);
  if(!bucket||bucket.until<now){bucket={count:0,until:now+60000};buckets.set(key,bucket);}
  if(buckets.size>5000) for(const [k,v] of buckets) if(v.until<now||buckets.size>5000)buckets.delete(k);
  return ++bucket.count>60;
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  const route = req.query.route;
  if (!routes.has(route)) return res.status(404).end();
  const read = req.method === 'GET';
  if (!(read ? reads.has(route) : req.method === 'POST' && (!reads.has(route) || route==='archive') || route === 'archive' && req.method === 'DELETE')) return res.status(405).end();
  const origin = req.headers.origin;
  if (req.headers['sec-fetch-site'] === 'cross-site' || (origin && origin !== 'https://' + req.headers.host))
    return res.status(403).json({error:'Żądanie spoza adresu gry.'});
  let body;
  if (!read) {
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return res.status(415).end();
    body=typeof req.body==='string'?req.body:JSON.stringify(req.body ?? {});
    if (Buffer.byteLength(body) > 65536) return res.status(413).end();
    try { body=JSON.parse(body); } catch {return res.status(400).json({error:'Nieprawidłowy JSON.'});}
  }
  if(route==='health')return res.status(process.env.APP_SECRET?200:503).json({ok:!!process.env.APP_SECRET,archiveReady:!!process.env.APP_SECRET,engine:'vercel-archive',aiGeneration:false,legacyBackend:'separate'});
  if(shouldUseArchive(route,body)){
    if(!read&&limit(req)){res.setHeader('Retry-After','60');return res.status(429).json({error:'Osiągnięto limit akcji. Odczekaj chwilę.'});}
    const result=await archiveRoute(route,body,typeof req.headers.authorization==='string'?req.headers.authorization:null);
    return res.status(result.status).json(result.body);
  }
  // Old encrypted saves still belong to their original server. They must not be
  // silently re-keyed or submitted as new cases. Never spend an AI credit on a retry.
  if(route==='tts')return res.status(503).json({error:'Lektor online niedostępny. Korzystaj z napisów.'});
  if(route==='archive' && !read && typeof body?.gameId==='string' && body.gameId.startsWith('va-'))return res.status(409).json({error:'Nowe akta zapisują historię lokalnie.'});
  if(['gm/twist','gm/finale'].includes(route)&&body?.settings&&typeof body.settings==='object')body.settings.apiUsage='ultra';
  const headers = {origin:upstream};
  if (req.headers.authorization) headers.authorization = req.headers.authorization;
  if (!read) headers['content-type']='application/json';
  const query = route === 'archive' && req.query.scope === 'leaderboard' ? '?scope=leaderboard' : '';
  try {
    const reply = await fetch(upstream+'/api/'+route+query, {
      method:req.method, headers, body:read?undefined:JSON.stringify(body), redirect:'error', signal:AbortSignal.timeout(18000)
    });
    const type = reply.headers.get('content-type') || '';
    if (reply.status===429 || reply.status>=500 || type.includes('text/html')) {
      return res.status(reply.status===429?429:503).json({error:'Oryginalna centrala jest chwilowo niedostępna. Zapis pozostaje na urządzeniu.'});
    }
    res.setHeader('Content-Type',type || 'application/octet-stream');
    res.status(reply.status).end(Buffer.from(await reply.arrayBuffer()));
  } catch {
    res.status(503).json({error:'Oryginalna centrala jest chwilowo niedostępna. Zapis pozostaje na urządzeniu.'});
  }
}
