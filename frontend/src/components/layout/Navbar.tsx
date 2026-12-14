import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowUpRight, LogOut, Menu, Search } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button, buttonVariants } from '../ui/Button';
import { ConnectionChip } from './ConnectionChip';
import { Logo } from './Logo';
import { cn } from '../../lib/cn';

export function Navbar({ marketing, onMenu, onPalette }: { marketing: boolean; onMenu: () => void; onPalette: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const home = user?.role === 'reviewer' ? '/reviews' : '/dashboard';
  const initials = user?.name.replace(/^(Dr\.|Prof\.)\s*/i, '').charAt(0).toUpperCase();

  if (marketing) {
    return (
      <header className="floating-header sticky top-0 z-40 px-4 py-2 sm:py-3 lg:px-8">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-[102rem] flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:gap-x-4">
          <Logo />
          <div className="order-last flex grow basis-full items-center justify-center gap-5 rounded-full border border-border bg-background/90 px-4 py-2 text-sm shadow-sm backdrop-blur-md sm:order-none sm:grow-0 sm:basis-auto sm:gap-7 sm:px-6 sm:py-3">
            <NavLink to="/lab" className="rounded text-foreground hover:underline aria-[current=page]:underline">Pipeline Lab</NavLink>
            <NavLink to="/project" className="rounded text-foreground hover:underline aria-[current=page]:underline">Project</NavLink>
          </div>
          <div className="flex items-center gap-0.5 sm:gap-2">
            {user ? (
              <Link to={home} className={buttonVariants({ variant: 'primary', size: 'sm', className: 'rounded-full' })}>Workspace <ArrowUpRight size={14} /></Link>
            ) : (
              <>
                <Link to="/login" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'rounded-full' })}>Sign in</Link>
                <Link to="/register" className={buttonVariants({ variant: 'primary', size: 'sm', className: 'rounded-full' })}>Get started <ArrowUpRight size={14} className="hidden sm:block" /></Link>
              </>
            )}
          </div>
        </nav>
      </header>
    );
  }

  return (
    <header className={cn('floating-header sticky top-0 z-40 px-4 py-2 sm:px-6 lg:px-8', user && 'lg:ml-60')}>
      <nav aria-label="Main navigation" className="mx-auto flex min-h-14 max-w-[96rem] flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-[1.65rem] border border-border bg-card/95 px-3 py-2 shadow-sm backdrop-blur-md sm:rounded-full sm:px-4">
        <div className="flex items-center gap-2">
          {user && (
            <Button variant="ghost" size="sm" onClick={onMenu} aria-label="Open menu" className="size-8 p-0 lg:hidden">
              <Menu size={18} />
            </Button>
          )}
          <div className={cn(user && 'lg:hidden')}><Logo to={user ? home : '/'} /></div>
          {user && (
            <button onClick={onPalette} className="hidden min-w-[15rem] items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted sm:flex" aria-label="Open command palette">
              <Search size={16} /> Search workspace
              <span className="ml-auto flex gap-1"><kbd className="kbd">Ctrl</kbd><kbd className="kbd">K</kbd></span>
            </button>
          )}
        </div>
        {!user && (
          <div className="order-last flex w-full items-center gap-5 border-t border-border py-2 text-sm sm:order-none sm:w-auto sm:border-none sm:py-0">
            <NavLink to="/lab" className="rounded text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-primary">Pipeline Lab</NavLink>
            <NavLink to="/project" className="rounded text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-primary">Project</NavLink>
          </div>
        )}
        <div className={cn('flex items-center gap-1 sm:gap-2', user && 'ml-auto')}>
          <ConnectionChip />
          {user ? (
            <>
              <Button variant="ghost" size="sm" onClick={onPalette} aria-label="Search" className="size-8 p-0 sm:hidden"><Search size={17} /></Button>
              <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
                <div className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-primary" aria-hidden>{initials}</div>
                <div className="hidden leading-tight md:block">
                  <p className="max-w-36 truncate text-sm font-medium text-foreground">{user.name}</p>
                  <p className="text-xs capitalize text-muted-foreground">{user.role}</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => { logout(); navigate('/'); }} aria-label="Log out" className="size-8 p-0"><LogOut size={16} /></Button>
            </>
          ) : (
            <>
              <Link to="/login" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Sign in</Link>
              <Link to="/register" className={buttonVariants({ variant: 'primary', size: 'sm' })}>Get started <ArrowUpRight size={13} className="hidden sm:block" /></Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
