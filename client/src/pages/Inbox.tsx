import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, CHANNEL_META, money, timeAgo, type Channel, type Conversation, type ConvSummary } from '../api';
import { Avatar, ChannelChip, StageChip } from '../components/Bits';
import { withViewTransition } from '../motion';

export function Inbox() {
  const [params, setParams] = useSearchParams();
  const [channel, setChannel] = useState<'all' | Channel>('all');
  const [status, setStatus] = useState<'open' | 'closed' | 'all'>('open');
  const [q, setQ] = useState('');
  const [list, setList] = useState<ConvSummary[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [conv, setConv] = useState<Conversation | null>(null);
  const [toast, setToast] = useState('');
  const sel = params.get('c');

  const load = useCallback(async () => {
    const r = await api<{ conversations: ConvSummary[]; counts: Record<string, number> }>(`/api/inbox?channel=${channel}&status=${status}&q=${encodeURIComponent(q)}`);
    setList(r.conversations); setCounts(r.counts);
    if (!sel && r.conversations[0] && window.matchMedia('(min-width: 900px)').matches) setParams({ c: r.conversations[0].id }, { replace: true });
  }, [channel, status, q, sel, setParams]);
  useEffect(() => { load().catch(() => {}); }, [load]);
  useEffect(() => {
    if (!sel) { setConv(null); return; }
    api<Conversation>(`/api/conversations/${sel}`).then((c) => { setConv(c); setList((l) => l.map((x) => (x.id === c.id ? { ...x, unread: 0 } : x))); }).catch(() => setConv(null));
  }, [sel]);

  const simulate = async () => {
    const r = await api<{ conversation: Conversation; createdLead: boolean }>('/api/simulate', { json: {} });
    setToast(`${CHANNEL_META[r.conversation.channel].icon} New ${CHANNEL_META[r.conversation.channel].label} message from ${r.conversation.name}${r.createdLead ? ' · lead created' : ''}`);
    setTimeout(() => setToast(''), 3500);
    await load();
  };
  const open = (id: string) => withViewTransition(() => setParams({ c: id }));

  return (
    <div className={`inbox ${sel ? 'has-sel' : ''}`}>
      <div className="inbox__list">
        <div className="inbox__tools">
          <label className="sr-only" htmlFor="inbox-q">Search conversations</label>
          <input id="inbox-q" className="input input--sm" placeholder="Search people, companies, text…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn--coral btn--sm" onClick={simulate}>+ Simulate incoming</button>
        </div>
        <div className="pills pills--scroll" role="group" aria-label="Filter by channel">
          <button className={`pillopt ${channel === 'all' ? 'is-on' : ''}`} aria-pressed={channel === 'all'} onClick={() => setChannel('all')}>All · {counts.all ?? 0}</button>
          {(Object.keys(CHANNEL_META) as Channel[]).map((c) => (
            <button key={c} className={`pillopt ${channel === c ? 'is-on' : ''}`} aria-pressed={channel === c} style={{ background: channel === c ? CHANNEL_META[c].color : undefined }} onClick={() => setChannel(c)}>
              <span aria-hidden="true">{CHANNEL_META[c].icon}</span> {CHANNEL_META[c].label} · {counts[c] ?? 0}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Status">
          {(['open', 'closed', 'all'] as const).map((s) => <button key={s} aria-pressed={status === s} className={status === s ? 'is-on' : ''} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}
        </div>
        <ul className="convlist">
          {list.map((c) => (
            <li key={c.id}>
              <button className={`conv ${sel === c.id ? 'is-on' : ''}`} onClick={() => open(c.id)}>
                <Avatar name={c.name} color={c.color} />
                <span className="conv__body">
                  <span className="conv__top"><strong>{c.name}</strong><span className="conv__time">{timeAgo(c.last_at)}</span></span>
                  <span className="conv__prev">{c.preview}</span>
                  <span className="conv__meta"><ChannelChip channel={c.channel} small />{c.stage && <StageChip stage={c.stage} />}<span className="conv__who">@{c.assignee}</span></span>
                </span>
                {c.unread > 0 && <span className="badge" aria-label={`${c.unread} unread`}>{c.unread}</span>}
              </button>
            </li>
          ))}
          {!list.length && <li className="empty">No conversations here. Try another filter or simulate one.</li>}
        </ul>
      </div>
      <div className="inbox__thread">
        {conv ? <Thread conv={conv} onChange={(c) => { setConv(c); load(); }} onBack={() => setParams({})} /> : <div className="empty empty--big"><p className="hud">PICK A CONVERSATION</p><p>Choose a chat on the left, or simulate a new one.</p></div>}
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Thread({ conv, onChange, onBack }: { conv: Conversation; onChange: (c: Conversation) => void; onBack: () => void }) {
  const [text, setText] = useState('');
  const [note, setNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [conv.messages.length, conv.id]);
  const send = async (e: FormEvent) => {
    e.preventDefault(); if (!text.trim()) return; setBusy(true);
    try { onChange(await api<Conversation>(`/api/conversations/${conv.id}/messages`, { json: { body: text, kind: note ? 'note' : 'out' } })); setText(''); } finally { setBusy(false); }
  };
  const suggest = async () => { const r = await api<{ suggestion: string }>(`/api/conversations/${conv.id}/suggest`); setText(r.suggestion); setNote(false); };
  const patch = async (b: object) => onChange(await api<Conversation>(`/api/conversations/${conv.id}`, { method: 'PATCH', json: b }));
  return (
    <div className="thread">
      <header className="thread__head">
        <button className="btn btn--ghost btn--sm thread__back" onClick={onBack} aria-label="Back to conversations">←</button>
        <Avatar name={conv.name} color={conv.color} size={46} />
        <div className="thread__who"><h2>{conv.name}</h2><p className="muted small">{conv.company} · {conv.handle}</p></div>
        <ChannelChip channel={conv.channel} />
        <label className="sr-only" htmlFor="assignee">Assignee</label>
        <select id="assignee" className="input input--sm" value={conv.assignee} onChange={(e) => patch({ assignee: e.target.value })}>
          {['You', 'Arjun', 'Meera'].map((t) => <option key={t}>{t}</option>)}
        </select>
        <button className="btn btn--ghost btn--sm" onClick={() => patch({ status: conv.status === 'open' ? 'closed' : 'open' })}>{conv.status === 'open' ? '✓ Close' : '↺ Reopen'}</button>
      </header>
      <div className="thread__grid">
        <div className="thread__msgs" aria-live="polite">
          {conv.messages.map((m) => (
            <div key={m.id} className={`bubble bubble--${m.kind}`}>
              {m.kind === 'note' && <span className="hud">INTERNAL NOTE · {m.author}</span>}
              <p>{m.body.split(/(\/q\/[a-f0-9]+)/).map((part, i) => (part.startsWith('/q/') ? <Link key={i} to={part}>{part}</Link> : part))}</p>
              <span className="bubble__time">{m.kind === 'in' ? m.author : m.author} · {timeAgo(m.at)}</span>
            </div>
          ))}
          <div ref={end} />
        </div>
        {conv.deal && (
          <aside className="leadcard card card--yellow" aria-label="Lead">
            <p className="hud">LEAD</p>
            <h3>{conv.deal.title}</h3>
            <p className="leadcard__val">{money(conv.deal.value)}</p>
            <StageChip stage={conv.deal.stage} />
            <p className="small">Owner: {conv.deal.owner}</p>
            <Link className="btn btn--ink btn--sm" to={`/app/pipeline?d=${conv.deal.id}`}>Open deal & quote →</Link>
          </aside>
        )}
      </div>
      <form className={`composer ${note ? 'composer--note' : ''}`} onSubmit={send}>
        <div className="seg seg--sm" role="group" aria-label="Message type">
          <button type="button" aria-pressed={!note} className={!note ? 'is-on' : ''} onClick={() => setNote(false)}>Reply via {CHANNEL_META[conv.channel].label}</button>
          <button type="button" aria-pressed={note} className={note ? 'is-on' : ''} onClick={() => setNote(true)}>Internal note</button>
        </div>
        <label className="sr-only" htmlFor="composer">Message</label>
        <textarea id="composer" className="input" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={note ? 'Only your team sees this…' : `Write to ${conv.name.split(' ')[0]}…`} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(e as unknown as FormEvent); }} />
        <div className="composer__row">
          <button type="button" className="btn btn--ghost btn--sm" onClick={suggest}>💡 Suggest reply</button>
          <button className="btn btn--ink btn--sm" disabled={busy || !text.trim()}>{note ? 'Add note' : 'Send'}</button>
        </div>
      </form>
    </div>
  );
}
