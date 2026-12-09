import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Landing } from './pages/Landing';
import { AppShell } from './pages/AppShell';
import { SignQuote } from './pages/SignQuote';
import { NotFound } from './pages/NotFound';
import { Nav } from './components/Nav';
import { useLenis } from './motion';
import './base.css';
import './styles.css';

function ScrollManager() {
  useLenis();
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollManager />
      <a href="#main" className="skip">Skip to content</a>
      <Nav />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<AppShell tab="inbox" />} />
        <Route path="/app/pipeline" element={<AppShell tab="pipeline" />} />
        <Route path="/app/quotes" element={<AppShell tab="quotes" />} />
        <Route path="/app/insights" element={<AppShell tab="insights" />} />
        <Route path="/q/:token" element={<SignQuote />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
