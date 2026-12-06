const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function format(formatter, value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? formatter.format(date) : 'Date unknown';
}

export const formatDate = (value) => format(dateFormat, value);
export const formatDateTime = (value) => format(dateTimeFormat, value);

export function formatCoords(latitude, longitude, digits = 5) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return 'No coordinates';
  return `${latitude.toFixed(digits)}, ${longitude.toFixed(digits)}`;
}

/** Database ids are UUIDs; show the first block and keep the full value in a title. */
export function shortId(id) {
  const text = String(id ?? '');
  return text.length > 13 ? `${text.slice(0, 8)}…` : text;
}

export const toPercent = (confidence) => Math.round((confidence || 0) * 100);

/** Restates the score in everyday words. Deliberately no low / medium / high bands. */
export function confidencePhrase(confidence) {
  const tenths = Math.round((confidence || 0) * 10);
  if (tenths < 1) return 'Model is less than 1 in 10 sure';
  if (tenths >= 10) return 'Model is more than 9 in 10 sure';
  return `Model is about ${tenths} in 10 sure`;
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
