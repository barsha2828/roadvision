// Turns errors thrown by services/api.js into plain-language messages. The API layer throws the
// raw response body when there is one, which for FastAPI is `{"detail": ...}`.
function readDetail(message = '') {
  const text = String(message).trim();
  if (!text || text.startsWith('<')) return '';
  if (!text.startsWith('{')) return text.slice(0, 240);
  try {
    const { detail } = JSON.parse(text);
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map((item) => item.msg).filter(Boolean).join('. ');
  } catch {
    // Not JSON after all.
  }
  return '';
}

export function isNetworkError(error) {
  return error instanceof TypeError && error.status === undefined;
}

/** For screens that failed to fetch the report list. */
export function describeLoadError(error) {
  return {
    title: "Reports didn't load",
    message: isNetworkError(error)
      ? "Can't reach the server. Check your internet connection, then try again."
      : error?.status
        ? `The server replied with error ${error.status}. Try again in a moment.`
        : 'Try again in a moment.',
  };
}

export function describeError(error, fallbackTitle = 'Something went wrong') {
  if (isNetworkError(error)) {
    return {
      title: "Can't reach the server",
      message: 'Check your internet connection, then try again.',
    };
  }
  const status = error?.status;
  const detail = readDetail(error?.message);
  const titles = {
    403: 'Not allowed on this server',
    404: 'Not found on the server',
    413: 'The photo is too large',
    415: "The server couldn't read this photo",
    422: "The server didn't accept these details",
    503: 'Service unavailable right now',
  };
  return {
    title: titles[status] || fallbackTitle,
    message: detail || (status ? `The server replied with error ${status}.` : 'Please try again.'),
  };
}
