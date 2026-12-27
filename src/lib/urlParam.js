export function getUrlParam(key) {
  try {
    return new URLSearchParams(window.location.search).get(key);
  } catch (e) {
    return null;
  }
}

export function setUrlParam(key, value) {
  try {
    const u = new URL(window.location.href);
    const cur = u.searchParams.get(key);
    if ((cur || null) === (value || null)) return;
    if (value) u.searchParams.set(key, value);
    else u.searchParams.delete(key);
    window.history.pushState({ p: key }, '', u.pathname + u.search + u.hash);
  } catch (e) {}
}
