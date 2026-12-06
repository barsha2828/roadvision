import RoadObject from '../road/RoadObject';

/** One cone per upload batch group: cones stand up as real frames finish uploading. */
export default function UploadCones({ done, total }) {
  const cones = 8;
  const standing = total ? Math.min(cones, Math.round((done / total) * cones)) : 0;
  return (
    <div className="upload-cones" aria-hidden="true">
      {Array.from({ length: cones }, (_, i) => (
        <span key={i} className={`cone-standing ${i < standing ? '' : 'is-down'}`}>
          <RoadObject name="cone" size="md" />
        </span>
      ))}
    </div>
  );
}
