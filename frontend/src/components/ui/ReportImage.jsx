import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

/** A report photo that degrades to a labelled placeholder when the file is missing. */
export default function ReportImage({ src, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <span className={`image-missing ${className}`} role="img" aria-label="Photo not available">
        <ImageOff size={20} aria-hidden="true" />
      </span>
    );
  }
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}
