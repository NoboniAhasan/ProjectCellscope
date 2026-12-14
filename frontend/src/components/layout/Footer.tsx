import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LogoMark } from './Logo';

export function Footer() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-[82rem] flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6">
        <Link to="/project" className="inline-flex items-center gap-2 rounded font-medium text-foreground hover:text-primary">
          <LogoMark size={23} /> CellScope · Software Engineering Lab
        </Link>
        <p className="flex items-start gap-2">
          <ShieldCheck size={16} className="shrink-0 text-primary" />
          <span>For educational and research use. Not for medical diagnosis. Detected objects are candidate cells.</span>
        </p>
      </div>
    </footer>
  );
}
