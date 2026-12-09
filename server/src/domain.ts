export const CHANNELS = ['whatsapp', 'telegram', 'instagram', 'messenger', 'viber', 'email', 'webchat'] as const;
export type Channel = (typeof CHANNELS)[number];
export const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type Stage = (typeof STAGES)[number];
export const TEAM = ['You', 'Arjun', 'Meera'] as const;

export type Intent = 'pricing' | 'demo' | 'order' | 'support' | 'invoice' | 'greeting';

const RULES: [Intent, RegExp][] = [
  ['invoice', /\b(invoice|receipt|bill|vat|gst|payment link)\b/i],
  ['support', /\b(broken|not working|issue|problem|error|help|refund|late|delay)\b/i],
  ['pricing', /\b(price|pricing|cost|quote|how much|rate|discount|budget|plan)\b/i],
  ['demo', /\b(demo|call|meeting|walkthrough|show me|trial)\b/i],
  ['order', /\b(order|buy|purchase|book|units|seats|licen[cs]es?)\b/i],
];

/** Lightweight intent detection used for lead scoring and reply suggestions. */
export function detectIntent(text: string): Intent {
  for (const [intent, re] of RULES) if (re.test(text)) return intent;
  return 'greeting';
}

/** Estimated deal value for a fresh lead, from intent and any number of seats/units mentioned. */
export function estimateValue(text: string): number {
  const intent = detectIntent(text);
  const m = text.match(/(\d{1,4})\s*(seats|users|units|people|licen[cs]es|rooms|pieces)/i);
  const qty = m ? Number(m[1]) : 0;
  const base: Record<Intent, number> = { pricing: 1200, demo: 1800, order: 900, support: 0, invoice: 400, greeting: 500 };
  return base[intent] + qty * 45;
}

export function suggestReply(name: string, lastInbound: string): string {
  const first = name.split(' ')[0];
  switch (detectIntent(lastInbound)) {
    case 'pricing': return `Hi ${first}! Happy to help with pricing. I can put together a quote today. How many seats do you need, and should it be billed monthly or yearly?`;
    case 'demo': return `Hi ${first}, thanks for reaching out! I can do a 20-minute walkthrough. Does tomorrow at 11:00 or 16:00 work for you?`;
    case 'order': return `Great news, ${first}! I'll prepare the order and send you a quote you can sign online. Could you confirm the billing company name?`;
    case 'support': return `Sorry about that, ${first}. I've flagged this with our team and will update you within the hour. Could you share a screenshot or order number?`;
    case 'invoice': return `Hi ${first}, your invoice is generated automatically as soon as the quote is signed. I'll send the link right here.`;
    default: return `Hi ${first}! Thanks for your message. How can we help you today?`;
  }
}

/** Sample inbound messages the simulator draws from (synthetic). */
export const INBOUND_SAMPLES: string[] = [
  'Hi! What does your yearly plan cost for 12 seats?',
  'Hello, can I book a demo for my sales team this week?',
  'We want to order 40 units of the starter kit, can you send a quote?',
  'My last order is late, is there a problem with delivery?',
  'Could you send me the invoice with our VAT number on it?',
  'Hey there, saw your post on Instagram. Do you ship to Berlin?',
  'Do you offer a discount for nonprofits? We are 8 people.',
  'Looking for pricing on 25 licences for our clinic.',
  'Can we get a quick call tomorrow to go over the proposal?',
  'Hi, is the free plan still available for 3 users?',
];

export const PEOPLE: [string, string][] = [
  ['Lena Vogel', 'Vogel Design'], ['Tomás Ruiz', 'Ruiz Logistics'], ['Aisha Khan', 'Brightline Clinic'],
  ['Mihai Popescu', 'Popescu & Co'], ['Sofia Rossi', 'Rossi Studio'], ['Daniel Kim', 'Northbeam'],
  ['Priya Raman', 'Kaveri Foods'], ['Oliver Grant', 'Grant Fitness'], ['Ines Duarte', 'Duarte Travel'],
  ['Yusuf Demir', 'Demir Tech'], ['Hanna Berg', 'Berg Interiors'], ['Leo Martin', 'Martin Bakery'],
];

export const COLORS = ['#F9D65C', '#F26B5B', '#2F8F83', '#A99BF0', '#6FA8F5', '#F7A8D8', '#BDEFD5'];

export function quoteTotals(items: { name: string; qty: number; price: number }[], vatRate: number) {
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const vat = Math.round(subtotal * vatRate) / 100;
  return { subtotal, vat, total: Math.round((subtotal + vat) * 100) / 100 };
}

export function handleFor(channel: Channel, name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z]+/g, '.');
  switch (channel) {
    case 'email': return `${slug}@example.com`;
    case 'whatsapp': case 'viber': return `+49 15${Math.abs(hash(name)) % 90 + 10} ${String(Math.abs(hash(name + 'x'))).slice(0, 7)}`;
    case 'webchat': return 'Website visitor';
    default: return `@${slug.replace(/\./g, '_')}`;
  }
}

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
