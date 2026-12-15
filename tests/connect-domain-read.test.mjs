import test from 'node:test';
import assert from 'node:assert/strict';
import { readConnectFinancialDomain } from '../.core-dist/core/connect-domain-read.js';
const req={actorUid:'user_1',householdId:'house_1',scope:'personal',grantRef:'grant_1',question:' Quanto tenho disponível? '};
const grant=()=>({...req,appId:'nestbalance',ownerUid:'user_1',expiresAtMs:Date.now()+60000,canRead:true});
test('unwired adapter is unavailable and malformed or combined scope is rejected',async()=>{
  assert.deepEqual(await readConnectFinancialDomain(req),{kind:'unavailable'});
  for(const r of [{...req,scope:'all'},{...req,householdId:'org/path'},{...req,question:' '}])
    assert.deepEqual(await readConnectFinancialDomain(r),{kind:'invalid'});
});
test('verified exact grant delegates only scoped input to the native read port',async()=>{
  const result=await readConnectFinancialDomain(req,{
    verifyGrant:async input=>{assert.equal('question' in input,false);return grant();},
    readDomain:async input=>{assert.deepEqual(input,{actorUid:'user_1',householdId:'house_1',scope:'personal',question:'Quanto tenho disponível?'});return 186;}
  });
  assert.deepEqual(result,{kind:'ready',data:186});
});
test('missing, revoked, wrong product, household, person, scope or expired grant never reads data',async()=>{
  let calls=0;
  for(const g of [null,{...grant(),canRead:false},{...grant(),appId:'nestfinance'},{...grant(),actorUid:'user_2'},{...grant(),householdId:'house_2'},{...grant(),ownerUid:'user_2'},{...grant(),scope:'household'},{...grant(),grantRef:'other'},{...grant(),expiresAtMs:Date.now()-1}]){
    assert.deepEqual(await readConnectFinancialDomain(req,{verifyGrant:async()=>g,readDomain:async()=>++calls}),{kind:'forbidden'});
  }
  assert.equal(calls,0);
});
test('household grant does not borrow a personal owner',async()=>{
  const request={...req,scope:'household'};
  const ports={verifyGrant:async()=>({...grant(),scope:'household',ownerUid:null}),readDomain:async input=>input.scope};
  assert.deepEqual(await readConnectFinancialDomain(request,ports),{kind:'ready',data:'household'});
  assert.deepEqual(await readConnectFinancialDomain(request,{...ports,verifyGrant:async()=>({...grant(),scope:'household'})}),{kind:'forbidden'});
});
test('verifier failure or native membership denial never returns financial data',async()=>{
  for(const ports of [{verifyGrant:async()=>{throw Error('offline')},readDomain:async()=>1},{verifyGrant:async()=>grant(),readDomain:async()=>{throw Error('HOUSEHOLD_ACCESS_DENIED')}}])
    assert.deepEqual(await readConnectFinancialDomain(req,ports),{kind:'unavailable'});
});
test('revocation during the native query discards the financial result',async()=>{
  let checks=0;
  let reads=0;
  const result=await readConnectFinancialDomain(req,{
    verifyGrant:async()=>++checks===1?grant():null,
    readDomain:async()=>{reads++;return 186;}
  });
  assert.deepEqual(result,{kind:'forbidden'});
  assert.equal(checks,2);
  assert.equal(reads,1);
});
test('central failure after the native query never releases data',async()=>{
  let checks=0;
  const result=await readConnectFinancialDomain(req,{
    verifyGrant:async()=>{if(++checks===1)return grant();throw Error('offline');},
    readDomain:async()=>186
  });
  assert.deepEqual(result,{kind:'unavailable'});
});
