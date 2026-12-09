import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money, timeAgo, type Quote } from '../api';

export function Quotes() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [copied, setCopied] = useState('');
  const load = () => api<{ quotes: Quote[] }>('/api/quotes').then((r) => setQuotes(r.quotes));
  useEffect(() => { load().catch(() => {}); }, []);
  const copy = async (q: Quote) => {
    const url = `${location.origin}/q/${q.token}`;
    try { await navigator.clipboard.writeText(url); setCopied(q.id); setTimeout(() => setCopied(''), 1500); } catch { prompt('Signing link', url); }
  };
  const send = async (q: Quote) => { await api(`/api/quotes/${q.id}/send`, { method: 'POST' }); load(); };
  const signed = quotes.filter((q) => q.status === 'signed');
  return (
    <div>
      <div className="kpis kpis--app">
        <div className="kpi card--yellow"><strong>{quotes.length}</strong><span>quotes</span></div>
        <div className="kpi card--sky"><strong>{quotes.filter((q) => q.status === 'sent').length}</strong><span>awaiting signature</span></div>
        <div className="kpi card--mint"><strong>{money(signed.reduce((s, q) => s + q.total, 0))}</strong><span>signed value</span></div>
      </div>
      <div className="tablewrap">
        <table className="table">
          <caption className="sr-only">All quotes</caption>
          <thead><tr><th scope="col">Quote</th><th scope="col">Customer</th><th scope="col">Deal</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
          <tbody>
            {quotes.map((q) => (
              <tr key={q.id}>
                <td><strong>{q.number}</strong><br /><span className="muted small">{timeAgo(q.created_at)} ago</span></td>
                <td>{q.name}<br /><span className="muted small">{q.company}</span></td>
                <td>{q.deal_title}</td>
                <td>{money(q.total)}</td>
                <td><span className={`qs qs--${q.status}`}>{q.status}</span>{q.invoice_no && <><br /><span className="small">{q.invoice_no}</span></>}</td>
                <td className="table__act">
                  {q.status === 'draft' ? <button className="btn btn--coral btn--sm" onClick={() => send(q)}>Send</button>
                    : <><Link className="btn btn--ghost btn--sm" to={`/q/${q.token}`}>View</Link><button className="btn btn--ghost btn--sm" onClick={() => copy(q)}>{copied === q.id ? 'Copied!' : 'Copy link'}</button></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!quotes.length && <p className="empty">No quotes yet. Open a deal in the pipeline to build one.</p>}
    </div>
  );
}
