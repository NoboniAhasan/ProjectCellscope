import { useMediaUrl } from '../../hooks/useMediaUrl';
import { useEffect, useMemo, useState } from 'react';
import type { AnalysisParameters } from '../../types';
import { loadGray, type GrayImage } from '../../lib/imaging/imageStats';
import { runPipeline, type PipelineMeta, type PipelineResult } from '../../lib/imaging/pipeline';

/** Loads an image and (debounced) re-runs the full pipeline whenever the parameters change. */
export function usePipeline(src: string | undefined, params: AnalysisParameters, meta?: PipelineMeta) {
  const image = useMediaUrl(src);
  const imageUrl = image?.url;
  const [gray, setGray] = useState<GrayImage | null>(null);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setResult(null);
    if (!imageUrl) {
      setGray(null);
      return;
    }
    let cancelled = false;
    setBusy(true);
    setError(null);
    loadGray(imageUrl, 640)
      .then((g) => !cancelled && setGray(g))
      .catch((e: Error) => {
        if (!cancelled) {
          setError(e.message);
          setBusy(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  const key = useMemo(() => JSON.stringify([params, meta]), [params, meta]);
  useEffect(() => {
    if (!gray) return;
    setBusy(true);
    const t = setTimeout(() => {
      try {
        setResult(runPipeline(gray, params, meta));
        setError(null);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }, 90);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gray, key]);

  return { result, busy: busy || (!!src && !image), error: image?.error ?? error, gray };
}
