/**
 * Internal read-only adapter ports for the pending Hub/Connect grant contract.
 * NOT a wire DTO, authentication implementation, or production tool registration.
 * Only a trusted server composition may provide the verifier and domain reader.
 */
export type ConnectFinancialRead = {
  actorUid: string;
  householdId: string;
  scope: 'personal' | 'household';
  grantRef: string;
  question: string;
};
export type VerifiedReadGrant = {
  appId: 'nestbalance';
  actorUid: string;
  householdId: string;
  scope: 'personal' | 'household';
  ownerUid: string | null;
  grantRef: string;
  expiresAtMs: number;
  canRead: boolean;
};
type DomainReadInput = Pick<ConnectFinancialRead,'actorUid'|'householdId'|'scope'|'question'>;
export type ConnectReadResult<T> =
  | { kind: 'ready'; data: T }
  | { kind: 'invalid' | 'forbidden' | 'unavailable' };

export type ConnectReadPorts<T> = {
  // Must authenticate service and resolve a fresh, revocable grant from Hub.
  verifyGrant: (request: Omit<ConnectFinancialRead,'question'>) => Promise<VerifiedReadGrant | null>;
  // Must revalidate domain membership and apply the same explicit scope.
  readDomain: (request: DomainReadInput) => Promise<T>;
};
const id = (value:unknown): value is string => typeof value==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
export async function readConnectFinancialDomain<T>(
  request: ConnectFinancialRead, ports?: ConnectReadPorts<T>
): Promise<ConnectReadResult<T>> {
  if(!request || !id(request.actorUid) || !id(request.householdId) ||
    !id(request.grantRef) || (request.scope!=='personal'&&request.scope!=='household') ||
    typeof request.question!=='string' || request.question.length>800) return {kind:'invalid'};
  const question=request.question.normalize('NFKC').replace(/\s+/g,' ').trim();
  if(!question||question.length>400) return {kind:'invalid'};
  if(!ports) return {kind:'unavailable'};
  const {actorUid,householdId,scope,grantRef}=request;
  try {
    const context={actorUid,householdId,scope,grantRef};
    const valid=(grant:VerifiedReadGrant|null):grant is VerifiedReadGrant =>
      !!grant && grant.appId==='nestbalance' && grant.actorUid===actorUid &&
      grant.householdId===householdId && grant.scope===scope && grant.grantRef===grantRef &&
      grant.canRead===true && Number.isSafeInteger(grant.expiresAtMs) && grant.expiresAtMs>Date.now() &&
      grant.ownerUid===(scope==='personal'?actorUid:null);
    const grant=await ports.verifyGrant(context);
    if(!valid(grant)) return {kind:'forbidden'};
    const data=await ports.readDomain({actorUid,householdId,scope,question});
    // Never publish a result if the grant expired or was revoked while the domain was reading.
    if(!valid(grant)||!valid(await ports.verifyGrant(context))) return {kind:'forbidden'};
    return {kind:'ready',data};
  } catch {
    return {kind:'unavailable'};
  }
}
