import { useEffect, useState } from 'react';

import { useMediaUrl } from './useMediaUrl';

export function useImage(src?: string): HTMLImageElement | null {
  const url = useMediaUrl(src)?.url;
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!url) {
      setImg(null);
      return;
    }
    const i = new Image();
    i.onload = () => setImg(i);
    i.onerror = () => setImg(null);
    i.src = url;
    return () => {
      i.onload = null;
      i.onerror = null;
    };
  }, [url]);
  return img;
}
