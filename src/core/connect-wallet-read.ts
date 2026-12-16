/** Read-only canonical Hub quota transport. No local prices, grants or spending. */
export type WalletHolder={kind:'personal'|'household';ref:string};
type Scope={walletId:string;actorRef:string;appId:'nestbalance'};
type Counts={granted:number;available:number;reserved:number;consumed:number;retired:number};
export type WalletSnapshot={schemaVersion:1;scope:Scope;asOfMs:number;validUntilMs:number;meters:Record<'messages'|'voiceReplies'|'sttSeconds'|'images'|'pdfPages',Counts>;reportUsage?:Counts};
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const uint=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
function counts(v:unknown):Counts{
 if(!obj(v)||!exact(v,['granted','available','reserved','consumed','retired'])||!uint(v.granted)||!uint(v.available)||!uint(v.reserved)||!uint(v.consumed)||!uint(v.retired)||v.granted!==v.available+v.reserved+v.consumed+v.retired)throw Error('WALLET_INVALID');
 return {granted:v.granted,available:v.available,reserved:v.reserved,consumed:v.consumed,retired:v.retired};
}
function scope(v:unknown):Scope{
 if(!obj(v)||!exact(v,['walletId','actorRef','appId'])||!id(v.walletId)||!id(v.actorRef)||v.appId!=='nestbalance')throw Error('WALLET_INVALID');
 return {walletId:v.walletId,actorRef:v.actorRef,appId:'nestbalance'};
}
export function parseWalletHolder(v:unknown):WalletHolder{
 if(!obj(v)||!exact(v,['kind','ref'])||!id(v.ref)||(v.kind!=='personal'&&v.kind!=='household'))throw Error('WALLET_SCOPE_INVALID');
 return {kind:v.kind,ref:v.ref};
}
export function parseWalletScope(v:unknown,holder:WalletHolder,now:number){
 if(!obj(v)||v.success!==true||!obj(v.selection)||!exact(v.selection,['appId','holder'])||v.selection.appId!=='nestbalance'||!obj(v.selection.holder)||!exact(v.selection.holder,['kind','ref'])||v.selection.holder.kind!==holder.kind||v.selection.holder.ref!==holder.ref||!uint(v.validUntilMs)||v.validUntilMs<=now||v.validUntilMs>now+60000)throw Error('WALLET_INVALID');
 return {scope:scope(v.scope),validUntilMs:v.validUntilMs};
}
export function parseWalletSnapshot(v:unknown,expected:Scope,deadline:number,now:number):WalletSnapshot{
 if(!obj(v)||v.success!==true||!obj(v.snapshot))throw Error('WALLET_INVALID');
 const s=v.snapshot,keys=['schemaVersion','scope','asOfMs','validUntilMs','meters'];
 if(Object.hasOwn(s,'reportUsage'))keys.push('reportUsage');
 if(!exact(s,keys)||s.schemaVersion!==1||!uint(s.asOfMs)||s.asOfMs>now+5000||!uint(s.validUntilMs)||s.validUntilMs<=now||s.validUntilMs<=s.asOfMs||s.validUntilMs>now+60000||deadline<=now||!obj(s.meters)||!exact(s.meters,['messages','voiceReplies','sttSeconds','images','pdfPages']))throw Error('WALLET_INVALID');
 const actual=scope(s.scope);
 if(actual.walletId!==expected.walletId||actual.actorRef!==expected.actorRef)throw Error('WALLET_SCOPE_CHANGED');
 return {schemaVersion:1,scope:actual,asOfMs:s.asOfMs,validUntilMs:Math.min(deadline,s.validUntilMs),meters:{messages:counts(s.meters.messages),voiceReplies:counts(s.meters.voiceReplies),sttSeconds:counts(s.meters.sttSeconds),images:counts(s.meters.images),pdfPages:counts(s.meters.pdfPages)},...(Object.hasOwn(s,'reportUsage')?{reportUsage:counts(s.reportUsage)}:{})};
}
export async function readCanonicalWallet(input:{holder:WalletHolder;actorUid:string;token:string;signal:AbortSignal;fetchFn?:typeof fetch;now?:()=>number}):Promise<WalletSnapshot>{
 const holder=parseWalletHolder(input.holder),now=input.now??Date.now;
 if(!id(input.actorUid)||(holder.kind==='personal'&&holder.ref!==input.actorUid)||!input.token||input.token.length>16000||!/^[A-Za-z0-9._~-]+$/.test(input.token))throw Error('WALLET_SCOPE_INVALID');
 const request=async(path:string)=>{
  if(input.signal.aborted)throw Error('WALLET_UNAVAILABLE');
  const r=await (input.fetchFn??fetch)('https://www.millionsnest.com/api/ecosystem/connect/'+path,{method:'POST',headers:{Authorization:'Bearer '+input.token,'Content-Type':'application/json',Accept:'application/json','Cache-Control':'no-store'},body:JSON.stringify({appId:'nestbalance',holder}),signal:input.signal,redirect:'error',cache:'no-store'});
  if(r.status===401||r.status===403)throw Error('WALLET_FORBIDDEN');
  if(!r.ok)throw Error('WALLET_UNAVAILABLE');
  const raw=await r.text();if(input.signal.aborted||raw.length>65536)throw Error('WALLET_UNAVAILABLE');
  return JSON.parse(raw) as unknown;
 };
 const authorized=parseWalletScope(await request('usage-scope'),holder,now());
 return parseWalletSnapshot(await request('usage'),authorized.scope,authorized.validUntilMs,now());
}
