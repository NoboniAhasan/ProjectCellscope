import { Link } from 'react-router-dom';
import { Check, Workflow } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { STAGES } from '../../lib/pipelineInfo';
import type { AnalysisRun } from '../../types';

export function PipelineStrip({ run }: { run: AnalysisRun }) {
  const ai = run.outlineProcessing;
  if (ai) {
    const steps = [
      { label: 'Prepare image', ms: ai.imageMs },
      { label: 'Trace candidate outlines', ms: ai.outlineMs },
      { label: 'Calculate polygon geometry', ms: ai.geometryMs },
    ];
    return (
      <div>
        <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><Workflow size={18} /> How this was processed</h3>
        <ol className="grid gap-2 sm:grid-cols-3">
          {steps.map((step) => <li key={step.label} className="rounded-xl border border-border bg-muted px-3 py-2">
            <p className="text-sm font-medium">{step.label}</p><p className="font-mono text-xs text-muted-foreground">{step.ms.toLocaleString()} ms</p>
          </li>)}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">AI outline pass · {ai.provider} · {ai.model}{run.kind === 'corrected' && ' · followed by manual corrections'}</p>
      </div>
    );
  }
  const p = run.pipeline;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Workflow className="h-5 w-5 text-cyan-800" /> How this was processed</h3>
        <Link to={`/experiments/${run.experimentId}/lab?run=${run.id}`}><Button size="sm" variant="primary" icon={<Workflow className="h-3.5 w-3.5" />}>Open in Pipeline Lab</Button></Link>
      </div>
      {p ? (
        <>
          <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
            {STAGES.map((s) => {
              const st = p.stages.find((x) => x.id === s.id);
              return (
                <li key={s.id} className="rounded-xl border border-border bg-muted px-2.5 py-2">
                  <p className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">{s.num}<Check className="h-3 w-3 text-emerald-800" /></p>
                  <p className="mt-0.5 truncate text-[12px] font-medium text-foreground" title={s.title}>{s.short}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{st ? `${st.ms.toFixed(1)} ms` : '—'}</p>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">
            threshold {p.threshold} · {p.components} blobs → {p.regions} regions → {p.kept} kept ({p.rejectedSmall} too small, {p.rejectedLarge} too large) · {p.totalMs.toFixed(0)} ms at {(p.scale * 100).toFixed(0)}% scale
          </p>
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">This analysis was created before pipeline summaries existed. Open it in the Pipeline Lab to inspect every step, or re-run the analysis.</p>
      )}
    </div>
  );
}
