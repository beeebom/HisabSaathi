import assert from 'node:assert/strict';
import test from 'node:test';
import {
  seed, candidates, confirmPayment, history, addCredit, addPayment, fromNote, sampleNote, parseAmount,
  emptyLedger, restoreBackup, statementCSV,
} from '../public/ledger.mjs';
import {handle} from '../api/sarvam.mjs';

test('review is read-only, retries are idempotent, and histories stay separate',()=>{
  const state=seed(), payment=state.payments[0];
  const credit=candidates(state,payment,fromNote(state,sampleNote))[0];
  assert.equal(credit.before,50000);
  const review={payment:payment.id,credit:credit.id,before:credit.before,amount:payment.amount,note:sampleNote};
  assert.deepEqual(history(state,'ramesh').map(entry=>entry.amount),[50000]);
  assert.equal(confirmPayment(state,review),'ramesh');
  const restarted=JSON.parse(JSON.stringify(state));
  confirmPayment(restarted,review);
  assert.deepEqual(history(restarted,'ramesh').map(entry=>entry.amount),[50000,-20000]);
  assert.deepEqual(history(restarted,'meena').map(entry=>entry.amount),[85000]);
  assert.throws(()=>confirmPayment(restarted,{...review,credit:'household'}),/changed/);
});

test('a new shop can move its confirmed ledger between devices and export a statement',()=>{
  const shop=emptyLedger();
  const id=addCredit(shop,{customer:'Kiran',description:'=Rice, "large"',amount:'500.50'});
  const payment=addPayment(shop,{reference:'UPI123',amount:'200'});
  confirmPayment(shop,{payment,credit:shop.credits[0].id,before:50050,amount:20000,note:'Rice'});
  const backup=JSON.parse(JSON.stringify({format:'hisabsaathi-v1',ledger:shop}));
  const restored=emptyLedger();
  restoreBackup(restored,backup);
  assert.deepEqual(restored,shop);
  assert.match(statementCSV(restored,id),/300\.50$/);
  assert.ok(statementCSV(restored,id).includes(`"'=Rice, ""large"""`));
  assert.throws(()=>restoreBackup(restored,backup),/empty ledger/);
  backup.ledger.payments[0].amount=90000;
  const target=emptyLedger();
  assert.throws(()=>restoreBackup(target,backup),/valid HisabSaathi/);
  assert.deepEqual(target,emptyLedger());
});

test('manual entries support multiple customers, paise and stale-review protection',()=>{
  const state=seed();
  const id=addCredit(state,{customer:'Asha',description:'Rice',amount:'120.50'});
  assert.equal(addCredit(state,{customer:' asha ',description:'Lentils',amount:'50'}),id);
  assert.throws(()=>parseAmount('1.001'),/positive/);
  const p1=addPayment(state,{reference:'UPI-1',amount:'100.50'});
  const p2=addPayment(state,{reference:'UPI-2',amount:'30'});
  assert.throws(()=>addPayment(state,{reference:'upi-1',amount:'100.50'}),/already/);
  const credit=candidates(state,state.payments.find(p=>p.id===p1),id)[0];
  confirmPayment(state,{payment:p1,credit:credit.id,before:12050,amount:10050,note:''});
  assert.throws(()=>confirmPayment(state,{payment:p2,credit:credit.id,before:12050,amount:3000,note:''}),/changed/);
  assert.equal(fromNote(state,'Ramesh and Meena paid their credit'),null);
});

test('Vercel API keeps the key server-side, checks origin and reserves quota',async()=>{
  const origin='https://sample.example';
  const env={SARVAM_API_KEY:'test-key',UPSTASH_REDIS_REST_URL:'https://redis.example',UPSTASH_REDIS_REST_TOKEN:'test-token'};
  const request=site=>new Request(origin+'/api/sarvam?action=match',{method:'POST',
    headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify({text:sampleNote})});
  assert.equal((await handle(request('https://elsewhere.example'),env)).status,403);
  assert.equal((await handle(request(origin),{})).status,503);
  const calls=[];
  const send=async (url,init)=>{
    calls.push([url,init]);
    if (url===env.UPSTASH_REDIS_REST_URL) return Response.json({result:1});
    return Response.json({choices:[{message:{content:JSON.stringify({customer:'Ramesh',repayment:true,date:null})}}]});
  };
  const response=await handle(request(origin),env,send);
  assert.deepEqual(await response.json(),{customer:'Ramesh',date:null});
  assert.equal(calls.length,2);
  assert.equal(calls[1][1].headers['api-subscription-key'],'test-key');
  assert.equal((await handle(request(origin),env,async()=>Response.json({result:0}))).status,429);
});
