import { ScanEye } from 'lucide-react';
import { Link } from 'react-router-dom';

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground" aria-hidden>
      <ScanEye size={Math.round(size * 0.65)} strokeWidth={1.8} />
    </span>
  );
}

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="group inline-flex shrink-0 items-center gap-2.5 rounded-md">
      <span className="transition-transform duration-300 group-hover:rotate-6"><LogoMark /></span>
      <span className="font-display text-lg font-semibold tracking-tight text-foreground">CellScope</span>
    </Link>
  );
}
