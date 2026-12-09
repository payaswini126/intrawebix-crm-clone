const KEY = 'natter-workspace';

export function workspaceId(): string {
  let id = '';
  try { id = localStorage.getItem(KEY) ?? ''; } catch { /* private mode */ }
  if (!/^[a-z0-9-]{6,48}$/.test(id)) {
    id = `ws-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
  }
  return id;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    method: init.method ?? (json !== undefined ? 'POST' : 'GET'),
    headers: { 'x-workspace': workspaceId(), ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export type Channel = 'whatsapp' | 'telegram' | 'instagram' | 'messenger' | 'viber' | 'email' | 'webchat';
export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export interface Msg { id: string; kind: 'in' | 'out' | 'note'; body: string; author: string; at: string }
export interface Deal { id: string; title: string; value: number; stage: Stage; owner: string; name?: string; company?: string; color?: string; channel?: Channel; quote_status?: string | null; conv_id?: string }
export interface ConvSummary { id: string; name: string; company: string; color: string; channel: Channel; status: 'open' | 'closed'; assignee: string; unread: number; last_at: string; preview: string; stage: Stage | null }
export interface Conversation extends ConvSummary { handle: string; messages: Msg[]; deal: Deal | null }
export interface QuoteItem { name: string; qty: number; price: number }
export interface Quote { id: string; number: string; status: 'draft' | 'sent' | 'signed'; token: string; items: QuoteItem[]; vat_rate: number; subtotal: number; vat: number; total: number; signed_name?: string; signed_at?: string; invoice_no?: string; deal_title?: string; name?: string; company?: string; created_at: string }

export const CHANNEL_META: Record<Channel, { label: string; icon: string; color: string }> = {
  whatsapp: { label: 'WhatsApp', icon: '💬', color: '#BDEFD5' },
  telegram: { label: 'Telegram', icon: '✈️', color: '#A9CBFA' },
  instagram: { label: 'Instagram', icon: '📸', color: '#F7A8D8' },
  messenger: { label: 'Messenger', icon: '⚡', color: '#C9C0F7' },
  viber: { label: 'Viber', icon: '📞', color: '#DCC8F5' },
  email: { label: 'Email', icon: '✉️', color: '#F9D65C' },
  webchat: { label: 'Website chat', icon: '🌐', color: '#F8B4A8' },
};
export const STAGE_META: Record<Stage, { label: string; color: string }> = {
  new: { label: 'New lead', color: '#F9D65C' },
  qualified: { label: 'Qualified', color: '#BDEFD5' },
  proposal: { label: 'Proposal', color: '#A9CBFA' },
  negotiation: { label: 'Negotiation', color: '#C9C0F7' },
  won: { label: 'Won', color: '#9BE0B0' },
  lost: { label: 'Lost', color: '#E6E1D6' },
};
export const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
export const timeAgo = (iso: string) => {
  const s = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'now'; if (s < 3600) return `${Math.round(s / 60)}m`; if (s < 86400) return `${Math.round(s / 3600)}h`; return `${Math.round(s / 86400)}d`;
};
