import {randomBytes} from "node:crypto";
import {appendFileSync,readFileSync} from "node:fs";
const {NETLIFY_AUTH_TOKEN:raw,GITHUB_REPOSITORY_ID:id,GITHUB_OUTPUT:output} = process.env;
// Accept a pasted shell assignment, quoted value or Authorization header.
const unquote = s => s.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
const token = unquote(unquote(raw ?? "").replace(/^(?:(?:export\s+)?NETLIFY_AUTH_TOKEN\s*=\s*|(?:Authorization:\s*)?Bearer\s+)/i, ""));
if (/\s/.test(token)) throw Error("Unexpected whitespace in Netlify credential");
if (!token) throw Error("Set NETLIFY_AUTH_TOKEN in Settings → Secrets and variables → Actions → Repository secrets");
if (process.env.GITHUB_ACTIONS && token !== raw) console.log("::add-mask::"+token.replaceAll("%","%25"));
if (!/^\d+$/.test(id)) throw Error("Missing repository ID");
async function api(path,method="GET",body) {
  const r = await fetch("https://api.netlify.com/api/v1/"+path,{
    method, redirect:"error", headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify(body)
  });
  if (!r.ok) throw Error("Netlify "+method+" "+path.split("/")[0]+" HTTP "+r.status);
  return r.status===204 ? null : r.json();
}
await api("user");
// Pin the already provisioned production project to this repository. A Netlify
// project can be linked to the same Git repository and still be the dedicated
// LOBO site. Never create or select a different project by a mutable name.
const name="lobo-gam-"+id;
const expectedSiteId="07f24365-6999-48b4-82a0-2462324e4c3b";
if(id!=="1506803969") throw Error("Unexpected GitHub repository ID");
const site=await api("sites/"+expectedSiteId);
async function assertDedicatedSite(site) {
  if(site.id!==expectedSiteId || site.name!==name || site.account_id!=="6a69f2e6008e7657086eac1d")
    throw Error("Unexpected Netlify project identity");
  const linkedRepo=site.build_settings?.repo_url;
  if(linkedRepo) {
    // Accept HTTPS/SSH GitHub URLs and provider metadata without printing the
    // raw URL (it may contain credentials or refer to a private repository).
    const raw=linkedRepo.trim();
    const githubUrl=raw.match(/^(?:https:\/\/(?:[^\s/@]+@)?github\.com\/|ssh:\/\/git@github\.com\/|git@github\.com:)([^?#]+)(?:[?#].*)?$/i);
    const onGitHub=Boolean(githubUrl);
    const path=githubUrl?.[1].toLowerCase().replace(/^\/+|\/+$/g,"").replace(/\.git$/,"");
    const pathMatches=path==="xelnarek/lobo-gam-";
    const provider=site.build_settings?.provider;
    const repoPath=String(site.build_settings?.repo_path??"").toLowerCase().replace(/^\/+|\/+$/g,"").replace(/\.git$/,"");
    const repoId=String(site.build_settings?.repo_id??"");
    const metadataMatches=provider==="github" && (repoPath==="xelnarek/lobo-gam-" || repoId===id);
    if(onGitHub ? !pathMatches : !metadataMatches) {
      // A CLI-managed site can have opaque source metadata. Validate the
      // published deployment separately and never copy secrets in this case.
      const current = site.published_deploy;
      const verifiedManual = current?.id === "6b2d0bb768106784b9017789";
      const fromLobo = /^LOBO xelnarek\/Lobo-gam- [a-f0-9]{40}$/.test(current?.title);
      if (!onGitHub && provider !== "github" && (verifiedManual || fromLobo)) {
        const deploy = await api("deploys/"+encodeURIComponent(current.id));
        if (deploy.site_id === expectedSiteId && deploy.state === "ready" &&
            !deploy.build_id && (verifiedManual ? !deploy.commit_ref : deploy.title === current.title))
          return false;
      }
      console.log("Netlify source identity:", JSON.stringify({
        githubHost:onGitHub, githubProvider:provider==="github",
        repositoryPathMatches:repoPath==="xelnarek/lobo-gam-",
        repositoryIdMatches:repoId===id
      }));
      throw Error("Netlify project is linked to a different or unverified repository");
    }
  }
}
const syncEnvironment = await assertDedicatedSite(site) !== false;
if (process.argv.includes("--deploy")) {
  if (process.env.NETLIFY_SITE_ID !== expectedSiteId) throw Error("Unexpected deploy target");
  const {execFileSync} = await import("node:child_process");
  execFileSync("netlify", ["deploy","--build","--prod","--message","LOBO xelnarek/Lobo-gam- "+process.env.GITHUB_SHA], {
    stdio:"inherit", env:{...process.env, NETLIFY_AUTH_TOKEN:token}
  });
  process.exit(0);
}

appendFileSync(output,"site="+site.id+"\nurl=https://"+name+".netlify.app\n");
console.log("Site: https://"+name+".netlify.app");
if (!syncEnvironment) {
  console.log("Keeping the verified manual project's existing configuration");
  process.exit(0);
}
const config=JSON.parse(readFileSync("firebase-applet-config.json","utf8"));
const vars={};
for(const key of ["GEMINI_API_KEY","GEMINI_MODEL","GEMINI_TTS_MODEL","OPENAI_API_KEY","OPENAI_MODEL","AI_PROVIDER","SQL_HOST","SQL_PORT","SQL_DB_NAME","SQL_USER","SQL_PASSWORD","SQL_SSL","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN"]) {
  if(process.env[key]) vars[key]=process.env[key];
}
for(const field of ["projectId","apiKey","authDomain","appId","storageBucket","messagingSenderId","databaseId"]) {
  const key="NEXT_PUBLIC_FIREBASE_"+field.replace(/[A-Z]/g,c=>"_"+c).toUpperCase();
  vars[key]=process.env[key] || config[field] || (field==="databaseId" ? "ai-studio-lobogame-62531563-a326-4b04-b2c9-73a20b56b9e3" : "");
}
const path="accounts/"+site.account_id+"/env";
const query="?site_id="+site.id;
const existing=await api(path+query);
// Netlify owns its own persistent key. Never rotate it during deployment.
if (!existing.some(v=>v.key==="APP_SECRET")) {
  vars.APP_SECRET=randomBytes(32).toString("base64");
  console.log("Initializing a dedicated Netlify game key");
}
const create=[];
for(const [key,value] of Object.entries(vars)) {
  const entry={key,values:[{context:"all",value}]};
  if(existing.some(v=>v.key===key)) await api(path+"/"+key+query,"PUT",entry);
  else create.push(entry);
}
if(create.length) await api(path+query,"POST",create);
console.log("Configured environment variable count:",Object.keys(vars).length);
