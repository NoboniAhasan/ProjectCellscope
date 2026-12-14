import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Microscope } from 'lucide-react';

export function AuthLayout({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <div className="mx-auto grid min-h-[36rem] max-w-5xl items-stretch gap-4 py-3 sm:py-8 lg:grid-cols-[1fr_1fr]">
      <aside className="relative isolate hidden min-h-full overflow-hidden rounded-[1.65rem] border border-border bg-card lg:block">
        <img src="/amber-specimen.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover object-[70%_center] opacity-80" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-8">
          <span className="feature-icon mb-4"><Microscope size={20} /></span>
          <p className="text-3xl font-semibold tracking-tight text-white">CellScope</p>
          <p className="mt-2 text-sm text-white/85">Microscopy analysis workspace</p>
        </div>
      </aside>
      <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }} className="mx-auto w-full max-w-lg">
        {children}
      </motion.div>
    </div>
  );
}
