import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Inbox } from './Inbox';
import { Pipeline } from './Pipeline';
import { Quotes } from './Quotes';
import { Insights } from './Insights';
import { api } from '../api';

type Tab = 'inbox' | 'pipeline' | 'quotes' | 'insights';
const TABS: { id: Tab; to: string; label: string; icon: string }[] = [
  { id: 'inbox', to: '/app', label: 'Inbox', icon: '📥' },
  { id: 'pipeline', to: '/app/pipeline', label: 'Pipeline', icon: '🧲' },
  { id: 'quotes', to: '/app/quotes', label: 'Quotes', icon: '✍️' },
  { id: 'insights', to: '/app/insights', label: 'Insights', icon: '📊' },
];
const TITLES: Record<Tab, string> = {
  inbox: 'Shared inbox', pipeline: 'Sales pipeline', quotes: 'Quotes & signatures', insights: 'Team insights',
};

export function AppShell({ tab }: { tab: Tab }) {
  const [version, setVersion] = useState(0);
  useEffect(() => { document.title = `${TITLES[tab]} · Natter (Intrawebix CRM Clone)`; }, [tab]);
  const reset = async () => {
    if (!confirm('Reset this demo workspace to the sample data?')) return;
    await api('/api/reset', { method: 'POST' }); setVersion((v) => v + 1);
  };
  return (
    <main id="main" className="app">
      <aside className="app__side" aria-label="Workspace">
        <p className="hud">WORKSPACE · DEMO</p>
        <nav aria-label="App sections">
          <ul className="app__tabs">
            {TABS.map((t) => (
              <li key={t.id}><NavLink to={t.to} end viewTransition className={({ isActive }) => `app__tab ${isActive ? 'is-on' : ''}`}><span aria-hidden="true">{t.icon}</span> {t.label}</NavLink></li>
            ))}
          </ul>
        </nav>
        <button className="btn btn--ghost btn--sm app__reset" onClick={reset}>↺ Reset demo</button>
      </aside>
      <section className="app__main" aria-labelledby="app-title">
        <h1 id="app-title" className="app__title">{TITLES[tab]}</h1>
        {tab === 'inbox' && <Inbox key={version} />}
        {tab === 'pipeline' && <Pipeline key={version} />}
        {tab === 'quotes' && <Quotes key={version} />}
        {tab === 'insights' && <Insights key={version} />}
      </section>
    </main>
  );
}
