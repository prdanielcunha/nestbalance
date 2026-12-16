import test from 'node:test';
import assert from 'node:assert/strict';
import {readCanonicalWallet,parseWalletHolder} from '../.core-dist/core/connect-wallet-read.js';
const now=1800000000000,holder={kind:'personal',ref:'user_a'},scope={walletId:'wallet_a',actorRef:'actor_a',appId:'nestbalance'};
const meter={granted:12,available:8,reserved:1,consumed:2,retired:1};
const snapshot={schemaVersion:1,scope,asOfMs:now,validUntilMs:now+20000,meters:Object.fromEntries(['messages','voiceReplies','sttSeconds','images','pdfPages'].map(k=>[k,meter])),reportUsage:meter};
const input={holder,actorUid:'user_a',token:'synthetic.token',signal:new AbortController().signal,now:()=>now};
const discovery={success:true,selection:{appId:'nestbalance',holder},scope,validUntilMs:now+15000};
const fixture=(responses,seen=[])=>async(url,opts)=>{seen.push(url);assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.equal(opts.headers.Authorization,'Bearer synthetic.token');assert.deepEqual(JSON.parse(opts.body),{appId:'nestbalance',holder});return Response.json(responses.shift());};
test('independent authorized scope and six meters, no fabricated contract or pricing',async()=>{
 const seen=[];const got=await readCanonicalWallet({...input,fetchFn:fixture([discovery,{success:true,snapshot}],seen)});
 assert.equal(got.validUntilMs,now+15000);assert.deepEqual(got.reportUsage,meter);
 assert.deepEqual(seen,['https://www.millionsnest.com/api/ecosystem/connect/usage-scope','https://www.millionsnest.com/api/ecosystem/connect/usage']);
 assert.equal('price' in got,false);
});
test('wrong owner, organization, extra claims and abort never contact Hub',async()=>{
 let calls=0;const fetchFn=async()=>{calls++;throw Error('unexpected');};
 for(const invalid of [{...input,actorUid:'user_b'},{...input,holder:{kind:'organization',ref:'org_a'}},{...input,holder:{...holder,walletId:'foreign'}},{...input,signal:AbortSignal.abort()}])await assert.rejects(readCanonicalWallet({...invalid,fetchFn}));
 assert.equal(calls,0);assert.throws(()=>parseWalletHolder({kind:'all',ref:'home_a'}));
});
test('reject swapped wallets, stale grant, mismatched household and inconsistent accounting',async()=>{
 for(const first of [{...discovery,validUntilMs:now},{...discovery,selection:{appId:'nestbalance',holder:{kind:'household',ref:'home_a'}}}])await assert.rejects(readCanonicalWallet({...input,fetchFn:fixture([first])}));
 for(const changed of [{...snapshot,scope:{...scope,walletId:'foreign'}},{...snapshot,scope:{...scope,actorRef:'foreign'}},{...snapshot,validUntilMs:now},{...snapshot,reportUsage:{...meter,available:9}}])await assert.rejects(readCanonicalWallet({...input,fetchFn:fixture([discovery,{success:true,snapshot:changed}])}));
});
test('403 and unavailable never become a zero balance',async()=>{
 for(const status of [401,403,404,503])await assert.rejects(readCanonicalWallet({...input,fetchFn:async()=>new Response('{}',{status})}));
});
