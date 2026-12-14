import type { ImgHTMLAttributes } from 'react';
import { useMediaUrl } from '../../hooks/useMediaUrl';

export function MediaImage({ src, alt, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const image = useMediaUrl(src);
  return <img {...props} src={image?.url} alt={image?.error ?? alt} />;
}
