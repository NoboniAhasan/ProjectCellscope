import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, MotionConfig, useReducedMotion } from 'framer-motion';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/cn';
import { CommandPalette } from './CommandPalette';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { ShortcutsModal } from './ShortcutsModal';
import { Sidebar } from './Sidebar';

export function AppShell() {
  const { pathname, hash } = useLocation();
  const reduced = useReducedMotion();
  const { user } = useAuth();
  const marketing = pathname === '/' || pathname === '/login' || pathname === '/register';
  const workspace = user && !marketing;
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const openShortcuts = useCallback(() => setShortcuts(true), []);

  useEffect(() => {
    setMenu(false);
    if (!hash && window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (user) setPalette((v) => !v);
      } else if (e.key === '?' && !typing) {
        setShortcuts(true);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [user]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="isolate flex min-h-screen flex-col bg-background text-foreground">
        <a href="#main-content" className="sr-only z-50 rounded bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-3">
          Skip to content
        </a>
        <Navbar marketing={marketing} onMenu={() => setMenu(true)} onPalette={() => setPalette(true)} />
        {workspace && <Sidebar open={menu} onClose={() => setMenu(false)} onShortcuts={openShortcuts} />}
        <div className={cn('flex flex-1 flex-col', workspace && 'lg:ml-60')}>
          <main id="main-content" tabIndex={-1} className={cn('mx-auto w-full min-w-0 flex-1 px-4 pb-12 sm:px-6', workspace ? 'max-w-[100rem] pt-3 lg:px-8 lg:pt-4' : marketing ? 'max-w-[106rem] pt-1 lg:px-8' : 'max-w-[82rem] pt-5 sm:pt-8')}>
            <motion.div key={pathname} initial={reduced || pathname === '/' ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
              <Outlet />
            </motion.div>
          </main>
          <Footer />
        </div>
        <CommandPalette open={palette} onClose={() => setPalette(false)} onShortcuts={openShortcuts} />
        <ShortcutsModal open={shortcuts} onClose={() => setShortcuts(false)} />
      </div>
    </MotionConfig>
  );
}
