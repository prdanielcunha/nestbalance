export type FinancialScope='household'|'personal';

export function normalizeFinancialScope(value:unknown):FinancialScope{
  return value==='personal'?'personal':'household';
}

export function scopedOwnerUid(scope:FinancialScope,uid:string){
  return scope==='personal'?uid:null;
}

export function canAccessScopedRecord(data:any,uid:string){
  const scope=normalizeFinancialScope(data?.scope);
  if(scope==='household') return true;
  return typeof data?.ownerUid==='string'&&data.ownerUid===uid;
}

export function canMutateScopedRecord(data:any,uid:string){
  return canAccessScopedRecord(data,uid);
}

export function scopedDedupNamespace(scope:FinancialScope,uid:string){
  return scope==='personal'?'personal:'+uid:'household';
}

/** Apply the authorized app view after household membership has been verified. */
export type FinancialView = FinancialScope | 'all';
export function matchesFinancialView(data:{scope?:unknown;ownerUid?:unknown},uid:string,view:FinancialView){
  if(!canAccessScopedRecord(data,uid)) return false;
  return view==='all'||normalizeFinancialScope(data.scope)===view;
}

/** A payment can only settle a commitment in the same privacy namespace. */
export function scopedCommitmentKey(commitmentId:string,data:{scope?:unknown;ownerUid?:unknown}):string|null{
  if(!commitmentId) return null;
  const scope=normalizeFinancialScope(data.scope);
  if(scope==='personal'&&(typeof data.ownerUid!=='string'||!data.ownerUid)) return null;
  return JSON.stringify([scope,scope==='personal'?data.ownerUid:null,commitmentId]);
}
