// An anonymous, per-device identity. There are no accounts: the server stores only a hash of this token and uses it to keep
// journeys private and to let people delete their own reports. Clearing browser data forgets it.
const KEY = 'roadvision_owner_token';

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  // base64url, 43 characters
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

let memory = null;

export function getOwnerToken() {
  try {
    let token = localStorage.getItem(KEY);
    if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) {
      token = randomToken();
      localStorage.setItem(KEY, token);
    }
    return token;
  } catch {
    // Storage blocked (private mode): the identity lasts for this page only.
    memory = memory || randomToken();
    return memory;
  }
}

export function ownerHeaders(extra = {}) {
  return { ...extra, 'X-Owner-Token': getOwnerToken() };
}
