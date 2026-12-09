import { randomBytes, randomUUID } from 'node:crypto';
import { getDb } from './db.js';
import {
  CHANNELS, COLORS, INBOUND_SAMPLES, PEOPLE, STAGES, detectIntent, estimateValue, handleFor, quoteTotals,
  type Channel, type Stage,
} from './domain.js';

type Row = Record<string, unknown>;
const db = () => getDb();
const now = () => new Date().toISOString();
const ago = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
const id = (p: string) => `${p}_${randomUUID().slice(0, 8)}`;

export interface QuoteItem { name: string; qty: number; price: number }

function log(ws: string, icon: string, text: string) {
  db().prepare('INSERT INTO activity (ws, at, icon, text) VALUES (?, ?, ?, ?)').run(ws, now(), icon, text);
}

function nextSeq(ws: string): number {
  db().prepare('UPDATE workspaces SET seq = seq + 1 WHERE id = ?').run(ws);
  return Number((db().prepare('SELECT seq FROM workspaces WHERE id = ?').get(ws) as Row).seq);
}

/* ---------------- seeding ---------------- */
const SEED: { who: number; channel: Channel; stage: Stage; value: number; title: string; status: 'open' | 'closed'; assignee: string; unread: number; thread: [string, string, number][] }[] = [
  { who: 0, channel: 'whatsapp', stage: 'proposal', value: 2640, title: 'Studio plan · 12 seats', status: 'open', assignee: 'You', unread: 1, thread: [
    ['in', 'Hi! We are a 12-person design studio. What would the yearly plan cost?', 190],
    ['out', 'Hi Lena! For 12 seats on the yearly Team plan it is $220/seat. I can send a quote you sign online.', 170],
    ['note', 'Asked for a nonprofit discount last year too. Offer 10% max.', 160],
    ['in', 'Perfect, please send it. Can it include onboarding?', 25]] },
  { who: 1, channel: 'telegram', stage: 'new', value: 1800, title: 'Fleet team demo', status: 'open', assignee: 'Arjun', unread: 2, thread: [
    ['in', 'Hello, can I book a demo for my dispatch team this week?', 48],
    ['in', 'We have 20 people on the phones.', 46]] },
  { who: 2, channel: 'email', stage: 'negotiation', value: 5400, title: 'Clinic rollout · 25 licences', status: 'open', assignee: 'Meera', unread: 0, thread: [
    ['in', 'Looking for pricing on 25 licences for our clinic, plus the helpdesk add-on.', 2880],
    ['out', 'Thanks Aisha, quote attached. The helpdesk add-on is included on the Business plan.', 2700],
    ['in', 'Board approved, but can you do quarterly billing?', 300]] },
  { who: 3, channel: 'messenger', stage: 'qualified', value: 960, title: 'Starter kit · 40 units', status: 'open', assignee: 'You', unread: 0, thread: [
    ['in', 'We want to order 40 units of the starter kit, can you send a quote?', 600],
    ['out', 'Sure Mihai! Do you need delivery to Bucharest or pickup?', 580]] },
  { who: 4, channel: 'instagram', stage: 'won', value: 1250, title: 'Rossi Studio · yearly', status: 'closed', assignee: 'Arjun', unread: 0, thread: [
    ['in', 'Saw your reel! Do you have a yearly plan for 5 people?', 7200],
    ['out', 'We do. Quote sent, you can sign it from your phone.', 7100],
    ['in', 'Signed ✍️ thanks!', 7000]] },
  { who: 5, channel: 'webchat', stage: 'new', value: 500, title: 'Website visitor · Northbeam', status: 'open', assignee: 'Meera', unread: 1, thread: [
    ['in', 'Hi, is the free plan still available for 3 users?', 12]] },
  { who: 6, channel: 'viber', stage: 'lost', value: 700, title: 'Kaveri Foods · pilot', status: 'closed', assignee: 'You', unread: 0, thread: [
    ['in', 'We will go with our current tool for now, thank you.', 9000]] },
];

export function ensureSeeded(ws: string): boolean {
  if (db().prepare('SELECT 1 FROM workspaces WHERE id = ?').get(ws)) return false;
  db().prepare('INSERT INTO workspaces (id, seeded_at, seq) VALUES (?, ?, 1040)').run(ws, now());
  for (const s of SEED) {
    const [name, company] = PEOPLE[s.who];
    const contactId = id('ct');
    db().prepare('INSERT INTO contacts VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(contactId, ws, name, handleFor(s.channel, name), s.channel, company, COLORS[s.who % COLORS.length], ago(10000));
    const convId = id('cv');
    const last = s.thread[s.thread.length - 1][2];
    const firstOut = s.thread.find((t) => t[0] === 'out');
    const frs = firstOut ? (s.thread[0][2] - firstOut[2]) * 60 : null;
    db().prepare('INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(convId, ws, contactId, s.channel, s.status, s.assignee, s.unread, ago(last), frs);
    for (const [kind, body, mins] of s.thread) {
      db().prepare('INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?)').run(id('m'), convId, kind, body, kind === 'in' ? name : s.assignee, ago(mins));
    }
    const dealId = id('dl');
    db().prepare('INSERT INTO deals VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(dealId, ws, contactId, convId, s.title, s.value, s.stage, s.assignee, ago(s.thread[0][2]), ago(last));
    if (s.stage === 'won') {
      const q = createQuoteRow(ws, dealId, [{ name: 'Team plan (yearly seat)', qty: 5, price: 250 }], 19);
      db().prepare("UPDATE quotes SET status='signed', signed_name=?, signed_at=?, invoice_no=? WHERE id=?").run(name, ago(7000), 'INV-2026-0412', q);
    }
    if (s.stage === 'negotiation') {
      const q = createQuoteRow(ws, dealId, [{ name: 'Business plan (yearly seat)', qty: 25, price: 180 }, { name: 'Onboarding workshop', qty: 1, price: 900 }], 19);
      db().prepare("UPDATE quotes SET status='sent' WHERE id=?").run(q);
    }
  }
  log(ws, '🌱', 'Demo workspace created with 7 conversations across 7 channels');
  return true;
}

export function resetWorkspace(ws: string) {
  const d = db();
  const convs = d.prepare('SELECT id FROM conversations WHERE ws = ?').all(ws) as Row[];
  for (const c of convs) d.prepare('DELETE FROM messages WHERE conv_id = ?').run(String(c.id));
  for (const t of ['conversations', 'contacts', 'deals', 'quotes', 'activity']) d.prepare(`DELETE FROM ${t} WHERE ws = ?`).run(ws);
  d.prepare('DELETE FROM workspaces WHERE id = ?').run(ws);
  ensureSeeded(ws);
}

/* ---------------- inbox ---------------- */
export function listInbox(ws: string, f: { channel?: string; status?: string; q?: string; assignee?: string }) {
  const rows = db().prepare(`
    SELECT c.*, ct.name, ct.company, ct.handle, ct.color,
      (SELECT body FROM messages m WHERE m.conv_id = c.id AND m.kind != 'note' ORDER BY at DESC LIMIT 1) AS preview,
      (SELECT stage FROM deals d WHERE d.conv_id = c.id) AS stage
    FROM conversations c JOIN contacts ct ON ct.id = c.contact_id
    WHERE c.ws = ? ORDER BY c.last_at DESC`).all(ws) as Row[];
  const counts: Record<string, number> = { all: 0 };
  for (const ch of CHANNELS) counts[ch] = 0;
  const status = f.status === 'closed' ? 'closed' : f.status === 'all' ? 'all' : 'open';
  const q = (f.q ?? '').trim().toLowerCase();
  const out = rows.filter((r) => {
    if (status !== 'all' && r.status !== status) return false;
    if (f.assignee && f.assignee !== 'all' && r.assignee !== f.assignee) return false;
    if (q && !`${r.name} ${r.company} ${r.preview}`.toLowerCase().includes(q)) return false;
    counts.all++; counts[String(r.channel)]++;
    return !f.channel || f.channel === 'all' || r.channel === f.channel;
  });
  return { conversations: out, counts };
}

export function getConversation(ws: string, convId: string) {
  const c = db().prepare(`SELECT c.*, ct.name, ct.company, ct.handle, ct.color, ct.created_at AS contact_since
    FROM conversations c JOIN contacts ct ON ct.id = c.contact_id WHERE c.ws = ? AND c.id = ?`).get(ws, convId) as Row | undefined;
  if (!c) return null;
  const messages = db().prepare('SELECT * FROM messages WHERE conv_id = ? ORDER BY at ASC').all(convId);
  const deal = db().prepare('SELECT * FROM deals WHERE conv_id = ?').get(convId) ?? null;
  return { ...c, messages, deal };
}

export function markRead(ws: string, convId: string) {
  db().prepare('UPDATE conversations SET unread = 0 WHERE ws = ? AND id = ?').run(ws, convId);
}

export function addMessage(ws: string, convId: string, kind: 'out' | 'note', body: string, author = 'You') {
  const c = db().prepare('SELECT * FROM conversations WHERE ws = ? AND id = ?').get(ws, convId) as Row | undefined;
  if (!c) return null;
  const at = now();
  db().prepare('INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?)').run(id('m'), convId, kind, body, author, at);
  if (kind === 'out') {
    const first = db().prepare("SELECT at FROM messages WHERE conv_id = ? AND kind = 'in' ORDER BY at ASC LIMIT 1").get(convId) as Row | undefined;
    if (c.first_reply_secs == null && first) {
      const secs = Math.max(1, Math.round((Date.now() - Date.parse(String(first.at))) / 1000));
      db().prepare('UPDATE conversations SET first_reply_secs = ? WHERE id = ?').run(secs, convId);
    }
    db().prepare("UPDATE conversations SET last_at = ?, unread = 0, status = 'open' WHERE id = ?").run(at, convId);
  }
  return getConversation(ws, convId);
}

export function updateConversation(ws: string, convId: string, patch: { status?: string; assignee?: string }) {
  const c = db().prepare('SELECT * FROM conversations WHERE ws = ? AND id = ?').get(ws, convId) as Row | undefined;
  if (!c) return null;
  if (patch.status) db().prepare('UPDATE conversations SET status = ? WHERE id = ?').run(patch.status, convId);
  if (patch.assignee) {
    db().prepare('UPDATE conversations SET assignee = ? WHERE id = ?').run(patch.assignee, convId);
    db().prepare('UPDATE deals SET owner = ? WHERE conv_id = ?').run(patch.assignee, convId);
    log(ws, '🙋', `Conversation assigned to ${patch.assignee}`);
  }
  return getConversation(ws, convId);
}

/**
 * Simulates a customer writing in on a channel. New people get a contact, a conversation
 * and an auto-created lead in the "New" stage (the core Intrawebix-style flow: chats become leads).
 */
export function simulateInbound(ws: string, opts: { channel?: Channel; body?: string; name?: string } = {}) {
  const d = db();
  const channel = opts.channel ?? CHANNELS[Math.floor(Math.random() * CHANNELS.length)];
  const body = opts.body ?? INBOUND_SAMPLES[Math.floor(Math.random() * INBOUND_SAMPLES.length)];
  const existing = d.prepare('SELECT name FROM contacts WHERE ws = ?').all(ws).map((r) => String((r as Row).name));
  const pool = PEOPLE.filter(([n]) => !existing.includes(n));
  const [name, company] = opts.name ? [opts.name, 'Independent'] : pool.length ? pool[Math.floor(Math.random() * pool.length)] : [`Visitor ${Math.floor(Math.random() * 900 + 100)}`, 'Unknown'];
  let contact = d.prepare('SELECT * FROM contacts WHERE ws = ? AND name = ?').get(ws, name) as Row | undefined;
  let createdLead = false;
  if (!contact) {
    const cid = id('ct');
    d.prepare('INSERT INTO contacts VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(cid, ws, name, handleFor(channel, name), channel, company, COLORS[existing.length % COLORS.length], now());
    contact = d.prepare('SELECT * FROM contacts WHERE id = ?').get(cid) as Row;
  }
  let conv = d.prepare('SELECT * FROM conversations WHERE ws = ? AND contact_id = ? AND channel = ?').get(ws, String(contact.id), channel) as Row | undefined;
  const at = now();
  if (!conv) {
    const convId = id('cv');
    const loads = d.prepare("SELECT assignee, COUNT(*) n FROM conversations WHERE ws = ? AND status = 'open' GROUP BY assignee").all(ws) as Row[];
    const team = ['You', 'Arjun', 'Meera'];
    const assignee = team.sort((a, b) => (Number(loads.find((l) => l.assignee === a)?.n ?? 0)) - Number(loads.find((l) => l.assignee === b)?.n ?? 0))[0];
    d.prepare('INSERT INTO conversations VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(convId, ws, String(contact.id), channel, 'open', assignee, 0, at, null);
    conv = d.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as Row;
    if (detectIntent(body) !== 'support') {
      d.prepare('INSERT INTO deals VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id('dl'), ws, String(contact.id), convId, `${company === 'Independent' ? name : company} · ${channelLabel(channel)} lead`, estimateValue(body), 'new', assignee, at, at);
      createdLead = true;
    }
    log(ws, '💬', `New ${channelLabel(channel)} chat from ${name}${createdLead ? ' → lead created' : ''} (round-robin to ${assignee})`);
  }
  d.prepare('INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?)').run(id('m'), String(conv.id), 'in', body, name, at);
  d.prepare("UPDATE conversations SET last_at = ?, unread = unread + 1, status = 'open' WHERE id = ?").run(at, String(conv.id));
  return { conversation: getConversation(ws, String(conv.id)), createdLead };
}

export function channelLabel(c: string) {
  return ({ whatsapp: 'WhatsApp', telegram: 'Telegram', instagram: 'Instagram', messenger: 'Messenger', viber: 'Viber', email: 'Email', webchat: 'Website chat' } as Record<string, string>)[c] ?? c;
}

/* ---------------- pipeline ---------------- */
export function pipeline(ws: string) {
  const deals = db().prepare(`SELECT d.*, ct.name, ct.company, ct.color, c.channel,
      (SELECT status FROM quotes q WHERE q.deal_id = d.id ORDER BY created_at DESC LIMIT 1) AS quote_status
    FROM deals d JOIN contacts ct ON ct.id = d.contact_id LEFT JOIN conversations c ON c.id = d.conv_id
    WHERE d.ws = ? ORDER BY d.updated_at DESC`).all(ws) as Row[];
  return STAGES.map((s) => {
    const list = deals.filter((d) => d.stage === s);
    return { stage: s, total: list.reduce((a, d) => a + Number(d.value), 0), deals: list };
  });
}

export function getDeal(ws: string, dealId: string) {
  const d = db().prepare(`SELECT d.*, ct.name, ct.company, ct.color, ct.handle FROM deals d JOIN contacts ct ON ct.id = d.contact_id WHERE d.ws = ? AND d.id = ?`).get(ws, dealId) as Row | undefined;
  if (!d) return null;
  const quotes = (db().prepare('SELECT * FROM quotes WHERE deal_id = ? ORDER BY created_at DESC').all(dealId) as Row[]).map(shapeQuote);
  return { ...d, quotes };
}

export function updateDeal(ws: string, dealId: string, patch: { stage?: Stage; value?: number; title?: string }) {
  const d = db().prepare('SELECT * FROM deals WHERE ws = ? AND id = ?').get(ws, dealId) as Row | undefined;
  if (!d) return null;
  const next = { stage: patch.stage ?? d.stage, value: patch.value ?? d.value, title: patch.title ?? d.title };
  db().prepare('UPDATE deals SET stage = ?, value = ?, title = ?, updated_at = ? WHERE id = ?').run(String(next.stage), Number(next.value), String(next.title), now(), dealId);
  if (patch.stage && patch.stage !== d.stage) log(ws, patch.stage === 'won' ? '🏆' : '➡️', `“${d.title}” moved to ${patch.stage}`);
  return getDeal(ws, dealId);
}

/* ---------------- quotes ---------------- */
function createQuoteRow(ws: string, dealId: string, items: QuoteItem[], vatRate: number) {
  const qid = id('q');
  const number = `Q-2026-${nextSeq(ws)}`;
  db().prepare('INSERT INTO quotes (id, ws, deal_id, number, items, vat_rate, status, token, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(qid, ws, dealId, number, JSON.stringify(items), vatRate, 'draft', randomBytes(12).toString('hex'), now());
  return qid;
}

function shapeQuote(q: Row) {
  const items = JSON.parse(String(q.items)) as QuoteItem[];
  const { signature, ...rest } = q;
  return { ...rest, hasSignature: Boolean(signature), items, ...quoteTotals(items, Number(q.vat_rate)) };
}

export function createQuote(ws: string, dealId: string, items: QuoteItem[], vatRate: number) {
  const d = db().prepare('SELECT * FROM deals WHERE ws = ? AND id = ?').get(ws, dealId) as Row | undefined;
  if (!d) return null;
  const qid = createQuoteRow(ws, dealId, items, vatRate);
  const { total } = quoteTotals(items, vatRate);
  db().prepare('UPDATE deals SET value = ?, updated_at = ?, stage = CASE WHEN stage IN (\'new\', \'qualified\') THEN \'proposal\' ELSE stage END WHERE id = ?').run(Math.round(total), now(), dealId);
  log(ws, '🧾', `Quote drafted for “${d.title}”`);
  return shapeQuote(db().prepare('SELECT * FROM quotes WHERE id = ?').get(qid) as Row);
}

export function listQuotes(ws: string) {
  return (db().prepare(`SELECT q.*, d.title AS deal_title, ct.name, ct.company FROM quotes q JOIN deals d ON d.id = q.deal_id JOIN contacts ct ON ct.id = d.contact_id
    WHERE q.ws = ? ORDER BY q.created_at DESC`).all(ws) as Row[]).map(shapeQuote);
}

export function sendQuote(ws: string, quoteId: string) {
  const q = db().prepare('SELECT q.*, d.conv_id, d.title FROM quotes q JOIN deals d ON d.id = q.deal_id WHERE q.ws = ? AND q.id = ?').get(ws, quoteId) as Row | undefined;
  if (!q) return null;
  if (q.status === 'draft') db().prepare("UPDATE quotes SET status = 'sent' WHERE id = ?").run(quoteId);
  if (q.conv_id) addMessage(ws, String(q.conv_id), 'out', `Here is your quote ${q.number}. You can review and sign it online: /q/${q.token}`);
  log(ws, '📨', `Quote ${q.number} sent in the chat`);
  return shapeQuote(db().prepare('SELECT * FROM quotes WHERE id = ?').get(quoteId) as Row);
}

export function publicQuote(token: string) {
  const q = db().prepare(`SELECT q.*, d.title AS deal_title, ct.name, ct.company FROM quotes q JOIN deals d ON d.id = q.deal_id JOIN contacts ct ON ct.id = d.contact_id WHERE q.token = ?`).get(token) as Row | undefined;
  return q ? shapeQuote(q) : null;
}

/** Customer signs the quote: quote → signed, deal → won, invoice number issued, note in the chat. */
export function signQuote(token: string, name: string, signature: string) {
  const q = db().prepare('SELECT q.*, d.conv_id, d.title FROM quotes q JOIN deals d ON d.id = q.deal_id WHERE q.token = ?').get(token) as Row | undefined;
  if (!q) return { error: 'not_found' as const };
  if (q.status === 'signed') return { error: 'already_signed' as const };
  const ws = String(q.ws);
  const invoice = `INV-2026-${String(nextSeq(ws)).padStart(4, '0')}`;
  db().prepare("UPDATE quotes SET status = 'signed', signed_name = ?, signed_at = ?, signature = ?, invoice_no = ? WHERE id = ?").run(name, now(), signature, invoice, String(q.id));
  db().prepare("UPDATE deals SET stage = 'won', updated_at = ? WHERE id = ?").run(now(), String(q.deal_id));
  if (q.conv_id) db().prepare('INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?)').run(id('m'), String(q.conv_id), 'note', `✍️ ${name} signed ${q.number}. Invoice ${invoice} issued and synced to accounting (demo).`, 'Natter bot', now());
  log(ws, '✍️', `${name} signed ${q.number} → “${q.title}” won, invoice ${invoice}`);
  return { quote: publicQuote(token) };
}

/* ---------------- stats ---------------- */
export function stats(ws: string) {
  const d = db();
  const open = Number((d.prepare("SELECT COUNT(*) n FROM conversations WHERE ws = ? AND status = 'open'").get(ws) as Row).n);
  const unread = Number((d.prepare('SELECT COALESCE(SUM(unread),0) n FROM conversations WHERE ws = ?').get(ws) as Row).n);
  const frt = d.prepare('SELECT AVG(first_reply_secs) a FROM conversations WHERE ws = ? AND first_reply_secs IS NOT NULL').get(ws) as Row;
  const deals = d.prepare('SELECT stage, value FROM deals WHERE ws = ?').all(ws) as Row[];
  const won = deals.filter((x) => x.stage === 'won'); const lost = deals.filter((x) => x.stage === 'lost');
  const openPipe = deals.filter((x) => !['won', 'lost'].includes(String(x.stage))).reduce((s, x) => s + Number(x.value), 0);
  const byChannel = d.prepare('SELECT channel, COUNT(*) n FROM conversations WHERE ws = ? GROUP BY channel').all(ws) as Row[];
  const activity = d.prepare('SELECT at, icon, text FROM activity WHERE ws = ? ORDER BY id DESC LIMIT 12').all(ws);
  return {
    openConversations: open, unread, avgFirstReplyMins: frt.a == null ? null : Math.round(Number(frt.a) / 60),
    pipelineValue: openPipe, wonValue: won.reduce((s, x) => s + Number(x.value), 0),
    winRate: won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0,
    byChannel: CHANNELS.map((c) => ({ channel: c, label: channelLabel(c), count: Number(byChannel.find((b) => b.channel === c)?.n ?? 0) })),
    activity,
  };
}
