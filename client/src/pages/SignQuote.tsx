import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { money, type Quote } from '../api';

export function SignQuote() {
  const { token = '' } = useParams();
  const [q, setQ] = useState<Quote | null>(null);
  const [missing, setMissing] = useState(false);
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [err, setErr] = useState('');
  const pad = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    document.title = 'Review and sign your quote · Natter';
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
    fetch(`/api/public/quotes/${token}`).then(async (r) => { if (!r.ok) throw new Error(); const d = await r.json() as Quote; setQ(d); setName(d.name ?? ''); }).catch(() => setMissing(true));
    return () => { m.remove(); };
  }, [token]);

  useEffect(() => {
    const cv = pad.current; if (!cv) return;
    const ctx = cv.getContext('2d')!; const r = cv.getBoundingClientRect();
    cv.width = r.width * 2; cv.height = r.height * 2; ctx.scale(2, 2);
    ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = '#17211F';
    let down = false;
    const p = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
    const start = (e: PointerEvent) => { down = true; cv.setPointerCapture(e.pointerId); const [x, y] = p(e); ctx.beginPath(); ctx.moveTo(x, y); };
    const mv = (e: PointerEvent) => { if (!down) return; const [x, y] = p(e); ctx.lineTo(x, y); ctx.stroke(); setDrawn(true); };
    const end = () => { down = false; };
    cv.addEventListener('pointerdown', start); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', end);
    return () => { cv.removeEventListener('pointerdown', start); cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', end); };
  }, [q?.status]);

  const clear = () => { const cv = pad.current!; cv.getContext('2d')!.clearRect(0, 0, cv.width, cv.height); setDrawn(false); };
  const typed = () => {
    const cv = pad.current!; const ctx = cv.getContext('2d')!; clear();
    ctx.font = 'italic 34px "Instrument Serif", serif'; ctx.fillStyle = '#17211F'; ctx.fillText(name || 'Signature', 18, 62); setDrawn(true);
  };
  const sign = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!drawn) { setErr('Please draw or type your signature.'); return; }
    const r = await fetch(`/api/public/quotes/${token}/sign`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, agree, signature: pad.current!.toDataURL('image/png') }) });
    const d = await r.json(); if (!r.ok) { setErr(d.error ?? 'Could not sign'); return; } setQ(d);
  };

  if (missing) return <main id="main" className="sign"><h1 className="h2">Quote not found</h1><p>This signing link is invalid or was reset.</p><Link to="/" className="btn btn--ink">Go to Natter</Link></main>;
  if (!q) return <main id="main" className="sign"><p className="muted">Loading quote…</p></main>;
  return (
    <main id="main" className="sign">
      <div className="paper">
        <p className="hud">QUOTE {q.number} · {q.company}</p>
        <h1 className="h2">{q.status === 'signed' ? 'Signed. Thank you!' : 'Review and sign your quote'}</h1>
        <p className="muted">For {q.name} · {q.deal_title}</p>
        <table className="table">
          <caption className="sr-only">Line items</caption>
          <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Unit</th><th scope="col">Amount</th></tr></thead>
          <tbody>{q.items.map((i, k) => <tr key={k}><td>{i.name}</td><td>{i.qty}</td><td>{money(i.price)}</td><td>{money(i.qty * i.price)}</td></tr>)}</tbody>
          <tfoot>
            <tr><td colSpan={3}>Subtotal</td><td>{money(q.subtotal)}</td></tr>
            <tr><td colSpan={3}>VAT {q.vat_rate}%</td><td>{money(q.vat)}</td></tr>
            <tr className="total"><td colSpan={3}>Total</td><td>{money(q.total)}</td></tr>
          </tfoot>
        </table>
        {q.status === 'signed' ? (
          <div className="signed card card--mint" role="status">
            <p className="hud">E-SIGNED</p>
            <p><strong>{q.signed_name}</strong> signed on {new Date(q.signed_at!).toLocaleString()}.</p>
            <p>Invoice <strong>{q.invoice_no}</strong> has been issued.</p>
            <Link to="/app/pipeline" className="btn btn--ink btn--sm">See the deal in the pipeline →</Link>
          </div>
        ) : (
          <form className="signform" onSubmit={sign}>
            <label className="label" htmlFor="sname">Full name</label>
            <input id="sname" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
            <p className="label" id="pad-label">Signature</p>
            <canvas ref={pad} className="pad" aria-labelledby="pad-label" role="img" />
            <div className="composer__row">
              <button type="button" className="btn btn--ghost btn--sm" onClick={typed}>Type it instead</button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={clear}>Clear</button>
            </div>
            <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required /> I accept this quote and its terms.</label>
            {err && <p role="alert" className="error">{err}</p>}
            <button className="btn btn--coral btn--lg">Sign and accept {money(q.total)}</button>
          </form>
        )}
      </div>
    </main>
  );
}
