import { Link, useLocation } from 'react-router-dom';
import { Logo } from './Logo';
import { useMagnetic, useScrolled } from '../motion';

export function Nav() {
  const small = useScrolled();
  const { pathname } = useLocation();
  const inApp = pathname.startsWith('/app') || pathname.startsWith('/q/');
  const cta = useMagnetic<HTMLAnchorElement>(0.2);
  return (
    <header className={`nav ${small || inApp ? 'nav--small' : ''}`}>
      <nav className="nav__inner" aria-label="Main">
        <Link to="/" className="nav__brand" aria-label="Natter home"><Logo /> <span>Natter</span></Link>
        {!inApp && (
          <ul className="nav__links">
            <li><a href="#channels">Channels</a></li>
            <li><a href="#flow">How it works</a></li>
            <li><a href="#pricing">Pricing</a></li>
          </ul>
        )}
        {inApp ? <Link to="/" className="nav__ghost">← Back to site</Link>
          : <Link ref={cta} to="/app" className="btn btn--ink nav__cta">Open the inbox <span aria-hidden="true">↗</span></Link>}
      </nav>
    </header>
  );
}
