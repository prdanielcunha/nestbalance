import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInbox} from '../.core-dist/core/inbox.js';
const row=(id,kind,data)=>({id,kind,data,createdAtMs:1});
test('other member private records and unknown scopes never appear or resolve documents',()=>{
 const records=[row('a','document',{originalName:'Shared',extractionState:'ready'}),row('b','movement',{scope:'personal',ownerUid:'other',source:'universal_capture',evidenceIds:['a']}),row('c','document',{scope:'unknown',originalName:'Secret'})];
 const result=buildInbox(records,'me','all');
 assert.equal(result.items.length,1);assert.equal(result.items[0].stage,'review');
});
test('links cannot cross personal and household namespaces even in combined view',()=>{
 const records=[row('a','document',{scope:'personal',ownerUid:'me',extractionState:'ready'}),row('b','account',{evidenceId:'a'})];
 assert.equal(buildInbox(records,'me','all').items[0].stage,'review');
 records[1].data.scope='personal';records[1].data.ownerUid='me';
 assert.equal(buildInbox(records,'me','personal').items[0].stage,'resolved');
 assert.equal(buildInbox(records,'me','household').items.length,0);
});
test('counts cover only bounded returned records',()=>{
 const result=buildInbox(Array.from({length:200},(_,i)=>row(String(i),'document',{status:'awaiting_upload'})),'me','all');
 assert.equal(result.items.length,160);assert.equal(result.counts.processing,160);
});
