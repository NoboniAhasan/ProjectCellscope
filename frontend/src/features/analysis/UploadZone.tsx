import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ImagePlus, Loader2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { errorMessage } from '../../services/errors';
import { cn } from '../../lib/cn';
import type { ExperimentFile } from '../../types';

const TYPES = ['image/png', 'image/jpeg', 'image/tiff'];
const MAX = 20 * 1024 * 1024;

export function validateFile(f: { type: string; size: number }): string | null {
  if (!TYPES.includes(f.type)) return 'Unsupported file type. Please upload a PNG, JPG or TIFF image.';
  if (f.size > MAX) return 'This file is larger than the 20 MB limit.';
  if (f.size === 0) return 'This file is empty.';
  return null;
}

export function UploadZone({
  experimentId,
  compact,
  onUploaded,
}: {
  experimentId: number;
  compact?: boolean;
  onUploaded?: (f: ExperimentFile) => void;
}) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const upload = useMutation({
    mutationFn: (f: File) => api.uploadImage(experimentId, f),
    onSuccess: (f) => {
      qc.invalidateQueries({ queryKey: ['experiment', experimentId] });
      qc.invalidateQueries({ queryKey: ['experiments'] });
      toast.success(`Uploaded ${f.filename}`);
      onUploaded?.(f);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const handle = (files: FileList | null) => {
    setError('');
    const f = files?.[0];
    if (!f) return;
    const v = validateFile(f);
    if (v) return setError(v);
    upload.mutate(f);
  };

  return (
    <div>
      <motion.div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          handle(e.dataTransfer.files);
        }}
        animate={{ scale: over ? 1.015 : 1 }}
        onClick={() => input.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Upload microscopy image"
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
        className={cn(
          'group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed text-center transition-all duration-300',
          compact ? 'gap-1 px-4 py-5' : 'gap-3 px-6 py-14',
          over
            ? 'border-cyan-300/80 bg-cyan-400/10'
            : 'border-border bg-muted hover:border-cyan-300/50 hover:bg-muted',
        )}
      >
        {upload.isPending ? (
          <>
            <Loader2 className="h-7 w-7 animate-spin text-cyan-800" />
            <p className="text-sm text-foreground/85">Uploading &amp; checking image…</p>
          </>
        ) : compact ? (
          <p className="flex items-center gap-2 text-sm text-foreground/85">
            <ImagePlus className="h-4 w-4 text-cyan-800" /> Add another image
          </p>
        ) : (
          <>
            <motion.div
              animate={{ y: over ? -6 : [0, -5, 0] }}
              transition={over ? {} : { duration: 3, repeat: Infinity }}
              className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/25 to-violet-500/25 text-cyan-800"
            >
              <UploadCloud className="h-8 w-8" />
            </motion.div>
            <div>
              <p className="text-base font-medium text-foreground">Drop a microscopy image here, or click to browse</p>
              <p className="mt-1 text-sm text-muted-foreground">PNG, JPG or TIFF · up to 20 MB</p>
            </div>
          </>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/tiff"
          className="hidden"
          data-testid="file-input"
          onChange={(e) => {
            handle(e.target.files);
            e.target.value = '';
          }}
        />
      </motion.div>
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-800">
          {error}
        </p>
      )}
    </div>
  );
}
