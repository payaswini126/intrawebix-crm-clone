import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { CHANNELS, STAGES, TEAM, suggestReply } from './domain.js';
import {
  addMessage, createQuote, ensureSeeded, getConversation, getDeal, listInbox, listQuotes, markRead, pipeline,
  publicQuote, resetWorkspace, sendQuote, signQuote, simulateInbound, stats, updateConversation, updateDeal,
} from './store.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '400kb' }));

/** Every visitor gets an isolated demo workspace (random id kept in their browser). */
function ws(req: Request): string {
  const h = String(req.header('x-workspace') ?? '');
  const w = /^[a-z0-9-]{6,48}$/i.test(h) ? h.toLowerCase() : 'public';
  ensureSeeded(w);
  return w;
}
const wrap = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => {
  try { fn(req, res); } catch (e) { next(e); }
};
const bad = (res: Response, err: z.ZodError) => res.status(400).json({ error: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ') });
const nf = (res: Response, what: string) => res.status(404).json({ error: `${what} not found` });

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'natter-api', storage: 'sqlite', channels: CHANNELS.length, time: new Date().toISOString() });
});

app.get('/api/inbox', wrap((req, res) => {
  const q = req.query as Record<string, string | undefined>;
  res.json(listInbox(ws(req), { channel: q.channel, status: q.status, q: q.q, assignee: q.assignee }));
}));

app.get('/api/conversations/:id', wrap((req, res) => {
  const w = ws(req);
  markRead(w, String(req.params.id));
  const c = getConversation(w, String(req.params.id));
  return c ? res.json(c) : nf(res, 'Conversation');
}));

app.post('/api/conversations/:id/messages', wrap((req, res) => {
  const body = z.object({ body: z.string().trim().min(1).max(2000), kind: z.enum(['out', 'note']).default('out') }).safeParse(req.body);
  if (!body.success) return bad(res, body.error);
  const c = addMessage(ws(req), String(req.params.id), body.data.kind, body.data.body);
  return c ? res.status(201).json(c) : nf(res, 'Conversation');
}));

app.patch('/api/conversations/:id', wrap((req, res) => {
  const body = z.object({ status: z.enum(['open', 'closed']).optional(), assignee: z.enum(TEAM).optional() }).safeParse(req.body);
  if (!body.success) return bad(res, body.error);
  const c = updateConversation(ws(req), String(req.params.id), body.data);
  return c ? res.json(c) : nf(res, 'Conversation');
}));

app.get('/api/conversations/:id/suggest', wrap((req, res) => {
  const c = getConversation(ws(req), String(req.params.id)) as { name: string; messages: { kind: string; body: string }[] } | null;
  if (!c) return nf(res, 'Conversation');
  const lastIn = [...c.messages].reverse().find((m) => m.kind === 'in');
  res.json({ suggestion: suggestReply(c.name, lastIn?.body ?? '') });
}));

app.post('/api/simulate', wrap((req, res) => {
  const body = z.object({ channel: z.enum(CHANNELS).optional(), body: z.string().trim().min(2).max(500).optional(), name: z.string().trim().min(2).max(60).optional() }).safeParse(req.body ?? {});
  if (!body.success) return bad(res, body.error);
  res.status(201).json(simulateInbound(ws(req), body.data));
}));

app.get('/api/pipeline', wrap((req, res) => res.json({ stages: pipeline(ws(req)) })));

app.get('/api/deals/:id', wrap((req, res) => {
  const d = getDeal(ws(req), String(req.params.id));
  return d ? res.json(d) : nf(res, 'Deal');
}));

app.patch('/api/deals/:id', wrap((req, res) => {
  const body = z.object({ stage: z.enum(STAGES).optional(), value: z.number().int().min(0).max(10_000_000).optional(), title: z.string().trim().min(2).max(120).optional() }).safeParse(req.body);
  if (!body.success) return bad(res, body.error);
  const d = updateDeal(ws(req), String(req.params.id), body.data);
  return d ? res.json(d) : nf(res, 'Deal');
}));

const item = z.object({ name: z.string().trim().min(1).max(120), qty: z.number().int().min(1).max(100000), price: z.number().min(0).max(1_000_000) });
app.post('/api/deals/:id/quotes', wrap((req, res) => {
  const body = z.object({ items: z.array(item).min(1).max(30), vatRate: z.number().min(0).max(30).default(19) }).safeParse(req.body);
  if (!body.success) return bad(res, body.error);
  const q = createQuote(ws(req), String(req.params.id), body.data.items, body.data.vatRate);
  return q ? res.status(201).json(q) : nf(res, 'Deal');
}));

app.get('/api/quotes', wrap((req, res) => res.json({ quotes: listQuotes(ws(req)) })));

app.post('/api/quotes/:id/send', wrap((req, res) => {
  const q = sendQuote(ws(req), String(req.params.id));
  return q ? res.json(q) : nf(res, 'Quote');
}));

/* Public signing link: no workspace header, the unguessable token is the key. */
app.get('/api/public/quotes/:token', wrap((req, res) => {
  const q = publicQuote(String(req.params.token));
  return q ? res.json(q) : nf(res, 'Quote');
}));

app.post('/api/public/quotes/:token/sign', wrap((req, res) => {
  const body = z.object({
    name: z.string().trim().min(2).max(80),
    signature: z.string().max(300_000).regex(/^data:image\/png;base64,/, 'signature must be a PNG data URL'),
    agree: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms' }) }),
  }).safeParse(req.body);
  if (!body.success) return bad(res, body.error);
  const r = signQuote(String(req.params.token), body.data.name, body.data.signature);
  if ('error' in r) return r.error === 'not_found' ? nf(res, 'Quote') : res.status(409).json({ error: 'This quote is already signed' });
  res.json(r.quote);
}));

app.get('/api/stats', wrap((req, res) => res.json(stats(ws(req)))));

app.post('/api/reset', wrap((req, res) => { resetWorkspace(ws(req)); res.json({ ok: true }); }));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

export default app;
