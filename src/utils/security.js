export function safeHref(raw) {
  if (!raw) return '#';
  const s = String(raw).trim();
  if (!s) return '#';
  if (s.startsWith('#') || s.startsWith('./') || s.startsWith('../') || s.startsWith('/')) return s;
  try {
    const parsed = new URL(s);
    if (['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol)) return s;
  } catch {}
  return '#';
}

export async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(str || '')));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function setCookie(name, value, maxAgeSec = 60 * 60 * 24 * 180) {
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${secure}`;
}

export function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function clearCookie(name) {
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}
