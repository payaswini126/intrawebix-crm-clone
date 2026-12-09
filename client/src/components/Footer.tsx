import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div>
          <Link to="/" className="nav__brand" aria-label="Natter home"><Logo /> <span>Natter</span></Link>
          <p className="footer__note">Inspired by <a href="https://crm.intrawebix.com/en" rel="noopener">Intrawebix CRM</a>, found on <a href="https://betalist.com/startups/intrawebix-crm" rel="noopener">BetaList</a>. An educational clone with original code, copy and art. Not affiliated.</p>
        </div>
        <div className="footer__links">
          <Link to="/app">Inbox</Link><Link to="/app/pipeline">Pipeline</Link><Link to="/app/quotes">Quotes</Link>
          <a href="https://github.com/payaswini126/intrawebix-crm-clone" rel="noopener">Source on GitHub</a>
          <a href="https://payaswini-portfolio-seven.vercel.app/" rel="noopener">Built by Payaswini N</a>
        </div>
      </div>
      <p className="hud footer__hud">NATTER · 2026 EDITION · CLONE NO.13 · 52.52°N 13.40°E</p>
    </footer>
  );
}
