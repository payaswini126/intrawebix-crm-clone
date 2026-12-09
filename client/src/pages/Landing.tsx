import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HeroCanvas } from '../components/HeroCanvas';
import { Footer } from '../components/Footer';
import { ChannelChip } from '../components/Bits';
import { CountUp, Marquee, Reveal, TextEffect, Tilt, useMagnetic, withViewTransition } from '../motion';
import { api, CHANNEL_META, money, type Channel, type Conversation } from '../api';

const FEATURES = [
  { icon: '📥', title: 'One shared inbox', text: 'WhatsApp, Telegram, Instagram, Messenger, Viber, email and website chat land in one list your whole team works from.', tone: 'yellow', big: true },
  { icon: '🪄', title: 'Chats become leads', text: 'A new person writes in and Natter opens a lead with an estimated value, round-robin assigned to whoever is least busy.', tone: 'mint' },
  { icon: '🧲', title: 'Drag-and-drop pipeline', text: 'Six stages from New lead to Won. Drag cards, or move them with the keyboard.', tone: 'sky' },
  { icon: '✍️', title: 'Quotes signed online', text: 'Build a quote with VAT, drop the link in the chat, the customer signs with a finger. The deal flips to Won.', tone: 'coral', big: true },
  { icon: '🧾', title: 'Invoice on signature', text: 'Every signed quote issues an invoice number, ready for your accounting tool.', tone: 'lilac' },
  { icon: '💡', title: 'Reply hints', text: 'Natter reads the last message (pricing, demo, order, support) and drafts a reply you can edit.', tone: 'pink', big: true },
];
const STEPS = [
  { n: '01', t: 'A customer writes in', d: 'On any channel. Natter threads it with their history and pings the right teammate.' },
  { n: '02', t: 'The chat becomes a lead', d: 'New contacts get a deal card with an estimated value in the New lead column.' },
  { n: '03', t: 'You send a quote in the chat', d: 'Line items, VAT and a signing link, all without leaving the conversation.' },
  { n: '04', t: 'They sign, you get paid', d: 'Signature captured, deal marked Won, invoice number issued, activity logged.' },
];
const PLANS = [
  { name: 'Starter', m: 0, y: 0, note: 'Up to 3 users · 1 channel', perks: ['Shared inbox', 'Pipeline board', 'Website chat widget'], tone: 'cream' },
  { name: 'Team', m: 9, y: 7.5, note: 'per user / month', perks: ['All 7 channels', 'Quotes with e-signature', 'Reply hints', 'Round-robin assignment'], tone: 'yellow', hot: true },
  { name: 'Business', m: 19, y: 15.8, note: 'per user / month', perks: ['Everything in Team', 'Invoice sync', 'Helpdesk view', 'Priority support'], tone: 'mint' },
];

export function Landing() {
  const [hud, setHud] = useState({ x: 0, y: 0, p: 0 });
  const onCoords = useCallback((x: number, y: number, p: number) => setHud({ x, y, p }), []);
  const [yearly, setYearly] = useState(true);
  const cta = useMagnetic<HTMLAnchorElement>(0.25);
  return (
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <HeroCanvas onCoords={onCoords} />
        <div className="hero__hud hud" aria-hidden="true">
          <span>INCOMING · 7 CHANNELS</span>
          <span>X {String(hud.x).padStart(4, '0')} · Y {String(hud.y).padStart(4, '0')}</span>
          <span>SORTED {Math.round(hud.p * 100)}%</span>
        </div>
        <div className="hero__copy">
          <span className="sticker sticker--coral" aria-hidden="true">no more tab-hopping!</span>
          <span className="sticker sticker--mint" aria-hidden="true">chats → leads ✨</span>
          <p className="hud">2026 EDITION · SHARED INBOX + CRM</p>
          <h1 id="hero-title" className="hero__title">
            <TextEffect text="Every chat, one inbox," /> <em className="serif">zero</em> <TextEffect text="lost leads." delay={0.4} />
          </h1>
          <p className="hero__lede">Natter pulls WhatsApp, Telegram, Instagram, Messenger, Viber, email and website chat into one shared inbox, turns new chats into leads and lets customers sign your quote right from the conversation.</p>
          <div className="hero__ctas">
            <Link ref={cta} to="/app" className="btn btn--ink btn--lg">Open the live inbox <span aria-hidden="true">→</span></Link>
            <a href="#try" className="btn btn--ghost btn--lg">Send a test message</a>
          </div>
          <ol className="hud hero__dirs" aria-label="How to play with the hero">
            <li>1. Move to pull chats</li><li>2. Drag a bubble to fling it</li><li>3. Scroll to sort them into the pipeline</li>
          </ol>
        </div>
        <a href="#channels" className="scrollcue hud">Scroll to continue <span aria-hidden="true">↓</span></a>
      </section>

      <Marquee className="marquee--ink" items={Object.values(CHANNEL_META).map((c) => `${c.icon} ${c.label}`).concat(['Kanban pipeline', 'E-signed quotes', 'Invoices'])} />

      <section id="channels" className="section" aria-labelledby="feat-title">
        <Reveal><p className="hud">01 · WHAT YOU GET</p></Reveal>
        <Reveal><h2 id="feat-title" className="h2">Small team, <em className="serif">all</em> the channels.</h2></Reveal>
        <div className="bento">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 70} className={`bento__cell ${f.big ? 'bento__cell--big' : ''}`}>
              <Tilt className={`card card--${f.tone}`}>
                <span className="card__icon" aria-hidden="true">{f.icon}</span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </Tilt>
            </Reveal>
          ))}
        </div>
        <Reveal className="kpis">
          <div className="kpi"><strong><CountUp to={7} /></strong><span>channels in one list</span></div>
          <div className="kpi"><strong><CountUp to={6} /></strong><span>pipeline stages</span></div>
          <div className="kpi"><strong><CountUp to={1} /> tap</strong><span>to sign a quote</span></div>
          <div className="kpi"><strong><CountUp to={0} /></strong><span>sign-ups to try it</span></div>
        </Reveal>
      </section>

      <section id="flow" className="flow" aria-labelledby="flow-title">
        <div className="flow__sticky">
          <p className="hud">02 · HOW IT WORKS</p>
          <h2 id="flow-title" className="h2">From “hi 👋” to <em className="serif">signed</em> in four moves.</h2>
          <p className="muted">The whole loop lives in one place, so nothing falls between WhatsApp and a spreadsheet.</p>
        </div>
        <ol className="flow__steps">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.n} variant="wipe" delay={i * 60} className={`step step--${i}`}>
              <span className="step__n hud">{s.n}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <TryIt />

      <section id="pricing" className="section" aria-labelledby="price-title">
        <Reveal><p className="hud">04 · PRICING (DEMO)</p></Reveal>
        <Reveal><h2 id="price-title" className="h2">Pay per teammate, <em className="serif">not</em> per channel.</h2></Reveal>
        <div className="toggle" role="radiogroup" aria-label="Billing period">
          <span className="toggle__pill" style={{ transform: `translateX(${yearly ? '100%' : '0'})` }} aria-hidden="true" />
          <button role="radio" aria-checked={!yearly} onClick={() => withViewTransition(() => setYearly(false))}>Monthly</button>
          <button role="radio" aria-checked={yearly} onClick={() => withViewTransition(() => setYearly(true))}>Yearly · save 17%</button>
        </div>
        <div className="plans">
          {PLANS.map((p, i) => (
            <Reveal key={p.name} delay={i * 80} variant="pop">
              <div className={`plan card--${p.tone} ${p.hot ? 'plan--hot' : ''}`}>
                {p.hot && <span className="sticker sticker--ink plan__badge">most loved</span>}
                <h3>{p.name}</h3>
                <p className="plan__price"><strong>{money(yearly ? p.y : p.m)}</strong> <span>{p.note}</span></p>
                <ul>{p.perks.map((k) => <li key={k}>✓ {k}</li>)}</ul>
                <Link to="/app" className="btn btn--ink">Try it free</Link>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="muted small">Prices are illustrative for this educational clone. Nothing is charged.</p>
      </section>

      <section className="section faq" aria-labelledby="faq-title">
        <h2 id="faq-title" className="h2">Questions, answered</h2>
        {[
          ['Is this the real Intrawebix CRM?', 'No. Natter is an educational clone built from scratch to learn how a multichannel CRM works. Visit Intrawebix CRM for the real product.'],
          ['Are the channels really connected?', 'In this demo, incoming messages are simulated so anyone can try the flow safely. The inbox, leads, pipeline, quotes, signatures and invoices are all real and stored in SQLite.'],
          ['Do I need an account?', 'No. Your browser gets its own private demo workspace with sample conversations. Use “Reset demo” any time.'],
        ].map(([q, a]) => (
          <details key={q} className="faq__item"><summary>{q}</summary><p>{a}</p></details>
        ))}
      </section>
      <Footer />
    </main>
  );
}

function TryIt() {
  const nav = useNavigate();
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [body, setBody] = useState('Hi! What would 12 seats cost on the yearly plan?');
  const [name, setName] = useState('Riya Shah');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ conversation: Conversation; createdLead: boolean } | null>(null);
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { setRes(await api('/api/simulate', { json: { channel, body, name } })); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <section id="try" className="section try" aria-labelledby="try-title">
      <Reveal><p className="hud">03 · TRY IT LIVE</p></Reveal>
      <Reveal><h2 id="try-title" className="h2">Be the customer for a second.</h2></Reveal>
      <div className="try__grid">
        <form className="try__form card card--cream" onSubmit={submit}>
          <fieldset>
            <legend className="label">Channel</legend>
            <div className="pills">
              {(Object.keys(CHANNEL_META) as Channel[]).map((c) => (
                <label key={c} className={`pillopt ${channel === c ? 'is-on' : ''}`} style={{ background: channel === c ? CHANNEL_META[c].color : undefined }}>
                  <input type="radio" name="ch" value={c} checked={channel === c} onChange={() => setChannel(c)} className="sr-only" />
                  <span aria-hidden="true">{CHANNEL_META[c].icon}</span> {CHANNEL_META[c].label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="label" htmlFor="try-name">Your name</label>
          <input id="try-name" className="input" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} required />
          <label className="label" htmlFor="try-body">Message</label>
          <textarea id="try-body" className="input" rows={3} value={body} onChange={(e) => setBody(e.target.value)} minLength={2} maxLength={500} required />
          <button className="btn btn--ink" disabled={busy}>{busy ? 'Sending…' : 'Send it to Natter'}</button>
          {err && <p role="alert" className="error">{err}</p>}
        </form>
        <div className="try__out" aria-live="polite">
          {!res ? (
            <div className="phone"><p className="hud">WAITING FOR A MESSAGE…</p><p className="muted">Send one and watch it land in the shared inbox, already turned into a lead.</p></div>
          ) : (
            <Tilt className="phone phone--live">
              <ChannelChip channel={res.conversation.channel} />
              <p className="bubble bubble--in">{res.conversation.messages.at(-1)?.body}</p>
              <ul className="facts">
                <li><span>Assigned to</span><strong>{res.conversation.assignee}</strong></li>
                <li><span>Lead created</span><strong>{res.createdLead ? 'Yes, in “New lead”' : 'Existing thread'}</strong></li>
                {res.conversation.deal && <li><span>Estimated value</span><strong>{money(res.conversation.deal.value)}</strong></li>}
              </ul>
              <button className="btn btn--coral" onClick={() => nav(`/app?c=${res.conversation.id}`)}>Open it in the inbox →</button>
            </Tilt>
          )}
        </div>
      </div>
    </section>
  );
}
