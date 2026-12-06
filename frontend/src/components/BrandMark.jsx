export default function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false">
      <rect className="brand-mark-ground" width="32" height="32" rx="8" />
      <path className="brand-mark-edge" d="M11.5 6 6 26M20.5 6 26 26" />
      <path className="brand-mark-lane" d="M16 7v4M16 15v4.5M16 23.5V27" />
    </svg>
  );
}
