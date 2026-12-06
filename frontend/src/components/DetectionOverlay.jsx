import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getDamageMeta } from '../constants/damageTypes';
import { toPercent } from '../lib/format';
import { DamageMark } from './ui/Damage';

const clamp = (value) => Math.min(1, Math.max(0, value));

/**
 * Photo with detection boxes. The stage takes the photo's own aspect ratio, so the image fills it
 * exactly and percentage-positioned boxes stay aligned at any size, including portrait photos
 * (natural dimensions already reflect EXIF rotation).
 */
export default function DetectionOverlay({
  imageSrc,
  imageSize,
  detections = [],
  highlightedId = null,
  showLabels = true,
  showRejected = true,
  onHoverDetection,
  onSelectDetection,
  size = 'regular',
  children,
}) {
  const [loaded, setLoaded] = useState({ src: null, width: 0, height: 0, failed: false });

  useEffect(() => {
    setLoaded((prev) => (prev.src === imageSrc ? prev : { src: null, width: 0, height: 0, failed: false }));
  }, [imageSrc]);

  const current = loaded.src === imageSrc ? loaded : null;
  const width = current?.width || imageSize?.width;
  const height = current?.height || imageSize?.height;
  const ratio = width && height ? width / height : 4 / 3;

  if (current?.failed || !imageSrc) {
    return (
      <div className="stage-missing">
        <ImageOff size={28} aria-hidden="true" />
        <p>The photo for this report isn't available.</p>
      </div>
    );
  }

  const shown = detections
    .map((detection, index) => ({ detection, number: index + 1 }))
    .filter(({ detection }) => showRejected || detection.verification_status !== 'rejected')
    // Larger boxes first, so smaller ones inside them stay clickable.
    .sort((a, b) => area(b.detection.bbox) - area(a.detection.bbox));

  return (
    <div className={`stage-frame stage-${size}`}>
      <div className="stage" style={{ '--ratio': ratio }}>
        <img
          src={imageSrc}
          alt="Road surface photo"
          onLoad={(e) => setLoaded({ src: imageSrc, width: e.target.naturalWidth, height: e.target.naturalHeight, failed: false })}
          onError={() => setLoaded({ src: imageSrc, width: 0, height: 0, failed: true })}
        />
        {current &&
          shown.map(({ detection, number }) => {
            const [x1, y1, x2, y2] = (detection.bbox || [0, 0, 0, 0]).map(clamp);
            const meta = getDamageMeta(detection.class_code);
            const rejected = detection.verification_status === 'rejected';
            const muted = detection.muted === true;
            const name = detection.class_name || meta.name;
            const description = `Box ${number}: ${name}, ${toPercent(detection.confidence)}% confidence${rejected ? ', rejected' : ''}${muted ? ', below the save level' : ''}`;
            const Box = onSelectDetection ? 'button' : 'div';
            // A label is roughly 9% of the photo's width tall, so short wide photos need more headroom.
            const room = Math.min(0.45, Math.max(0.1, 0.085 * ratio));
            const labelPlace = y1 >= room ? '' : 1 - y2 >= room ? 'label-below' : 'label-inside';
            const classes = [
              'box',
              rejected && 'is-rejected',
              muted && 'is-muted',
              highlightedId === detection.id && 'is-highlighted',
              labelPlace,
              (x1 + x2) / 2 > 0.55 && 'label-right',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <Box
                key={detection.id}
                className={classes}
                style={{
                  left: `${x1 * 100}%`,
                  top: `${y1 * 100}%`,
                  width: `${(x2 - x1) * 100}%`,
                  height: `${(y2 - y1) * 100}%`,
                  '--box': meta.boxColor,
                }}
                {...(onSelectDetection
                  ? { type: 'button', onClick: () => onSelectDetection(detection), 'aria-label': `${description}. ${rejected ? 'Confirm' : 'Reject'} this box` }
                  : { role: 'img', 'aria-label': description })}
                onMouseEnter={() => onHoverDetection?.(detection.id)}
                onMouseLeave={() => onHoverDetection?.(null)}
                onFocus={() => onHoverDetection?.(detection.id)}
                onBlur={() => onHoverDetection?.(null)}
              >
                {showLabels && (
                  <span className="box-label" aria-hidden="true">
                    <DamageMark code={detection.class_code} size={14} onPhoto />
                    <b>{number}</b>
                    <span className="box-label-name">{meta.shortName}</span>
                    <span>{toPercent(detection.confidence)}%</span>
                  </span>
                )}
              </Box>
            );
          })}
        {children}
      </div>
    </div>
  );
}

function area(bbox = [0, 0, 0, 0]) {
  return (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]);
}
