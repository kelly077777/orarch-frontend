import { useEffect, useState } from 'react';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://orarch247.fr/api';
const cache = new Map();

function isStored(url) {
  return typeof url === 'string' && /\/orarch\/project_/.test(url);
}

export async function signedUrl(storedUrl) {
  if (!isStored(storedUrl)) return storedUrl;
  const hit = cache.get(storedUrl);
  if (hit && hit.until > Date.now()) return hit.url;
  const token = typeof window !== 'undefined' ? localStorage.getItem('orarch_token') : null;
  const res = await fetch(BASE_URL + '/files/signed?publicId=' + encodeURIComponent(storedUrl), {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  cache.set(storedUrl, { url: data.url, until: Date.now() + 50 * 60 * 1000 });
  return data.url;
}

export async function openFile(storedUrl) {
  if (!storedUrl) return;
  const win = window.open('', '_blank');
  try {
    const url = await signedUrl(storedUrl);
    if (win) win.location.href = url;
    else window.location.href = url;
  } catch (e) {
    if (win) win.close();
    window.notify('You do not have access to this file, or it could not be loaded.');
  }
}

export function SignedImg({ src, ...rest }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (!src) return undefined;
    signedUrl(src).then((u) => { if (alive) setUrl(u); }).catch(() => {});
    return () => { alive = false; };
  }, [src]);
  if (!url) return null;
  return <img src={url} {...rest} />;
}
