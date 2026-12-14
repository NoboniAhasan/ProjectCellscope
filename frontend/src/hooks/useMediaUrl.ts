import { useEffect, useState } from 'react';
import { api } from '../services/api';

// Browser images and canvas cannot attach a bearer header. Resolve protected images
// to component-owned object URLs, releasing each URL on navigation or unmount.
export function useMediaUrl(src?: string) {
  const protectedImage = !!src && /^(?:https?:\/\/[^/]+)?\/files\//.test(src);
  const [loaded, setLoaded] = useState<{ src: string; url?: string; error?: string }>();
  useEffect(() => {
    if (!src || !protectedImage) return;
    let cancelled = false;
    let url: string | undefined;
    api.readImage(src).then((blob) => {
      if (!cancelled) {
        url = URL.createObjectURL(blob);
        setLoaded({ src, url });
      }
    }).catch(() => {
      if (!cancelled) setLoaded({ src, error: 'Could not load the image.' });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, protectedImage]);
  return protectedImage ? (loaded?.src === src ? loaded : undefined) : { src, url: src, error: undefined };
}
