import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessScopedRecord, normalizeFinancialScope, scopedDedupNamespace, scopedOwnerUid, matchesFinancialView, scopedCommitmentKey } from '../.core-dist/core/privacy.js';

test('legacy records remain household-visible',()=>{
  assert.equal(normalizeFinancialScope(undefined),'household');
  assert.equal(canAccessScopedRecord({},'u1'),true);
});

test('personal records are visible only to their owner',()=>{
  assert.equal(canAccessScopedRecord({scope:'personal',ownerUid:'u1'},'u1'),true);
  assert.equal(canAccessScopedRecord({scope:'personal',ownerUid:'u1'},'u2'),false);
  assert.equal(canAccessScopedRecord({scope:'personal'},'u1'),false);
});

test('personal dedup namespace is user-isolated',()=>{
  assert.equal(scopedDedupNamespace('household','u1'),'household');
  assert.notEqual(scopedDedupNamespace('personal','u1'),scopedDedupNamespace('personal','u2'));
  assert.equal(scopedOwnerUid('personal','u1'),'u1');
  assert.equal(scopedOwnerUid('household','u1'),null);
});

test('financial view never includes another person or mixes personal and household',()=>{
  const mine={scope:'personal',ownerUid:'u1'};
  const theirs={scope:'personal',ownerUid:'u2'};
  const shared={scope:'household'};
  for(const view of ['personal','household','all']) assert.equal(matchesFinancialView(theirs,'u1',view),false);
  assert.equal(matchesFinancialView(mine,'u1','personal'),true);
  assert.equal(matchesFinancialView(mine,'u1','household'),false);
  assert.equal(matchesFinancialView(shared,'u1','personal'),false);
  assert.equal(matchesFinancialView(shared,'u1','household'),true);
  assert.equal(matchesFinancialView({},'u1','household'),true);
  assert.equal(matchesFinancialView(mine,'u1','all'),true);
  assert.equal(matchesFinancialView(shared,'u1','all'),true);
});
test('payment reconciliation cannot cross privacy namespaces',()=>{
  const shared=scopedCommitmentKey('c1',{scope:'household'});
  const mine=scopedCommitmentKey('c1',{scope:'personal',ownerUid:'u1'});
  const theirs=scopedCommitmentKey('c1',{scope:'personal',ownerUid:'u2'});
  assert.equal(new Set([shared,mine,theirs]).size,3);
  assert.equal(scopedCommitmentKey('c1',{}),shared);
  assert.equal(scopedCommitmentKey('c1',{scope:'personal'}),null);
  assert.equal(scopedCommitmentKey('',{}),null);
});
