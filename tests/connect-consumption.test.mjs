import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConnectView, connectPaidActionsEnabled } from '../.core-dist/core/connect-consumption.js';

const meter = (available, total) => ({available, total});
const fixture = () => ({
  contractLabel:'Test fixture only', priceMinor:1990, currency:'BRL',
  statusLabel:'Synthetic', version:'fixture-1', updatedAt:'2026-12-15T12:00:00Z',
  messages:meter(186,300), usedMessages:114, voice:meter(42,60),
  transcriptionSeconds:meter(2280,3600), images:meter(57,90),
  pdfPages:meter(45,60), visualReportsIncluded:true, renewalAt:null
});
const read = data => loadConnectView({read:async()=>data});

test('unconfigured central authority never yields a fake balance or allows paid actions', async()=>{
  assert.deepEqual(await loadConnectView(), {kind:'unavailable'});
  assert.equal(connectPaidActionsEnabled,false);
});
test('valid synthetic response is displayed verbatim, not recomputed from resource limits',async()=>{
  const data=fixture();
  assert.deepEqual(await read(data),{kind:'ready',data});
});
test('zero balance is valid only when supplied by the reader',async()=>{
  const data={...fixture(),messages:meter(0,300),usedMessages:300};
  assert.equal((await read(data)).kind,'ready');
});
test('malformed, missing, negative or over-limit data fails closed',async()=>{
  for(const data of [null,{}, {...fixture(),messages:meter(-1,300)}, {...fixture(),voice:meter(61,60)}, {...fixture(),priceMinor:1.5}, {...fixture(),usedMessages:115}, {...fixture(),updatedAt:'bad'}]){
    assert.deepEqual(await read(data),{kind:'unavailable'});
  }
});
test('a failed central read does not reuse cached values',async()=>{
  assert.deepEqual(await loadConnectView({read:async()=>{throw Error('offline')}}),{kind:'unavailable'});
});
