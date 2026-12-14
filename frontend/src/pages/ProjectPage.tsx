import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, ExternalLink, Quote, Workflow } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { Segmented } from '../components/ui/Segmented';
import { ArchitectureMap } from '../features/project/ArchitectureMap';
import { RoadmapView } from '../features/project/RoadmapView';
import {
  COLLAB_FLOW, COMPARISON, DIFFERENTIATORS, EVIDENCE, IMPLEMENTATION, PIPELINE_TECH, PROBLEMS, PROJECT,
  READINESS, REFERENCES, RISKS, TEAM, TECH_STACK,
} from '../data/project';
import { MEASUREMENT_FORMULAS, STAGES } from '../lib/pipelineInfo';
import { cn } from '../lib/cn';

type Tab = 'overview' | 'pipeline' | 'architecture' | 'roadmap' | 'team';

export default function ProjectPage() {
  const [tab, setTab] = useState<Tab>('overview');
  return (
    <div className="space-y-8">
      <div className="page-heading" data-tone="sage" data-image="fluorescence">
        <div className="mb-3 flex flex-wrap gap-2">
          <Badge tone="cyan" icon={<BookOpen className="h-3 w-3" />}>Project hub</Badge>
          <Badge tone="slate">{PROJECT.course}</Badge>
          <Badge tone="violet">{PROJECT.team}</Badge>
        </div>
        <h1 className="max-w-4xl font-display text-3xl font-bold leading-tight sm:text-5xl">
          Cell<span className="gradient-text">Scope</span> — from proposal to product
        </h1>
        <p className="mt-4 max-w-3xl text-muted-foreground">{PROJECT.statement}</p>
      </div>

      <div className="overflow-x-auto pb-1">
        <Segmented
          id="project-tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Problem & vision' },
            { value: 'pipeline', label: 'Pipeline' },
            { value: 'architecture', label: 'Architecture' },
            { value: 'roadmap', label: 'Roadmap' },
            { value: 'team', label: 'Team & references' },
          ]}
        />
      </div>

      <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        {tab === 'overview' && <Overview />}
        {tab === 'pipeline' && <PipelineTab />}
        {tab === 'architecture' && <ArchitectureTab />}
        {tab === 'roadmap' && <RoadmapTab />}
        {tab === 'team' && <TeamTab />}
      </motion.div>
    </div>
  );
}

function H({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-display text-2xl font-semibold">{children}</h2>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

function Overview() {
  return (
    <div className="space-y-12">
      <section>
        <H sub="The five-step workflow from the proposal">What CellScope does</H>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          {PROJECT.workflow.map((w, i) => (
            <GlassCard key={w} className="p-4 text-center">
              <p className="font-mono text-xs text-muted-foreground">0{i + 1}</p>
              <p className="mt-1 font-display text-lg font-semibold gradient-text">{w}</p>
            </GlassCard>
          ))}
        </div>
        <ul className="mt-5 flex flex-wrap gap-2">
          {PROJECT.capabilities.map((c) => <li key={c}><Badge tone="cyan" className="!px-3 !py-1 !text-xs">{c}</Badge></li>)}
        </ul>
      </section>

      <section>
        <H sub="“Microscopy image analysis involves complex processing decisions, possible segmentation errors, result inspection and the need to manage experimental data consistently.”">What problem are we addressing?</H>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROBLEMS.map((p, i) => (
            <GlassCard key={p.title} className="p-5">
              <span className="font-mono text-xs text-cyan-800">0{i + 1}</span>
              <h3 className="mt-1 font-display text-lg font-semibold">{p.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{p.text}</p>
            </GlassCard>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {EVIDENCE.map((e) => (
            <GlassCard key={e.title} className="p-6" spotlight={false}>
              <Quote className="mb-2 h-5 w-5 text-violet-800" />
              <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-800">Evidence — {e.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-foreground/85">{e.text}</p>
              <p className="mt-3 text-xs text-muted-foreground">{e.cite}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      <section>
        <H sub="Existing tools: ImageJ / Fiji and CellProfiler">How CellScope is different</H>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <GlassCard className="overflow-x-auto" spotlight={false}>
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr><th className="px-5 py-3">Capability</th><th className="px-3 py-3">Existing tools</th><th className="px-3 py-3">CellScope</th></tr>
              </thead>
              <tbody>
                {COMPARISON.map((r) => (
                  <tr key={r.capability} className={cn('border-t border-border', r.focus && 'bg-cyan-400/[0.06]')}>
                    <td className="px-5 py-3 font-medium text-foreground">{r.capability}</td>
                    <td className="px-3 py-3 text-muted-foreground">{r.existing}</td>
                    <td className="px-3 py-3"><span className={cn('font-medium', r.focus ? 'text-cyan-800' : 'text-foreground/85')}>{r.ours}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>
          <GlassCard className="p-6" spotlight={false}>
            <h3 className="mb-3 font-display text-lg font-semibold">Proposed differentiation</h3>
            <ul className="space-y-2.5">
              {DIFFERENTIATORS.map((d) => (
                <li key={d} className="flex gap-2.5 text-sm text-foreground/85"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />{d}</li>
              ))}
            </ul>
          </GlassCard>
        </div>
      </section>
    </div>
  );
}

function PipelineTab() {
  return (
    <div className="space-y-10">
      <section>
        <H sub="Input → Validation → Grayscale → Gaussian blur → Thresholding → Morphology → Watershed → Object filtering → Measurements → annotated image + measurement table">Image-processing pipeline</H>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-9">
          {STAGES.map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <GlassCard className="h-full p-3.5">
                <p className="font-display text-xl font-bold text-foreground">{s.num}</p>
                <p className="mt-1 text-[13px] font-medium leading-tight text-foreground">{s.short}</p>
                <p className="mt-1.5 text-[10px] text-muted-foreground">{s.tech}</p>
              </GlassCard>
            </motion.div>
          ))}
        </div>
        <Link to="/lab" className="mt-6 inline-block"><Button variant="primary" icon={<Workflow className="h-4 w-4" />}>Explore every step in the Pipeline Lab</Button></Link>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section>
          <H>Technology mapping</H>
          <GlassCard className="overflow-hidden" spotlight={false}>
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-5 py-3">Pipeline step</th><th className="px-3 py-3">Technology</th></tr></thead>
              <tbody>{PIPELINE_TECH.map(([a, b]) => <tr key={a} className="border-t border-border"><td className="px-5 py-2.5 text-foreground">{a}</td><td className="px-3 py-2.5 text-cyan-800">{b}</td></tr>)}</tbody>
            </table>
          </GlassCard>
        </section>
        <section>
          <H>Four measurements</H>
          <div className="space-y-3">
            {MEASUREMENT_FORMULAS.map((f) => (
              <GlassCard key={f.name} className="p-5" spotlight={false}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{f.name}</p>
                <p className="mt-1 font-mono text-base text-cyan-800">{f.formula}</p>
                <p className="text-xs text-muted-foreground">{f.note}</p>
              </GlassCard>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function ArchitectureTab() {
  return (
    <div className="space-y-12">
      <section>
        <H sub="Click any block. Frontend → REST → Backend → Database / CV engine / AI service">System architecture</H>
        <ArchitectureMap />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section>
          <H>Technology stack</H>
          <GlassCard className="overflow-hidden" spotlight={false}>
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-5 py-3">Layer</th><th className="px-3 py-3">Technology</th><th className="hidden px-3 py-3 sm:table-cell">Purpose</th></tr></thead>
              <tbody>{TECH_STACK.map((r) => <tr key={r.layer} className="border-t border-border"><td className="px-5 py-2.5 font-medium text-foreground">{r.layer}</td><td className="px-3 py-2.5 text-cyan-800">{r.tech}</td><td className="hidden px-3 py-2.5 text-muted-foreground sm:table-cell">{r.purpose}</td></tr>)}</tbody>
            </table>
          </GlassCard>
        </section>
        <section>
          <H>Research management &amp; collaboration</H>
          <GlassCard className="p-6" spotlight={false}>
            <ol className="space-y-3">
              {COLLAB_FLOW.map((s, i) => (
                <li key={s} className="flex gap-3 text-sm text-foreground/85">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 text-xs font-bold text-foreground">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-border pt-4 text-xs">
              {IMPLEMENTATION.map((r) => <p key={r.feature} className="flex justify-between gap-2"><span className="text-muted-foreground">{r.feature}</span><span className="text-right text-cyan-800">{r.tech}</span></p>)}
            </div>
          </GlassCard>
        </section>
      </div>

      <section>
        <H sub="How each workspace feature connects to the backend">Frontend ⇄ backend readiness</H>
        <GlassCard className="overflow-x-auto" spotlight={false}>
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-5 py-3">Feature</th><th className="px-3 py-3">Frontend (done)</th><th className="px-3 py-3">Backend</th></tr></thead>
            <tbody>
              {READINESS.map((r) => (
                <tr key={r.feature} className="border-t border-border">
                  <td className="px-5 py-3 font-medium text-foreground">{r.feature}</td>
                  <td className="px-3 py-3 text-emerald-800"><span className="mr-1.5 inline-block"><Check className="inline h-3.5 w-3.5" /></span>{r.ui}</td>
                  <td className="px-3 py-3 text-amber-800">{r.backend}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      </section>
    </div>
  );
}

function RoadmapTab() {
  return (
    <div className="space-y-10">
      <RoadmapView />
      <section>
        <H>Risks &amp; mitigations — and where the UI helps</H>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {RISKS.map((r) => (
            <GlassCard key={r.risk} className="p-5" spotlight={false}>
              <p className="font-display text-lg font-semibold text-foreground">{r.risk}</p>
              <p className="mt-1 text-sm text-muted-foreground">→ {r.fix}</p>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-cyan-800"><ArrowRight className="h-3.5 w-3.5" /> In the app: {r.ui}</p>
            </GlassCard>
          ))}
        </div>
      </section>
    </div>
  );
}

function TeamTab() {
  return (
    <div className="space-y-10">
      <section>
        <H sub={`Faculty advisor: ${PROJECT.advisor}`}>Team roles &amp; responsibilities</H>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEAM.map((m, i) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} whileHover={{ y: -5 }}>
              <GlassCard className="h-full p-5">
                <div className="flex items-center gap-3.5">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${m.color} font-display text-lg font-bold text-foreground shadow-lg`}>{m.name.charAt(0)}</span>
                  <div>
                    <p className="font-display font-semibold text-foreground">{m.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">ID {m.id}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm font-medium text-cyan-800">{m.role}</p>
                <p className="mt-1 text-sm text-muted-foreground">{m.text}</p>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </section>
      <section>
        <H sub="Sample images in this demo are synthetic. Real datasets named below are credited per their licences.">References</H>
        <GlassCard className="p-6" spotlight={false}>
          <ul className="space-y-3">
            {REFERENCES.map((r) => (
              <li key={r.text} className="flex gap-3 text-sm leading-relaxed text-foreground/85">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-300" />
                <span>
                  {r.text}{' '}
                  {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan-800 hover:underline">DOI <ExternalLink className="h-3 w-3" /></a>}
                </span>
              </li>
            ))}
          </ul>
        </GlassCard>
      </section>
    </div>
  );
}
