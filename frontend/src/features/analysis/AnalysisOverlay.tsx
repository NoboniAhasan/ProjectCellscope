import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const STEPS = ['Reading image…', 'Smoothing noise…', 'Finding threshold…', 'Separating objects…', 'Measuring candidate cells…'];

export function AnalysisOverlay({ active }: { active: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) return setI(0);
    const t = setInterval(() => setI((x) => Math.min(x + 1, STEPS.length - 1)), 700);
    return () => clearInterval(t);
  }, [active]);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-10 overflow-hidden rounded-[inherit] bg-ink-950/55 backdrop-blur-[2px]"
        >
          <div className="absolute inset-x-0 h-24 animate-scan bg-gradient-to-b from-transparent to-cyan-400/40" />
          <div className="absolute inset-x-0 h-px animate-scan bg-cyan-300 shadow-[0_0_20px_4px_rgba(34,211,238,0.8)]" style={{ marginTop: '6rem' }} />
          <div className="absolute inset-x-0 bottom-5 flex justify-center">
            <div className="image-label flex items-center gap-3 px-5 py-2.5 text-sm text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee]" />
              <AnimatePresence mode="wait">
                <motion.span key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  {STEPS[i]}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
