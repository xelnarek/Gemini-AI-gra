// Server-only deterministic LOBO engine. It never imports an AI SDK or uses a paid generator.
// A separate game-id namespace keeps Netlify's pre-existing encrypted saves intact.
import crypto from 'node:crypto';
import { z } from 'zod';
import { IntroRequestSchema, TwistRequestSchema, FinaleRequestSchema, UnsealRequestSchema, ActionSceneSchema, PublicInterrogationRoundSchema, type TwistResponse, type FinaleResponse } from '@/src/types/game';
import { ALL_FALLBACK_CASES, buildFallbackIntro, buildFallbackTwist, pickPenalty } from './fallback';
import { unsealSolution, unsealPlayerSecret, unsealLeak, CryptoConfigError } from './crypto';
import { evaluateConfrontation } from './escalation';
import { evaluateSuspectScan, getInterrogationReaction, INTERROGATION_APPROACHES } from './solo-mechanics';
import { rankTitleFromScore, scoreDuoDuel, scoreSoloGame, tallyCooperativeVotes, tallyMultiVotes } from './scoring';
import { verifyFirebaseBearerToken, verifyFirebaseRoomHost } from './auth';

const prefix = 'va-';
const reply = (status: number, body: unknown) => ({ status, body });
const fail = (status: number, error: string) => reply(status, {error});
const solo = (mode:string) => mode.startsWith('solo_');
const newId = () => prefix + crypto.randomUUID();
const modesWithRoom = (mode:string) => mode.startsWith('duo_') || mode.startsWith('party_');

export function shouldUseArchive(route:string, body:unknown): boolean {
  if (route === 'gm/catalog' || route === 'gm/intro' || route === 'gm/recover') return true;
  if (!['gm/twist','gm/finale','gm/unseal','gm/interrogate-check','gm/solo-verify'].includes(route)) return false;
  return !!body && typeof body === 'object' && 'gameId' in body && typeof body.gameId === 'string' && body.gameId.startsWith(prefix);
}

const recoverySchema=IntroRequestSchema.extend({
  caseId:z.string().min(1).max(80),
  title:z.string().min(1).max(100),
  suspects:z.array(z.object({id:z.string(),name:z.string(),testimony:z.string()})).min(1).max(12),
  evidence:z.array(z.object({id:z.string(),title:z.string(),description:z.string()})).min(1).max(20),
  actionScenes:z.array(ActionSceneSchema).default([]),
  interrogationRounds:z.array(PublicInterrogationRoundSchema).default([]),
});

export async function archiveRoute(route:string, raw:unknown, auth:string|null) {
  try {
    if(route==='gm/catalog') return reply(200,{cases:ALL_FALLBACK_CASES.map(({id,theme,title,spark,settingLabel})=>({id,theme,title,spark,settingLabel}))});
    // An archive seal must never be accepted under an accidental dev key.
    if(!process.env.APP_SECRET?.trim()) return fail(503,'Archiwum Vercel nie zostało jeszcze skonfigurowane.');
    if(route==='gm/intro' || route==='gm/recover'){
      const parsed = IntroRequestSchema.safeParse(raw);
      if(!parsed.success) return fail(400,'Nieprawidłowe dane startowe partii.');
      const input=parsed.data;
      const {roomCode,players,settings}=input;
      const active=players.filter(p=>!p.isSpectator);
      if(modesWithRoom(settings.mode)!==!!roomCode || (solo(settings.mode)&&players.length>0)) return fail(400,'Tryb nie pasuje do rodzaju partii.');
      if(roomCode){
        const verified=await verifyFirebaseRoomHost(auth,roomCode);
        if(!verified.ok) return fail(verified.status,verified.error);
        if(settings.mode.startsWith('duo_')?active.length!==2:active.length<2) return fail(400,'Nieprawidłowa liczba aktywnych graczy.');
      }
      if(settings.mode==='pass_play'&&(active.length<2||new Set(active.map(p=>p.uid)).size!==active.length)) return fail(400,'Wymagane są osobne miejsca graczy.');
      let presetId=input.presetId;
      if(route==='gm/recover'){
        const recovery=recoverySchema.safeParse(raw);
        if(!recovery.success||!solo(settings.mode)||roomCode) return fail(400,'Można odzyskać tylko zapisane akta solo.');
        const old=recovery.data;
        const blueprint=ALL_FALLBACK_CASES.find(c=>c.id===old.caseId&&c.theme===settings.theme&&c.title===old.title);
        const same=(a:unknown[],b:unknown[])=>a.length===b.length&&JSON.stringify(a)===JSON.stringify(b);
        if(!blueprint || !same(old.suspects,blueprint.suspects.map(({id,name,testimony})=>({id,name,testimony})))
          || !(same(old.evidence,blueprint.evidence.map(({id,title,description})=>({id,title,description})))||
             same(old.evidence,blueprint.evidence.slice(0,3).map(({id,title,description})=>({id,title,description}))))
          || (settings.mode==='solo_action'&&!same(old.actionScenes,blueprint.actionScenes.map(scene=>ActionSceneSchema.parse(scene))))
          || (settings.mode==='solo_interrogate'&&!same(old.interrogationRounds,blueprint.interrogationRounds.map(round=>PublicInterrogationRoundSchema.parse(round)))))
          return fail(409,'Zapis nie odpowiada dostępnym aktom. Pozostawiono go bez zmian.');
        presetId=blueprint.id;
      }
      if(presetId&&!ALL_FALLBACK_CASES.some(c=>c.id===presetId&&c.theme===settings.theme)) return fail(400,'Scenariusz nie pasuje do wybranego świata.');
      const dossier=buildFallbackIntro({...input,settings:{...settings,apiUsage:'ultra'},presetId,gameId:newId(),seed:crypto.randomInt(0,1<<30),reason:'Akta z archiwum LOBO. Gra działa bez modelu AI.'});
      if(route==='gm/recover') return reply(200,{gameId:dossier.gameId,solutionBlob:dossier.solutionBlob});
      return reply(200,dossier);
    }
    if(route==='gm/unseal'){
      const parsed=UnsealRequestSchema.safeParse(raw);
      if(!parsed.success) return fail(400,'Nieprawidłowe dane koperty.');
      const input=parsed.data;
      const verified=await verifyFirebaseBearerToken(auth,input.uid);
      if(!verified.ok) return fail(verified.status,verified.error);
      if(!input.gameId.startsWith(prefix)) return fail(400,'Koperta pochodzi z innej centrali.');
      if(input.kind==='leak'){
        if(!input.round)return fail(400,'Brak rundy.');
        return reply(200,{kind:'leak',leak:unsealLeak(input.sealed,input.roomCode,input.gameId,input.uid,input.round)});
      }
      return reply(200,{kind:'secret',secret:unsealPlayerSecret(input.sealed,input.roomCode,input.gameId,input.uid)});
    }
    if(!['gm/twist','gm/finale'].includes(route)) return fail(409,'Ta funkcja wymaga oryginalnej centrali.');
    const parsed=(route==='gm/twist'?TwistRequestSchema:FinaleRequestSchema).safeParse(raw);
    if(!parsed.success) return fail(400,'Nieprawidłowe dane akt.');
    const input=parsed.data;
    const {settings,gameId,roomCode,solutionBlob}=input;
    if(!gameId.startsWith(prefix)||!solutionBlob||modesWithRoom(settings.mode)!==!!roomCode) return fail(400,'Niezgodne akta.');
    if(roomCode){
      const verified=await verifyFirebaseRoomHost(auth,roomCode);
      if(!verified.ok)return fail(verified.status,verified.error);
    }
    const solution=unsealSolution(solutionBlob,roomCode||'solo',gameId);
    if(solution.mode!==settings.mode)return fail(400,'Wybrany tryb nie odpowiada zapieczętowanej sprawie.');
    if('type' in input){
      const base = {archetype:'dirty_leak' as const,stamp:'AKTA',hotSeatQuestion:'',leakHint:'',sealedLeaks:[],timePenaltySeconds:0,tensionDelta:0,spotlightSeconds:0,bonusPoints:0,hardcoreFail:false,suspicionShift:0,fallbackUsed:true};
      if(input.type==='twist')return reply(200,buildFallbackTwist({settings:{...settings,apiUsage:'ultra'},mode:settings.mode,round:input.round,gameId,roomCode,players:input.players,evidenceIds:input.evidenceIds,mistakes:input.mistakes,burnedCount:input.burnedEvidenceIds.length,reportsCount:input.reports.length,existingTwist:input.existingTwist}));
      const blueprint=ALL_FALLBACK_CASES.find(c=>c.id===solution.caseId);
      const witness=blueprint?.suspects.find(s=>s.id===input.npcId);
      if(!witness)return fail(400,'Wybierz świadka z akt sprawy.');
      if(input.type==='confront'){
        if(!blueprint?.evidence.some(e=>e.id===input.evidenceId)||!input.evidenceId)return fail(400,'Wybierz właściwy dowód.');
        const result=evaluateConfrontation({solution,npcId:witness.id,npcName:witness.name,evidenceId:input.evidenceId,hardcoreLimit:settings.hardcoreLimit,priorMistakes:input.mistakes});
        return reply(200,{...base,archetype:result.outcome==='hit'?'burned_alibi':'live_sabotage',headline:result.headline,narration:result.npcAnswer,detail:result.outcome==='hit'?'Potwierdzono sprzeczność.':'Sprawdź połączenie z dowodem.',stamp:result.stamp,npcAnswer:result.npcAnswer,confrontOutcome:result.outcome,npcNewState:result.npcNewState,npcMemoryNote:result.npcMemoryNote,timePenaltySeconds:result.timePenaltySeconds,tensionDelta:result.tensionDelta,bonusPoints:result.bonusPoints,hardcoreFail:result.hardcoreFail,suspicionShift:result.outcome==='hit'?2:-1} satisfies TwistResponse);
      }
      if(input.type==='scan'){
        const result=evaluateSuspectScan({solution,npcId:witness.id,npcName:witness.name});
        return reply(200,{...base,headline:result.headline,narration:result.narration,detail:result.detail,stamp:'PRZEŚWIETLENIE',npcAnswer:result.narration,npcNewState:result.npcNewState,npcMemoryNote:result.npcMemoryNote,scanSecret:result.scanSecret,tensionDelta:result.tensionDelta} satisfies TwistResponse);
      }
      if(!input.question?.trim()||input.previousQuestions.length>=5)return fail(400,'Wpisz pytanie. Limit: pięć pytań.');
      const approach=INTERROGATION_APPROACHES[input.interrogationApproach];
      // Quote public witness testimony instead of inventing facts or revealing the sealed plan.
      const answer=[witness.testimony,witness.alibi].filter(Boolean).join(' ').slice(0,320);
      const reaction=getInterrogationReaction(input.interrogationApproach,input.question,answer);
      return reply(200,{...base,headline:('Zeznanie: '+witness.name).slice(0,100),narration:approach.opening,detail:'Odpowiedź na podstawie zapisanych akt. Zestaw zeznanie z dowodami.',stamp:'PRZESŁUCHANIE',npcAnswer:answer,npcNewState:reaction.npcNewState,npcMemoryNote:reaction.npcMemoryNote,tensionDelta:approach.tensionDelta} satisfies TwistResponse);
    }
    let won=false,score=0,maxScore=300,rankTitle='Świadek Przypadkowy';
    let breakdown:FinaleResponse['breakdown']=[],awards:FinaleResponse['awards']=[],interrogationFeedback:FinaleResponse['interrogationFeedback']=[];
    if(solo(settings.mode)){
      ({won,score,maxScore,rankTitle,breakdown,interrogationFeedback}=scoreSoloGame(settings.mode,solution,input.verdict));
    }else if(settings.mode==='duo_coop'||settings.mode==='party_coop'){
      const ids=new Set([solution.culpritId,...solution.plan.lieMatrix.map(x=>x.npcId),...solution.plan.npcSecrets.map(x=>x.npcId),solution.plan.redHerring?.suspectId??'',solution.plan.falseLeadRef].filter(Boolean));
      const result=tallyCooperativeVotes(input.players,input.votes,solution.culpritId,input.suspectIds.length?input.suspectIds.filter(id=>ids.has(id)):[...ids]);
      won=result.culpritCaught;awards=result.awards;score=awards.reduce((sum,a)=>sum+a.points,0);maxScore=Math.max(100,input.players.filter(p=>!p.isSpectator).length*100);
      rankTitle=won?'Zespół Nieomylnych':'Zespół z Luką';breakdown=awards.map(a=>({label:a.nick,points:a.points}));
    }else if(settings.mode==='duo_duel'||settings.mode==='duo_blackmail'){
      const result=scoreDuoDuel(input.players,solution,input.verdict.duelAnswers);won=result.culpritCaught;awards=result.awards;score=Math.max(0,...awards.map(a=>a.points));maxScore=Math.max(100,solution.duelKeys.length*100);rankTitle=rankTitleFromScore(score,maxScore);breakdown=awards.map(a=>({label:a.nick,points:a.points}));
    }else{
      const result=tallyMultiVotes(input.players,input.votes,solution.culpritId);won=result.culpritCaught;awards=result.awards;score=won?140:40;maxScore=220;rankTitle=won?'Komisarz Bez Litości':'Duch Bez Odcisków';breakdown=awards.map(a=>({label:a.nick,points:a.points}));
    }
    return reply(200,{gameId,caseTitle:input.caseTitle,won,score,maxScore,rankTitle,culpritId:solution.culpritId,culpritName:solution.culpritName,motive:solution.motive,method:solution.method,contradiction:solution.contradiction,falseLeadReveal:solution.rebuttal||'Brak dodatkowego fałszywego tropu.',timelineBullets:solution.plan.timeline,truthSummary:solution.truthSummary,epilogueNarration:(won?'Sprawa zamknięta. ':'Sprawa nierozwiązana. ')+solution.culpritName+'. '+solution.contradiction,penaltySuggestion:solution.penaltySuggestion||pickPenalty(settings,score),chronicleText:input.caseTitle+' — '+solution.truthSummary,breakdown,awards,interrogationFeedback,intensity:settings.intensity,fallbackUsed:true} satisfies FinaleResponse);
  }catch(error){
    if(error instanceof CryptoConfigError) return fail(503,'Klucz archiwum jest niedostępny.');
    // Never reveal parser details, answer keys, private roles or tokens.
    return fail(route==='gm/unseal'?403:400,'Nie udało się potwierdzić zapieczętowanych akt.');
  }
}
