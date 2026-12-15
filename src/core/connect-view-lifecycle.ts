/** UI lifecycle only: scope keys are not authentication or commercial grants. */
export type ConnectScope = { actorUid: string; holder: { kind: 'personal'; ownerUid: string } | { kind: 'household'; householdId: string } };
export type ScopedView<T> = { kind: 'unavailable' | 'loading' } | { kind: 'ready'; data: T };
export function connectScopeKey(scope: ConnectScope): string | null {
  const id = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
  if (!id(scope.actorUid)) return null;
  if (scope.holder.kind === 'personal') {
    if (scope.holder.ownerUid !== scope.actorUid) return null;
    return JSON.stringify(['nestbalance', scope.actorUid, 'personal', scope.holder.ownerUid]);
  }
  if (scope.holder.kind !== 'household' || !id(scope.holder.householdId)) return null;
  return JSON.stringify(['nestbalance', scope.actorUid, 'household', scope.holder.householdId]);
}
/** A stale response must never publish after a new request, scope change or logout. */
export function createConnectViewLifecycle<T>() {
  let generation = 0;
  let key: string | null = null;
  let current: ScopedView<T> = { kind: 'unavailable' };
  const invalidate = () => { generation++; key = null; current = { kind: 'unavailable' }; };
  return {
    invalidate,
    snapshot(scope: ConnectScope): ScopedView<T> {
      const requested = connectScopeKey(scope);
      return requested !== null && requested === key ? current : { kind: 'unavailable' };
    },
    async refresh(scope: ConnectScope, read: () => Promise<ScopedView<T>>): Promise<void> {
      invalidate();
      const requested = connectScopeKey(scope);
      if (requested === null) return;
      key = requested;
      const ticket = generation;
      current = { kind: 'loading' };
      let result: ScopedView<T>;
      try { result = await read(); } catch { result = { kind: 'unavailable' }; }
      if (ticket !== generation || key !== requested) return;
      current = result.kind === 'ready' ? result : { kind: 'unavailable' };
    }
  };
}
