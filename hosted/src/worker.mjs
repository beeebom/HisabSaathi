import {page} from './page.mjs';
import {demoPage} from './demo.mjs';

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const invalid = () => new Problem(400, 'Check the fields and try again.');
const missing = () => new Problem(404, 'Record not found.');
const changed = () => new Problem(409, 'The payment or credit changed. Review it again.');
const isoDay = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date());
const json = data => Response.json(data, {headers:{'Cache-Control':'private, no-store'}});

function text(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw invalid();
  return value.normalize('NFC').trim();
}
function dateString(value) {
  const date = new Date(value + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+date) || date.toISOString().slice(0,10) !== value) throw invalid();
  return value;
}
function fields(body, keys) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(k => !keys.includes(k))) throw invalid();
}
async function customerId(name) {
  const normalized = name.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
}
async function bytes(request, max) {
  if (Number(request.headers.get('Content-Length')) > max) throw new Problem(413,'Request is too large.');
  const reader = request.body?.getReader();
  if (!reader) throw invalid();
  const parts = [];
  let size = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); throw new Problem(413,'Request is too large.'); }
    parts.push(value);
  }
  if (!size) throw invalid();
  return new Blob(parts);
}

async function provider(env, owner, path, body) {
  if (!env.SARVAM_API_KEY) throw new Problem(503,'Voice and AI are unavailable. Select a customer manually.');
  const quota = await env.DB.prepare(`INSERT INTO ai_usage(owner,day,used) VALUES(?,?,1)
    ON CONFLICT(owner) DO UPDATE SET day=excluded.day,
      used=CASE WHEN ai_usage.day=excluded.day THEN ai_usage.used+1 ELSE 1 END
    WHERE ai_usage.day!=excluded.day OR ai_usage.used<60`).bind(owner,isoDay()).run();
  if (!quota.meta.changes) throw new Problem(429,'Daily voice and AI allowance reached. Select a customer manually.');
  const headers = {'api-subscription-key':env.SARVAM_API_KEY};
  if (typeof body === 'string') headers['Content-Type'] = 'application/json';
  try {
    const res = await fetch('https://api.sarvam.ai/' + path,{method:'POST',headers,body,signal:AbortSignal.timeout(25000)});
    if (!res.ok) throw new Error();
    return await res.json();
  } catch { throw new Problem(503,'Sarvam is unavailable. Retry or select a customer manually.'); }
}
async function interpret(env, owner, value, expected, day=isoDay()) {
  const system = 'Read a shop note in any Indian language. Return JSON with exactly intent, customer and date. ' +
    'Intent is repayment only for an explicit payment of earlier credit, balance for a balance question, otherwise unclear. ' +
    'Customer is the named person without honorifics or null. Date is the credit date as YYYY-MM-DD when specified or null. ' +
    'Do not guess uncertain names or dates. "Kal ke udhaar ka hai" refers to yesterday’s credit. Shop day in India is ' + day + '.';
  const reply = await provider(env,owner,'v2/chat/completions',JSON.stringify({
    model:'sarvam-105b-conversations',temperature:0,max_tokens:512,response_format:{type:'json_object'},
    messages:[{role:'system',content:system},{role:'user',content:value}]
  }));
  try {
    const obj = JSON.parse(reply.choices[0].message.content);
    fields(obj,['intent','customer','date']);
    if (obj.intent !== expected) return null;
    return {name:text(obj.customer,100),date:obj.date === null ? null : dateString(obj.date)};
  } catch { return null; }
}

const creditCols = 'id,customer_id,customer,description,date,amount_paise,balance_paise';
const paymentQuery = `SELECT p.id,p.reference,p.date,p.amount_paise,c.customer_id,
  CASE WHEN p.credit_id IS NULL THEN 'pending' ELSE 'allocated' END AS status
  FROM payments p LEFT JOIN credits c ON c.owner=p.owner AND c.id=p.credit_id WHERE p.owner=?`;

async function createRecord(db,owner,type,b) {
  const credit = type === 'credits';
  fields(b,credit ? ['request_id','customer','description','date','amount_paise'] : ['request_id','reference','amount_paise']);
  const id = text(b.request_id,64), amount = b.amount_paise;
  if (!/^[\w-]{8,64}$/.test(id) || !Number.isSafeInteger(amount) || amount < 1 || amount > 100000000000) throw invalid();
  if (credit) {
    const name = text(b.customer,100), desc = text(b.description,240), day = dateString(b.date);
    const key = await customerId(name);
    const [,entry] = await db.batch([
      db.prepare(`INSERT INTO credits(owner,id,customer_id,customer,description,date,amount_paise)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,id) DO NOTHING`).bind(owner,id,key,name,desc,day,amount),
      db.prepare(`SELECT ${creditCols} FROM credit_balances WHERE owner=? AND id=?`).bind(owner,id)
    ]);
    const row = entry.results[0];
    if (row.customer_id !== key || row.description !== desc || row.date !== day || row.amount_paise !== amount) throw changed();
    return row;
  }
  const ref = text(b.reference,120);
  const [,entry] = await db.batch([
    db.prepare('INSERT INTO payments(owner,id,reference,date,amount_paise) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING')
      .bind(owner,id,ref,isoDay(),amount),
    db.prepare(paymentQuery+' AND p.id=?').bind(owner,id)
  ]);
  const row = entry.results[0];
  if (!row || row.reference !== ref || row.amount_paise !== amount) throw new Problem(409,'This payment reference or request was already used.');
  return row;
}

async function preview(env,owner,payment,b) {
  fields(b,['text','customer']);
  if (payment.status !== 'pending') throw changed();
  const manual = b.customer !== undefined;
  const note = manual && !b.text ? 'Customer selected manually' : text(b.text,2000);
  const hint = manual ? {name:text(b.customer,100), date:null} : await interpret(env,owner,note,'repayment');
  const review = {state:'review',preview_id:null,candidates:[],message:'No eligible credit matched. Check the customer or choose one manually.'};
  if (!hint) return review;
  const rows = await env.DB.prepare(`SELECT id AS credit_id,customer,description,date,balance_paise AS before_paise,
    balance_paise-? AS after_paise FROM credit_balances WHERE owner=? AND customer_id=?
    AND (? IS NULL OR date=?) AND balance_paise>=? ORDER BY date,id`)
    .bind(payment.amount_paise,owner,await customerId(hint.name),hint.date,hint.date,payment.amount_paise).all();
  if (!rows.results.length) return review;
  const token = crypto.randomUUID(), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM previews WHERE expires<=?').bind(now),
    env.DB.prepare('INSERT INTO previews(owner,payment_id,id,expires,note,candidates) VALUES(?,?,?,?,?,?)')
      .bind(owner,payment.id,token,now+300000,note,JSON.stringify(rows.results.map(c=>({id:c.credit_id,before:c.before_paise}))))
  ]);
  return {state:rows.results.length===1?'match':'choose',preview_id:token,candidates:rows.results};
}

async function confirm(db,owner,payment,b) {
  fields(b,['credit_id','preview_id']);
  const credit = text(b.credit_id,64), token = text(b.preview_id,64);
  // The write rechecks the displayed balance and expiry in the same D1 transaction.
  const [,after] = await db.batch([
    db.prepare(`UPDATE payments SET credit_id=?,note=(
      SELECT note FROM previews WHERE owner=? AND payment_id=? AND id=?)
      WHERE owner=? AND id=? AND credit_id IS NULL AND EXISTS (
        SELECT 1 FROM previews v,json_each(v.candidates) j JOIN credit_balances c
        ON c.owner=v.owner AND c.id=json_extract(j.value,'$.id')
        WHERE v.owner=payments.owner AND v.payment_id=payments.id AND v.id=?
        AND v.expires>? AND c.id=? AND c.balance_paise=json_extract(j.value,'$.before')
        AND c.balance_paise>=payments.amount_paise)`)
      .bind(credit,owner,payment.id,token,owner,payment.id,token,Date.now(),credit),
    db.prepare(`SELECT p.credit_id,c.customer_id FROM payments p JOIN credits c
      ON c.owner=p.owner AND c.id=p.credit_id WHERE p.owner=? AND p.id=?`).bind(owner,payment.id)
  ]);
  const row = after.results[0];
  if (!row || row.credit_id !== credit) throw changed();
  return {status:'allocated',...row};
}

async function balance(db,owner,id) {
  const entries = await db.prepare(`SELECT customer,description AS label,id AS ref,date,amount_paise AS delta_paise,
    0 AS kind FROM credits WHERE owner=? AND customer_id=? UNION ALL
    SELECT c.customer,'Recorded repayment',p.reference,p.date,-p.amount_paise,1 FROM payments p
    JOIN credits c ON p.owner=c.owner AND p.credit_id=c.id WHERE p.owner=? AND c.customer_id=?
    ORDER BY date,kind,ref`).bind(owner,id,owner,id).all();
  if (!entries.results.length) throw missing();
  return {customer:entries.results[0].customer,balance_paise:entries.results.reduce((n,r)=>n+r.delta_paise,0),
    entries:entries.results.map(({date,label,ref,delta_paise})=>({date,label,ref,delta_paise}))};
}

async function transcribe(request, env, owner) {
  const mime = (request.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  if (!['audio/webm','audio/mp4','audio/wav'].includes(mime)) throw new Problem(415,'Use WebM, MP4 or WAV audio.');
  const blob = await bytes(request,5*1024*1024), form = new FormData();
  form.set('file',blob.slice(0,blob.size,mime),'recording.'+mime.split('/')[1]);
  form.set('model','saaras:v4'); form.set('mode','codemix');
  const result = await provider(env,owner,'speech-to-text',form);
  if (!result?.transcript?.trim()) throw new Problem(400,'No speech detected. Retry or type your note.');
  return json({text:result.transcript.trim(),language:result.language_code||'unknown'});
}

async function route(request,env) {
  const url = new URL(request.url), path = url.pathname, get = request.method === 'GET';
  if (get && (path === '/' || path === '/shop')) return new Response(path === '/' ? demoPage : page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if (get && path === '/api/demo/mode') return json({live:!!env.SARVAM_API_KEY && !!env.DB});
  if (request.method === 'POST' && ['/api/demo/transcribe','/api/demo/match'].includes(path)) {
    if (request.headers.get('Origin') !== url.origin) throw new Problem(403,'Open the demo on its own site.');
    if (!env.SARVAM_API_KEY || !env.DB) throw new Problem(503,'Live voice and AI are temporarily unavailable.');
    const quota = 'public-sample-demo';
    if (path.endsWith('/transcribe')) return transcribe(request,env,quota);
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') throw new Problem(415,'Send JSON.');
    let b;
    try { b=JSON.parse(await (await bytes(request,4096)).text()); } catch (error) {
      if (error instanceof Problem) throw error;
      throw invalid();
    }
    fields(b,['text']);
    const hint = await interpret(env,quota,text(b.text,500),'repayment','2026-12-27');
    const name = hint?.name.toLowerCase();
    return json({matched:['ramesh','रमेश'].includes(name) && (!hint.date || hint.date==='2026-12-26')});
  }
  if (!path.startsWith('/api/')) throw missing();
  const owner = request.headers.get('oai-authenticated-user-id');
  if (!owner) throw new Problem(401,'Sign in to open your shop ledger.');
  const db = env.DB;
  if (!db) throw new Problem(503,'Ledger storage is unavailable.');
  if (path === '/api/shop' && get) {
    const [c,p] = await db.batch([
      db.prepare(`SELECT ${creditCols} FROM credit_balances WHERE owner=? ORDER BY date DESC,id`).bind(owner),
      db.prepare(paymentQuery+' ORDER BY p.date DESC,p.id').bind(owner)
    ]);
    return json({credits:c.results,payments:p.results,live:!!env.SARVAM_API_KEY});
  }
  const chunks = path.split('/');
  if (get && chunks.length===5 && chunks[2]==='customers' && chunks[4]==='balance') return json(await balance(db,owner,chunks[3]));
  if (get && chunks.length===4 && chunks[2]==='payments') {
    const row = await db.prepare(paymentQuery+' AND p.id=?').bind(owner,chunks[3]).first();
    if (!row) throw missing();
    return json(row);
  }
  if (request.method !== 'POST') throw missing();
  if (request.headers.get('Origin') !== url.origin) throw new Problem(403,'Open the ledger on its own site to make changes.');
  const mime = (request.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  if (path==='/api/transcripts') {
    return transcribe(request,env,owner);
  }
  if (mime!=='application/json') throw new Problem(415,'Send a JSON request.');
  const body = await bytes(request,8192);
  let b;
  try { b=JSON.parse(await body.text()); } catch { throw invalid(); }
  if (path==='/api/credits' || path==='/api/payments') return json(await createRecord(db,owner,chunks[2],b));
  if (path==='/api/questions') {
    fields(b,['text']);
    const hint = await interpret(env,owner,text(b.text,2000),'balance');
    if (hint) {
      const id = await customerId(hint.name);
      if (await db.prepare('SELECT 1 FROM credits WHERE owner=? AND customer_id=? LIMIT 1').bind(owner,id).first()) {
        return json({state:'found',customer_id:id});
      }
    }
    return json({state:'review',message:'Please specify the customer whose balance you want.'});
  }
  if (chunks.length===5 && chunks[2]==='payments' && ['preview','confirm'].includes(chunks[4])) {
    const payment = await db.prepare(paymentQuery+' AND p.id=?').bind(owner,chunks[3]).first();
    if (!payment) throw missing();
    return json(chunks[4]==='preview'?await preview(env,owner,payment,b):await confirm(db,owner,payment,b));
  }
  throw missing();
}

export default {async fetch(request,env) {
  try { return await route(request,env); }
  catch (err) {
    const known = err instanceof Problem;
    if (!known) console.error('Ledger request failed',err.name);
    return Response.json({error:known?'request_failed':'server_error',message:known?err.message:'Ledger unavailable. Please retry.'},
      {status:known?err.status:500,headers:{'Cache-Control':'private, no-store'}});
  }
}};
