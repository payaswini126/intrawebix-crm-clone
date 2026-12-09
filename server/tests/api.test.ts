import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { detectIntent, estimateValue, quoteTotals } from '../src/domain.js';

const WS = { 'x-workspace': 'test-ws-natter' };

describe('domain', () => {
  it('detects intents and estimates lead value', () => {
    expect(detectIntent('How much for 12 seats?')).toBe('pricing');
    expect(detectIntent('Can we book a demo call?')).toBe('demo');
    expect(detectIntent('My order is late')).toBe('support');
    expect(estimateValue('Pricing for 10 seats please')).toBe(1200 + 450);
  });
  it('computes quote totals with VAT', () => {
    expect(quoteTotals([{ name: 'a', qty: 2, price: 100 }, { name: 'b', qty: 1, price: 50 }], 19)).toEqual({ subtotal: 250, vat: 47.5, total: 297.5 });
  });
});

describe('api', () => {
  it('health', async () => {
    const r = await request(app).get('/api/health');
    expect(r.body.ok).toBe(true);
  });

  it('seeds an inbox across channels and filters by channel', async () => {
    const r = await request(app).get('/api/inbox?status=all').set(WS);
    expect(r.body.conversations.length).toBe(7);
    const wa = await request(app).get('/api/inbox?status=all&channel=whatsapp').set(WS);
    expect(wa.body.conversations.every((c: { channel: string }) => c.channel === 'whatsapp')).toBe(true);
  });

  it('a new inbound chat creates a lead, then quote → sign → won + invoice', async () => {
    const sim = await request(app).post('/api/simulate').set(WS).send({ channel: 'telegram', name: 'Test Buyer', body: 'Pricing for 10 seats please' });
    expect(sim.status).toBe(201);
    expect(sim.body.createdLead).toBe(true);
    const conv = sim.body.conversation;
    expect(conv.deal.stage).toBe('new');
    expect(conv.deal.value).toBe(1650);

    const sug = await request(app).get(`/api/conversations/${conv.id}/suggest`).set(WS);
    expect(sug.body.suggestion).toMatch(/pricing/i);

    const reply = await request(app).post(`/api/conversations/${conv.id}/messages`).set(WS).send({ body: 'Sending a quote now!' });
    expect(reply.body.messages.at(-1).kind).toBe('out');

    const q = await request(app).post(`/api/deals/${conv.deal.id}/quotes`).set(WS).send({ items: [{ name: 'Seat', qty: 10, price: 100 }], vatRate: 19 });
    expect(q.status).toBe(201);
    expect(q.body.total).toBe(1190);
    const sent = await request(app).post(`/api/quotes/${q.body.id}/send`).set(WS);
    expect(sent.body.status).toBe('sent');

    const pub = await request(app).get(`/api/public/quotes/${q.body.token}`);
    expect(pub.body.number).toBe(q.body.number);
    const badSign = await request(app).post(`/api/public/quotes/${q.body.token}/sign`).send({ name: 'Test Buyer', signature: 'nope', agree: true });
    expect(badSign.status).toBe(400);
    const signed = await request(app).post(`/api/public/quotes/${q.body.token}/sign`).send({ name: 'Test Buyer', signature: 'data:image/png;base64,AAAA', agree: true });
    expect(signed.body.status).toBe('signed');
    expect(signed.body.invoice_no).toMatch(/^INV-2026-/);
    const again = await request(app).post(`/api/public/quotes/${q.body.token}/sign`).send({ name: 'Test Buyer', signature: 'data:image/png;base64,AAAA', agree: true });
    expect(again.status).toBe(409);

    const deal = await request(app).get(`/api/deals/${conv.deal.id}`).set(WS);
    expect(deal.body.stage).toBe('won');
  });

  it('moves deals across the pipeline and validates stages', async () => {
    const p = await request(app).get('/api/pipeline').set(WS);
    const deal = p.body.stages.find((s: { stage: string }) => s.stage === 'new').deals[0];
    const moved = await request(app).patch(`/api/deals/${deal.id}`).set(WS).send({ stage: 'qualified' });
    expect(moved.body.stage).toBe('qualified');
    const bad = await request(app).patch(`/api/deals/${deal.id}`).set(WS).send({ stage: 'nope' });
    expect(bad.status).toBe(400);
  });

  it('stats', async () => {
    const s = await request(app).get('/api/stats').set(WS);
    expect(s.body.byChannel.length).toBe(7);
    expect(s.body.winRate).toBeGreaterThan(0);
  });
});
