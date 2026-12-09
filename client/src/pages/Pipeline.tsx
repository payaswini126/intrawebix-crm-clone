import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, money, STAGE_META, type Deal, type Quote, type QuoteItem, type Stage } from '../api';
import { Avatar, ChannelChip } from '../components/Bits';
import { withViewTransition } from '../motion';

interface Col { stage: Stage; total: number; deals: Deal[] }
const ORDER: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

export function Pipeline() {
  const [cols, setCols] = useState<Col[]>([]);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [params, setParams] = useSearchParams();
  const open = params.get('d');
  const load = useCallback(async () => setCols((await api<{ stages: Col[] }>('/api/pipeline')).stages), []);
  useEffect(() => { load().catch(() => {}); }, [load]);
  const move = async (id: string, stage: Stage) => {
    withViewTransition(() => setCols((cs) => {
      const d = cs.flatMap((c) => c.deals).find((x) => x.id === id); if (!d) return cs;
      return cs.map((c) => ({ ...c, deals: c.stage === stage ? [{ ...d, stage }, ...c.deals.filter((x) => x.id !== id)] : c.deals.filter((x) => x.id !== id) }));
    }));
    await api(`/api/deals/${id}`, { method: 'PATCH', json: { stage } }); await load();
  };
  const openPipe = cols.filter((c) => c.stage !== 'won' && c.stage !== 'lost').reduce((s, c) => s + c.total, 0);
  return (
    <div className="pipe">
      <p className="muted">Open pipeline <strong>{money(openPipe)}</strong> · drag a card to another column, or use the ← → buttons.</p>
      <div className="board">
        {cols.map((c) => (
          <section key={c.stage} className={`col ${over === c.stage ? 'is-over' : ''}`} aria-label={`${STAGE_META[c.stage].label}, ${c.deals.length} deals`}
            onDragOver={(e) => { e.preventDefault(); setOver(c.stage); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); if (drag) move(drag, c.stage); setDrag(null); }}>
            <header className="col__head" style={{ background: STAGE_META[c.stage].color }}>
              <h2>{STAGE_META[c.stage].label}</h2><span>{c.deals.length} · {money(c.total)}</span>
            </header>
            <ul className="col__list">
              {c.deals.map((d) => {
                const i = ORDER.indexOf(d.stage);
                return (
                  <li key={d.id} className="deal" draggable onDragStart={() => setDrag(d.id)} onDragEnd={() => setDrag(null)} style={{ viewTransitionName: `deal-${d.id}` }}>
                    <button className="deal__open" onClick={() => setParams({ d: d.id })}>
                      <span className="deal__top"><Avatar name={d.name ?? '?'} color={d.color ?? '#eee'} size={28} /><strong>{d.title}</strong></span>
                      <span className="deal__val">{money(d.value)}</span>
                      <span className="deal__meta">{d.channel && <ChannelChip channel={d.channel} small />}{d.quote_status && <span className={`qs qs--${d.quote_status}`}>quote {d.quote_status}</span>}</span>
                    </button>
                    <span className="deal__moves">
                      <button className="mini" disabled={i === 0} onClick={() => move(d.id, ORDER[i - 1])} aria-label={`Move ${d.title} to ${i > 0 ? STAGE_META[ORDER[i - 1]].label : ''}`}>←</button>
                      <button className="mini" disabled={i === ORDER.length - 1} onClick={() => move(d.id, ORDER[i + 1])} aria-label={`Move ${d.title} to ${i < ORDER.length - 1 ? STAGE_META[ORDER[i + 1]].label : ''}`}>→</button>
                    </span>
                  </li>
                );
              })}
              {!c.deals.length && <li className="col__empty">Drop deals here</li>}
            </ul>
          </section>
        ))}
      </div>
      {open && <DealDrawer id={open} onClose={() => { setParams({}); load(); }} />}
    </div>
  );
}

interface DealFull extends Deal { handle: string; quotes: Quote[] }

function DealDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const [deal, setDeal] = useState<DealFull | null>(null);
  const [items, setItems] = useState<QuoteItem[]>([{ name: 'Team plan (yearly seat)', qty: 10, price: 90 }, { name: 'Onboarding session', qty: 1, price: 300 }]);
  const [vat, setVat] = useState(19);
  const [err, setErr] = useState('');
  const load = useCallback(async () => setDeal(await api<DealFull>(`/api/deals/${id}`)), [id]);
  useEffect(() => { load().catch(() => onClose()); }, [load, onClose]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const create = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    try { await api(`/api/deals/${id}/quotes`, { json: { items, vatRate: vat } }); await load(); } catch (x) { setErr((x as Error).message); }
  };
  const send = async (q: Quote) => { await api(`/api/quotes/${q.id}/send`, { method: 'POST' }); await load(); };
  const setItem = (i: number, p: Partial<QuoteItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  if (!deal) return null;
  return (
    <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="deal-title">
      <button className="drawer__scrim" aria-label="Close deal" onClick={onClose} />
      <div className="drawer__panel">
        <button className="btn btn--ghost btn--sm drawer__x" onClick={onClose} aria-label="Close">✕</button>
        <p className="hud">DEAL · {STAGE_META[deal.stage].label.toUpperCase()}</p>
        <h2 id="deal-title">{deal.title}</h2>
        <p className="muted">{deal.name} · {deal.company} · {deal.handle}</p>
        <p className="leadcard__val">{money(deal.value)}</p>
        {deal.conv_id && <Link className="small" to={`/app?c=${deal.conv_id}`}>Open the conversation →</Link>}

        <h3 className="drawer__h">Quotes</h3>
        {deal.quotes.length === 0 && <p className="muted small">No quotes yet. Build one below.</p>}
        <ul className="qlist">
          {deal.quotes.map((q) => (
            <li key={q.id} className="qrow">
              <span><strong>{q.number}</strong> · {money(q.total)} <span className={`qs qs--${q.status}`}>{q.status}</span></span>
              <span className="qrow__act">
                {q.status === 'draft' && <button className="btn btn--coral btn--sm" onClick={() => send(q)}>Send in chat</button>}
                {q.status !== 'draft' && <Link className="btn btn--ghost btn--sm" to={`/q/${q.token}`}>{q.status === 'signed' ? `Signed · ${q.invoice_no}` : 'Open signing page'}</Link>}
              </span>
            </li>
          ))}
        </ul>

        <form className="qbuilder card card--cream" onSubmit={create}>
          <h3>New quote</h3>
          {items.map((it, i) => (
            <div key={i} className="qline">
              <label className="sr-only" htmlFor={`qn${i}`}>Item {i + 1} name</label>
              <input id={`qn${i}`} className="input input--sm" value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} required />
              <label className="sr-only" htmlFor={`qq${i}`}>Quantity</label>
              <input id={`qq${i}`} className="input input--sm" type="number" min={1} value={it.qty} onChange={(e) => setItem(i, { qty: Math.max(1, Number(e.target.value)) })} />
              <label className="sr-only" htmlFor={`qp${i}`}>Unit price</label>
              <input id={`qp${i}`} className="input input--sm" type="number" min={0} step="0.01" value={it.price} onChange={(e) => setItem(i, { price: Math.max(0, Number(e.target.value)) })} />
              <button type="button" className="mini" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} disabled={items.length === 1} aria-label={`Remove item ${i + 1}`}>✕</button>
            </div>
          ))}
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setItems((xs) => [...xs, { name: 'Extra seat', qty: 1, price: 90 }])}>+ Add line</button>
          <div className="qtotals">
            <label htmlFor="vat">VAT %</label>
            <input id="vat" className="input input--sm" type="number" min={0} max={30} value={vat} onChange={(e) => setVat(Number(e.target.value))} />
            <span>Subtotal {money(subtotal)} · VAT {money(Math.round(subtotal * vat) / 100)} · <strong>Total {money(subtotal + Math.round(subtotal * vat) / 100)}</strong></span>
          </div>
          {err && <p role="alert" className="error">{err}</p>}
          <button className="btn btn--ink">Create quote</button>
        </form>
      </div>
    </div>
  );
}
