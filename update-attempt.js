import { SEND_REASON_LABELS } from './send-diagnostics.js';
// The last user-visible attempt is separate from anonymous technical diagnostics
export const UPDATE_ATTEMPT_KEY = 'predify.last-update-attempt.v1';
export const UPDATE_ATTEMPT_HISTORY_KEY = 'predify.update-attempt-history.v1';
export const UPDATE_ATTEMPT_LIMIT = 3;
export const DIAGNOSTIC_ATTEMPT_LIMIT = 100;
export const ATTEMPT_RESULTS = {
  pending:'Aguardando confirmação, se a tentativa foi interrompida, confira a playlist antes de repetir',
  confirmed:'Atualização confirmada pelo Spotify',
  'rate-limit':'Falhou: limite de chamadas do Spotify atingido',
  auth:'Falhou: a conexão com o Spotify expirou ou foi revogada, conecte novamente',
  access:'Falhou: o Spotify recusou o acesso, confira a conta e as permissões da playlist',
  'not-found':'Falhou: música ou playlist não encontrada no Spotify',
  'invalid-sequence':'Falhou: não foi possível montar a sequência, confira o catálogo e a abertura',
  'backup-failed':'Falhou antes do envio: não foi possível preparar o backup da playlist',
  'spotify-error':'Falhou: o Spotify recusou a atualização',
  'unknown-write':'Não foi possível confirmar: houve uma falha durante o envio, confira a playlist antes de repetir',
  interrupted:'Não foi possível confirmar: a tentativa foi interrompida, confira a playlist antes de repetir',
  cancelled:'Tentativa cancelada antes do envio ao Spotify',
  blocked:'Tentativa bloqueada antes do envio'
};
export const ATTEMPT_ORIGINS = {manual:'Manual',remote:'Apresentação remota',inject:'Inject neste aparelho'};
export function cleanUpdateAttempt(value) {
  if (!value || typeof value.id!=='string' || !/^[a-zA-Z0-9-]{8,80}$/.test(value.id) || !Object.hasOwn(ATTEMPT_ORIGINS,value.origin) || !Object.hasOwn(ATTEMPT_RESULTS,value.result) || !Number.isFinite(value.at) || value.at<=0 || typeof value.word!=='string' || !value.word.trim()) return null;
  const details={};
  for(const key of ['backupStartedAt','backupReadAt','backupSavedAt','writeStartedAt','confirmedAt'])if(Number.isSafeInteger(value[key])&&value[key]>=value.at)details[key]=value[key];
  if(['backup','write','prepare'].includes(value.stage))details.stage=value.stage;
  if(ERROR_KINDS.has(value.errorKind))details.errorKind=value.errorKind;
  if(Array.isArray(value.reasonCodes))details.reasonCodes=[...new Set(value.reasonCodes.filter(reason=>Object.hasOwn(SEND_REASON_LABELS,reason)))].slice(0,20);
  if(typeof value.observationId==='string'&&/^[a-f0-9-]{8,64}$/.test(value.observationId))details.observationId=value.observationId;
  if(Number.isSafeInteger(value.items)&&value.items>=0&&value.items<=100)details.items=value.items;
  return {...details,id:value.id,word:value.word.trim().slice(0,100),origin:value.origin,at:value.at,updatedAt:Math.max(value.at,Number(value.updatedAt)||value.at),result:value.result,
    ...(Number.isInteger(value.status)&&value.status>=100&&value.status<=599?{status:value.status}:{})};
}
export function createUpdateAttempt(word,origin,at=Date.now()) {
  return cleanUpdateAttempt({id:crypto.randomUUID(),word,origin,at,updatedAt:at,result:'pending'});
}
export function finishUpdateAttempt(attempt,result,status) {
  return cleanUpdateAttempt({...attempt,result,status,updatedAt:Date.now()});
}
export function updateAttemptError(error,stage='write') {
  if(error?.status===429)return 'rate-limit';
  if(error?.code==='spotify-auth'||error?.status===401)return 'auth';
  if(error?.status===403)return 'access';
  if(error?.status===404)return 'not-found';
  if(stage==='backup')return 'backup-failed';
  if(error?.status>=400&&error.status<500)return 'spotify-error';
  return 'unknown-write';
}
export function newestUpdateAttempt(...values) {
  return values.map(cleanUpdateAttempt).filter(Boolean).reverse().sort((a,b)=>b.at-a.at || b.updatedAt-a.updatedAt)[0] || null;
}
// Merge repeated status snapshots by ID, never let a stale pending snapshot
// replace a completed result, and order by attempt time rather than reply time
export function mergeDiagnosticAttempts(...values) {
  const byId = new Map();
  for (const value of values.flat()) {
    const next = cleanUpdateAttempt(value);
    if (!next) continue;
    const previous = byId.get(next.id);
    if (!previous || (previous.result === 'pending' && next.result !== 'pending') ||
      ((previous.result === 'pending') === (next.result === 'pending') && next.updatedAt >= previous.updatedAt)) byId.set(next.id,next);
  }
  return [...byId.values()].sort((a,b)=>b.at-a.at || b.id.localeCompare(a.id)).slice(0,DIAGNOSTIC_ATTEMPT_LIMIT);
}
export function mergeUpdateAttempts(...values) {
  return mergeDiagnosticAttempts(...values).filter(a=>a.result!=='blocked').slice(0,UPDATE_ATTEMPT_LIMIT);
}
export const ERROR_KINDS=new Set(['timeout','aborted','connection','invalid-response','http','storage','missing-confirmation','unknown']);
export function diagnosticErrorKind(error) {
  if(ERROR_KINDS.has(error?.code))return error.code;
  if(error?.name==='TimeoutError'||error?.cause?.name==='TimeoutError')return 'timeout';
  if(error?.name==='AbortError'||error?.cause?.name==='AbortError')return 'aborted';
  if(error?.name==='SyntaxError')return 'invalid-response';
  if(Number.isInteger(error?.status))return 'http';
  if(error?.name==='QuotaExceededError'||error?.name==='SecurityError')return 'storage';
  if(error?.name==='TypeError'||error?.cause?.name==='TypeError')return 'connection';
  return 'unknown';
}
// Raw words are retained in the private attempt history, included automatically in user-initiated diagnostic exports, not anonymous telemetry
export function exportUpdateAttempts(values,includeWords=false) {
  return mergeDiagnosticAttempts(values).map(({word,...attempt})=>includeWords?{...attempt,word}:attempt);
}
export function createUpdateAttemptStore(storage=globalThis.localStorage) {
  let current=[],storageLimited=false;
  function read(key) {try{return JSON.parse(storage.getItem(key));}catch{return null;}}
  const readHistory=()=>{const value=read(UPDATE_ATTEMPT_HISTORY_KEY);return Array.isArray(value)?value:[];};
  current=mergeDiagnosticAttempts(read(UPDATE_ATTEMPT_KEY),readHistory());
  return {
    get(){return this.list()[0] || null;},
    list(){return mergeUpdateAttempts(this.diagnosticList());},
    diagnosticList(){current=mergeDiagnosticAttempts(current,readHistory());return current;},
    save(value){const next=mergeDiagnosticAttempts(current,readHistory(),value);if(JSON.stringify(next)!==JSON.stringify(current)){current=next;try{storage.setItem(UPDATE_ATTEMPT_HISTORY_KEY,JSON.stringify(current));}catch{storageLimited=true;}}return current[0] || null;},
    get storageLimited(){return storageLimited;}
  };
}
