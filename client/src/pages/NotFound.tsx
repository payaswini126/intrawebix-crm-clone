import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export function NotFound() {
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
    return () => { m.remove(); };
  }, []);
  return (
    <main id="main" className="notfound">
      <p className="hud">ERROR 404 · MESSAGE UNDELIVERED</p>
      <h1 className="h2">This chat went nowhere.</h1>
      <p className="muted">The page you were looking for doesn't exist.</p>
      <Link to="/" className="btn btn--ink">Back to Natter</Link>
    </main>
  );
}
