import { useEffect, useState } from 'react';
import { api, CHANNEL_META, money, timeAgo, type Channel } from '../api';
import { CountUp } from '../motion';

interface Stats { openConversations: number; unread: number; avgFirstReplyMins: number | null; pipelineValue: number; wonValue: number; winRate: number; byChannel: { channel: Channel; label: string; count: number }[]; activity: { at: string; icon: string; text: string }[] }

export function Insights() {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => { api<Stats>('/api/stats').then(setS).catch(() => {}); }, []);
  if (!s) return <p className="muted">Loading…</p>;
  const max = Math.max(1, ...s.byChannel.map((c) => c.count));
  return (
    <div className="insights">
      <div className="kpis kpis--app">
        <div className="kpi card--yellow"><strong><CountUp to={s.openConversations} /></strong><span>open conversations</span></div>
        <div className="kpi card--coral"><strong><CountUp to={s.unread} /></strong><span>unread messages</span></div>
        <div className="kpi card--sky"><strong>{s.avgFirstReplyMins == null ? '–' : `${s.avgFirstReplyMins}m`}</strong><span>avg first reply</span></div>
        <div className="kpi card--mint"><strong>{money(s.pipelineValue)}</strong><span>open pipeline</span></div>
        <div className="kpi card--lilac"><strong><CountUp to={s.winRate} suffix="%" /></strong><span>win rate · {money(s.wonValue)} won</span></div>
      </div>
      <div className="insights__grid">
        <section className="card card--cream" aria-labelledby="ch-title">
          <h2 id="ch-title">Conversations by channel</h2>
          <ul className="bars">
            {s.byChannel.map((c) => (
              <li key={c.channel}>
                <span className="bars__label"><span aria-hidden="true">{CHANNEL_META[c.channel].icon}</span> {c.label}</span>
                <span className="bars__track"><span className="bars__fill" style={{ width: `${(c.count / max) * 100}%`, background: CHANNEL_META[c.channel].color }} /></span>
                <span className="bars__n">{c.count}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card card--cream" aria-labelledby="act-title">
          <h2 id="act-title">Activity</h2>
          <ul className="activity">
            {s.activity.map((a, i) => <li key={i}><span aria-hidden="true">{a.icon}</span><span>{a.text}</span><span className="muted small">{timeAgo(a.at)}</span></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
