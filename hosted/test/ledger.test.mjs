import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
const migration = readFileSync(new URL('../drizzle/0000_shop_ledger.sql', import.meta.url), 'utf8');

// The Worker issues the same SQL as on D1. A batch commits or rolls back as a unit.
function openLedger(t, secret) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON');
  sqlite.exec(migration);
  t.after(() => sqlite.close());
  function prepare(sql, params = []) {
    const query = sqlite.prepare(sql);
    return {
      bind: (...args) => prepare(sql, args),
      all: () => ({ success: true, results: query.all(...params) }),
      first(column) {
        const row = query.get(...params);
        return column ? row?.[column] ?? null : row ?? null;
      },
      run() {
        if (query.columns().length) return this.all();
        const { changes } = query.run(...params);
        return { success: true, meta: { changes } };
      },
    };
  }
  const env = { DB: {
    prepare,
    batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(statement => statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  } };
  if (secret) env.SARVAM_API_KEY = secret;
  return async (owner, path, payload) => {
    const headers = new Headers({ Origin: 'https://ledger.example' });
    if (owner) headers.set('oai-authenticated-user-id', owner);
    if (payload) headers.set('Content-Type', 'application/json');
    const request = new Request('https://ledger.example' + path, {
      headers, method: payload ? 'POST' : 'GET', body: JSON.stringify(payload),
    });
    const response = await worker.fetch(request, env, {});
    const body = await response.json();
    return { status: response.status, body };
  };
}

test('anonymous visitors cannot open a private ledger', async t => {
  const api = openLedger(t);
  const result = await api(null, '/api/shop');
  assert.equal(result.status, 401);
});

test('the sign-in-free sample uses a shared daily quota and no private shop rows', async t => {
  const api = openLedger(t, 'test-secret');
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    choices:[{message:{content:JSON.stringify({intent:'repayment',customer:'Ramesh',date:'2026-12-26'})}}],
  }));
  assert.deepEqual((await api(null, '/api/demo/mode')).body, {live:true});
  for (let i=0; i<60; i++) {
    const result = await api(null, '/api/demo/match', {text:'Ramesh paid old credit'});
    assert.deepEqual(result, {status:200,body:{matched:true}});
  }
  assert.equal((await api(null, '/api/demo/match', {text:'Ramesh paid old credit'})).status, 429);
  assert.equal(fetchMock.mock.callCount(), 60);
  assert.equal((await api(null, '/api/shop')).status, 401);
});

const credit = { request_id: 'credit-01', customer: 'Ramesh', description: 'Groceries',
  date: '2026-12-28', amount_paise: 50000 };
const payment = { request_id: 'payment-01', reference: 'bank-4521', amount_paise: 20000 };
const firstPayment = '/api/payments/' + payment.request_id;

async function ok(result) {
  const { status, body } = await result;
  assert.equal(status, 200, JSON.stringify(body));
  return body;
}

test('two signed-in owners have independent ledgers and references', async t => {
  const api = openLedger(t);
  const saved = await ok(api('anna', '/api/credits', credit));
  await ok(api('anna', '/api/payments', payment));
  const path = '/api/customers/' + saved.customer_id + '/balance';
  assert.equal((await api('dev', firstPayment)).status, 404);
  assert.equal((await api('dev', path)).status, 404);
  assert.equal((await api('dev', firstPayment + '/preview', { customer: credit.customer })).status, 404);
  const empty = await ok(api('dev', '/api/shop'));
  assert.deepEqual(empty.credits, []);
  assert.deepEqual(empty.payments, []);
  await ok(api('dev', '/api/credits', { ...credit, amount_paise: 7500 }));
  await ok(api('dev', '/api/payments', payment));
  assert.equal((await ok(api('dev', path))).balance_paise, 7500);
  assert.equal((await ok(api('anna', path))).balance_paise, 50000);
});

test('retried creates and concurrent confirmations retain exactly one repayment', async t => {
  const api = openLedger(t);
  const anna = (path, data) => ok(api('anna', path, data));
  const saved = await anna('/api/credits', credit);
  await Promise.all([anna('/api/credits', credit), anna('/api/credits', credit)]);
  await Promise.all([anna('/api/payments', payment), anna('/api/payments', payment)]);
  assert.equal((await api('anna', '/api/credits', { ...credit, amount_paise: 100 })).status, 409);
  assert.equal((await api('anna', '/api/payments', { ...payment, request_id: 'payment-02' })).status, 409);
  const proposed = await anna(firstPayment + '/preview', { customer: credit.customer });
  assert.equal(proposed.state, 'match');
  assert.equal(proposed.candidates[0].after_paise, 30000);
  const path = '/api/customers/' + saved.customer_id + '/balance';
  assert.equal((await anna(path)).balance_paise, 50000);
  const selection = { preview_id: proposed.preview_id, credit_id: saved.id };
  const confirms = await Promise.all([anna(firstPayment + '/confirm', selection),
    anna(firstPayment + '/confirm', selection)]);
  assert.deepEqual(confirms[0], confirms[1]);
  assert.equal((await anna(firstPayment)).status, 'allocated');
  const balance = await anna(path);
  assert.equal(balance.balance_paise, 30000);
  assert.deepEqual(balance.entries.map(row => [row.ref, row.delta_paise]).sort(),
    [[saved.id, 50000], [payment.reference, -20000]].sort());
  const shop = await anna('/api/shop');
  assert.equal(shop.credits.length, 1);
  assert.equal(shop.payments.length, 1);
});

test('a new payment cannot apply a stale preview or overpay an open credit', async t => {
  const api = openLedger(t);
  const anna = (path, data) => ok(api('anna', path, data));
  await anna('/api/credits', credit);
  await anna('/api/payments', payment);
  const second = { request_id: 'payment-02', reference: 'bank-4522', amount_paise: 35000 };
  const secondPath = '/api/payments/' + second.request_id;
  await anna('/api/payments', second);
  const hint = { customer: credit.customer };
  const [first, stale] = await Promise.all([anna(firstPayment + '/preview', hint), anna(secondPath + '/preview', hint)]);
  await anna(firstPayment + '/confirm', { credit_id: credit.request_id, preview_id: first.preview_id });
  assert.equal((await api('anna', secondPath + '/confirm', {
    credit_id: credit.request_id, preview_id: stale.preview_id,
  })).status, 409);
  assert.equal((await anna(secondPath + '/preview', hint)).state, 'review');
  assert.equal((await anna(secondPath)).status, 'pending');
});
