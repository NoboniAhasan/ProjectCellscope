import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FlaskConical, Sparkles } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { PipelineLab } from '../features/pipeline/PipelineLab';
import { FLAG_LAB } from '../features/dashboard/GettingStarted';
import { SAMPLES, SampleSwitcher } from '../features/pipeline/SampleSwitcher';
import { validateFile } from '../features/analysis/UploadZone';
import { useAuth } from '../hooks/useAuth';
import { defaultParameters } from '../lib/presets';
import { generateSampleImage, type SampleKind } from '../lib/imaging/sampleImage';
import type { PipelineMeta } from '../lib/imaging/pipeline';
import type { PresetId } from '../types';

const PRESET_FOR: Record<SampleKind, PresetId> = {
  touching: 'fluorescence',
  fluorescence: 'fluorescence',
  stained: 'dark_stained',
  lowcontrast: 'low_contrast',
};

/** Public playground: see every step of the processing pipeline on a sample or your own image. */
export default function PipelineLabPage() {
  const { user } = useAuth();
  const [sample, setSample] = useState<SampleKind | 'upload'>('touching');
  const [urls, setUrls] = useState<Partial<Record<SampleKind, string>>>({});
  const [upload, setUpload] = useState<{ url: string; meta: PipelineMeta; n: number } | null>(null);
  const [error, setError] = useState('');
  const counter = useRef(0);
  useEffect(() => localStorage.setItem(FLAG_LAB, '1'), []);

  useEffect(() => {
    if (sample === 'upload' || urls[sample]) return;
    const s = SAMPLES.find((x) => x.id === sample)!;
    generateSampleImage(sample, s.seed).then((b) => setUrls((u) => ({ ...u, [sample]: URL.createObjectURL(b) })));
  }, [sample, urls]);

  const onFile = (f: File) => {
    const v = validateFile(f);
    if (v) return setError(v);
    setError('');
    counter.current += 1;
    setUpload({ url: URL.createObjectURL(f), meta: { filename: f.name, fileType: f.type, sizeBytes: f.size }, n: counter.current });
    setSample('upload');
  };

  const imageUrl = sample === 'upload' ? upload?.url : urls[sample];
  const preset: PresetId = sample === 'upload' ? 'fluorescence' : PRESET_FOR[sample];
  const meta: PipelineMeta | undefined = sample === 'upload' ? upload?.meta : { filename: `${sample}-sample.png`, fileType: 'image/png' };

  return (
    <div className="space-y-8">
      <div className="page-heading flex flex-wrap items-end justify-between gap-4" data-tone="clay" data-image="amber">
        <div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-3 flex flex-wrap gap-2">
            <Badge tone="cyan" icon={<FlaskConical className="h-3 w-3" />}>Pipeline Lab</Badge>
            <Badge tone="slate">No account needed</Badge>
          </motion.div>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            Watch an image become <span className="gradient-text">measurements</span>
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Step through all nine stages of the CellScope processing pipeline. Every picture below is produced by the real algorithm — change a setting and the whole chain re-runs.
          </p>
        </div>
        {!user && (
          <Link to="/register">
            <Button variant="primary" icon={<Sparkles className="h-4 w-4" />}>Create a workspace</Button>
          </Link>
        )}
      </div>

      <GlassCard className="surface-sand space-y-3 p-5" spotlight={false}>
        <p className="label !mb-0">Choose an image</p>
        <SampleSwitcher value={sample} onSample={setSample} onFile={onFile} />
        {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      </GlassCard>

      <PipelineLab key={`${sample}-${upload?.n ?? 0}`} imageUrl={imageUrl} meta={meta} initialParams={defaultParameters(preset)} />
    </div>
  );
}
