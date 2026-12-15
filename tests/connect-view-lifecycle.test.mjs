import test from 'node:test';
import assert from 'node:assert/strict';
import { createConnectViewLifecycle, connectScopeKey } from '../.core-dist/core/connect-view-lifecycle.js';
const personal = actorUid => ({actorUid,holder:{kind:'personal',ownerUid:actorUid}});
const household = (actorUid, householdId) => ({actorUid,holder:{kind:'household',householdId}});
const deferred = () => {let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve};};
const ready = data => ({kind:'ready',data});
test('personal holder cannot be another actor; invalid context does not invoke reader',async()=>{
  const scope={actorUid:'u1',holder:{kind:'personal',ownerUid:'u2'}};
  const state=createConnectViewLifecycle();let calls=0;
  await state.refresh(scope,async()=>{calls++;return ready(10)});
  assert.equal(connectScopeKey(scope),null);assert.equal(calls,0);
});
test('personal and household and different actors cannot reuse snapshots',async()=>{
  const state=createConnectViewLifecycle();await state.refresh(personal('u1'),async()=>ready(186));
  assert.deepEqual(state.snapshot(personal('u1')),ready(186));
  for(const scope of [personal('u2'),household('u1','h1'),household('u2','h1')])assert.equal(state.snapshot(scope).kind,'unavailable');
});
test('late personal result is discarded after household switch',async()=>{
  const state=createConnectViewLifecycle(),old=deferred();
  const pending=state.refresh(personal('u1'),()=>old.promise);
  await state.refresh(household('u1','h1'),async()=>ready(99));
  old.resolve(ready(186));await pending;
  assert.deepEqual(state.snapshot(household('u1','h1')),ready(99));assert.equal(state.snapshot(personal('u1')).kind,'unavailable');
});
test('logout invalidates an outstanding request',async()=>{
  const state=createConnectViewLifecycle(),old=deferred(),scope=personal('u1');
  const pending=state.refresh(scope,()=>old.promise);state.invalidate();old.resolve(ready(186));await pending;
  assert.equal(state.snapshot(scope).kind,'unavailable');
});
test('failed refresh clears an old balance and out-of-order requests do not win',async()=>{
  const state=createConnectViewLifecycle(),scope=personal('u1'),old=deferred();
  await state.refresh(scope,async()=>ready(186));const pending=state.refresh(scope,()=>old.promise);
  assert.equal(state.snapshot(scope).kind,'loading');
  await state.refresh(scope,async()=>{throw Error('offline')});old.resolve(ready(186));await pending;
  assert.equal(state.snapshot(scope).kind,'unavailable');
});
