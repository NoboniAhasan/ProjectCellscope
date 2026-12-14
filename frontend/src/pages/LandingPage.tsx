import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, Bot, GitBranch, Pause, Play, ScanLine, SlidersHorizontal, UsersRound, Workflow } from 'lucide-react';
import { HeroScope } from '../components/landing/HeroScope';
import { buttonVariants } from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import { homeFor } from '../routes/ProtectedRoute';

const FEATURES = [
  { icon: Workflow, title: 'Pipeline Lab', text: 'Inspect the nine processing stages and tune parameters on sample images.', to: '/lab', style: 'bg-[#d0d8ad]' },
  { icon: ScanLine, title: 'Segmentation review', text: 'Inspect candidate-cell outlines and see why possible merges, debris, and edge-cut cells were flagged.', style: 'bg-[#e9c19e]' },
  { icon: SlidersHorizontal, title: 'Interactive viewer', text: 'Zoom, pan, and select a candidate cell to see its measurements.', style: 'bg-[#cedcd3]' },
  { icon: GitBranch, title: 'Versioned corrections', text: 'Save corrections as a new version and compare runs side by side.', style: 'bg-[#dfd4e8]' },
  { icon: UsersRound, title: 'Reviewer workflow', text: 'Send a run to a reviewer for object-level comments and suggested changes.', style: 'bg-[#e5d6aa]' },
  { icon: Bot, title: 'Bilingual guide', text: 'Ask about analysis metrics or warnings in English or বাংলা.', style: 'bg-[#d7dacc]' },
];

const WORKFLOW = [
  { title: 'Upload a specimen', text: 'Add a microscopy image to an experiment.' },
  { title: 'Run the pipeline', text: 'Choose a preset and inspect the intermediate images.' },
  { title: 'Refine detections', text: 'Measure candidate cells and save corrections as a new run.' },
  { title: 'Review and export', text: 'Collect feedback and export results for your research.' },
];

const METRICS = [
  { value: '09', label: 'Processing stages', tone: 'bg-[#dfbf97]' },
  { value: '03', label: 'Export formats', tone: 'bg-[#e7cfad]' },
  { value: '02', label: 'Guide languages', tone: 'bg-[#edd7bf]' },
];

const entrance = { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const };

export default function LandingPage() {
  const { user } = useAuth();
  const reduced = useReducedMotion();
  const [metricIndex, setMetricIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const metric = METRICS[metricIndex];
  const workspace = user ? homeFor(user.role) : '/register';

  return (
    <div>
      <section aria-labelledby="landing-title" className="relative grid grid-cols-1 gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,21%)]">
        <div className="landing-specimen relative isolate flex min-h-[32rem] items-end overflow-hidden rounded-[1.65rem] bg-[#a96d30] p-2.5 sm:min-h-[34rem] sm:p-4 lg:min-h-[clamp(37rem,calc(100svh-7rem),54rem)]">
          <img src="/amber-specimen.webp" alt="" width={1600} height={1067} style={{ animationPlayState: paused ? 'paused' : 'running' }} className="specimen-drift absolute inset-0 -z-20 size-full object-cover object-[62%_center]" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-[#3b1b0980] via-transparent to-transparent" aria-hidden />
          {!reduced && (
            <button type="button" aria-label={paused ? 'Play background motion' : 'Pause background motion'}
              onClick={() => setPaused((value) => !value)}
              className="round-action absolute right-3 top-3 bg-background/90 text-foreground hover:bg-background sm:right-4 sm:top-4">
              {paused ? <Play size={17} /> : <Pause size={17} />}
            </button>
          )}
          <motion.div initial={reduced ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={entrance}
            className="w-full max-w-[36rem] rounded-[1.25rem] bg-background p-5 sm:p-8 lg:p-9">
            <h1 id="landing-title" className="text-[clamp(2.7rem,5.6vw,5.15rem)] font-medium leading-[0.98] tracking-[-0.077em]">
              From specimen <span className="block">to evidence.</span>
            </h1>
            <p className="mt-4 max-w-[38ch] text-sm leading-6 text-muted-foreground sm:mt-6 sm:text-base">
              Detect, measure, and review candidate cells in one microscopy workspace.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to={workspace} className={buttonVariants({ variant: 'primary', size: 'lg', className: 'rounded-full' })}>
                {user ? 'Open workspace' : 'Get started'} <ArrowUpRight size={16} />
              </Link>
              <a href="#workflow" aria-label="See how it works" className="round-action border border-border bg-background text-foreground hover:bg-muted"><ArrowDown size={18} /></a>
            </div>
          </motion.div>
        </div>

        <motion.div initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...entrance, delay: 0.12 }}
          className="grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-1 lg:grid-rows-[1fr_0.96fr_1.08fr]">
          <div className={`relative flex min-h-36 flex-col items-center justify-center overflow-hidden rounded-[1.65rem] px-3 pb-10 pt-4 text-center text-[#251a13] transition-colors duration-500 ${metric.tone}`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={metric.label} aria-live="polite" initial={reduced ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <p className="text-[clamp(2.85rem,5vw,5.8rem)] font-medium leading-none tracking-[-0.09em]">{metric.value}</p>
                <p className="mt-1.5 text-xs font-medium sm:text-sm">{metric.label}</p>
              </motion.div>
            </AnimatePresence>
            <div className="absolute inset-x-0 bottom-2.5 flex justify-center gap-0.5" role="group" aria-label="Workspace metrics">
              {METRICS.map(({ label }, index) => (
                <button type="button" key={label} aria-label={label} aria-pressed={index === metricIndex} onClick={() => setMetricIndex(index)}
                  className="group grid size-6 place-items-center rounded-full">
                  <span className={`size-1.5 rounded-full transition-colors group-hover:bg-[#251a13] ${index === metricIndex ? 'bg-[#251a13]' : 'bg-[#251a13]/35'}`} />
                </button>
              ))}
            </div>
          </div>
          <a href="#field-preview" className="group relative isolate flex min-h-36 flex-col justify-between overflow-hidden rounded-[1.65rem] bg-[#273b24] p-3.5 text-white sm:p-5">
            <img src="/microscopy-field.webp" alt="" width={1280} height={960} className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 -z-10 bg-gradient-to-b from-black/75 via-black/20 to-black/40" aria-hidden />
            <span className="max-w-[11ch] text-base font-medium leading-[1.1] tracking-tight sm:text-xl">Explore a specimen</span>
            <span className="round-action self-end bg-white text-[#172116] group-hover:rotate-12"><ArrowDown size={17} /></span>
          </a>
          <Link to="/lab" className="group col-span-2 flex min-h-32 flex-col justify-between gap-3 rounded-[1.65rem] bg-[#a8c9b0] p-4 text-[#14221a] transition-colors hover:bg-[#b8d4bf] sm:col-span-1 sm:p-5">
            <span className="max-w-[16ch] text-xl font-medium leading-[1.08] tracking-[-0.045em] lg:text-2xl">See how the analysis works.</span>
            <span className="flex items-center justify-between gap-2 text-sm font-medium">Pipeline Lab <span className="round-action bg-[#18261d] text-white group-hover:rotate-12"><ArrowUpRight size={17} /></span></span>
          </Link>
        </motion.div>
      </section>

      <section id="workflow" className="scroll-mt-28 px-1 py-16 sm:px-6 sm:py-24 lg:px-10">
        <h2 className="max-w-[25ch] text-[clamp(2.3rem,5.1vw,5rem)] font-medium leading-[1.05] tracking-[-0.07em]">
          Examine each step from raw image to reviewed result.
        </h2>
        <ol className="mt-9 grid gap-4 border-t border-border sm:grid-cols-2 lg:mt-12 lg:grid-cols-4">
          {WORKFLOW.map(({ title, text }, index) => (
            <li key={title} className="py-4 sm:py-6">
              <span aria-hidden className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-1 max-w-[31ch] text-sm leading-6 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="field-preview" className="grid scroll-mt-28 items-center gap-8 rounded-[1.65rem] bg-[#d9dfc8] p-5 sm:p-9 lg:grid-cols-[0.78fr_1fr] lg:gap-16 lg:p-14">
        <div>
          <h2 className="max-w-[11ch] text-[clamp(2.4rem,5vw,4.75rem)] font-medium leading-[1.03] tracking-[-0.07em]">A closer look</h2>
          <p className="mt-4 max-w-[35ch] text-base leading-7 text-[#374134]">Switch between a synthetic micrograph and an illustrative candidate-cell overlay.</p>
          <Link to="/lab" className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#384634]/40 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-white/40">Try Pipeline Lab <ArrowUpRight size={16} /></Link>
        </div>
        <div className="min-w-0"><HeroScope /></div>
      </section>

      <section id="capabilities" className="scroll-mt-28 px-1 py-16 sm:px-6 sm:py-24 lg:px-10">
        <h2 className="text-[clamp(2.3rem,5vw,4.5rem)] font-medium tracking-[-0.07em]">Inside the workspace</h2>
        <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text, to, style }) => (
            <motion.article key={title} initial={reduced ? false : { opacity: 0.7, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }}
              transition={{ ...entrance, duration: 0.4 }} className={`group flex min-h-48 flex-col rounded-[1.5rem] p-5 text-[#1e221c] sm:p-7 ${style}`}>
              <Icon size={22} strokeWidth={1.6} />
              <h3 className="mt-6 text-xl font-semibold">{title}</h3>
              <p className="mt-1 text-sm leading-6">{text}</p>
              {to && <Link to={to} className="mt-3 inline-flex w-fit items-center gap-2 text-sm font-medium underline underline-offset-4">Open the lab <ArrowRight size={14} /></Link>}
            </motion.article>
          ))}
        </div>
      </section>
    </div>
  );
}
