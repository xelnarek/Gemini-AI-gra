export type SelfieFilter = 'prl' | 'cctv' | 'vhs' | 'polaroid';

export const MAX_AVATAR_BYTES = 6 * 1024;

export function estimateDataUrlBytes(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(idx + 1);
  return Math.floor((b64.length * 3) / 4);
}

export function createSvgAvatarDataUrl(nick: string, accentHex = '#d97706'): string {
  const clean = (nick || '?').trim().toUpperCase();
  const parts = clean.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`
      : clean.slice(0, 2);

  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) % 360;
  }
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#d97706';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="#121216"/>
    <circle cx="40" cy="40" r="34" fill="none" stroke="${safeAccent}" stroke-width="2" stroke-dasharray="6 4"/>
    <path d="M18 72c2-15 11-22 22-22s20 7 22 22" fill="#1f1f26" stroke="${safeAccent}" stroke-width="1.5"/>
    <circle cx="40" cy="31" r="14" fill="#1f1f26" stroke="${safeAccent}" stroke-width="1.5"/>
    <text x="40" y="36" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="13" fill="#f4f4f5">${initials}</text>
    <text x="40" y="76" text-anchor="middle" font-family="monospace" font-size="6" fill="${safeAccent}">#${String(hash).padStart(3, '0')}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function captureFilteredSelfie(
  video: HTMLVideoElement,
  filter: SelfieFilter
): { ok: true; dataUrl: string; bytes: number } | { ok: false; error: string } {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, error: 'Brak wsparcia Canvas.' };

  const vw = video.videoWidth || size;
  const vh = video.videoHeight || size;
  const side = Math.min(vw, vh);
  const sx = (vw - side) / 2;
  const sy = (vh - side) / 2;

  ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (filter === 'prl') {
      const c = Math.min(255, Math.max(0, (lum - 128) * 1.35 + 128));
      d[i] = c;
      d[i + 1] = c * 0.96;
      d[i + 2] = c * 0.88;
    } else if (filter === 'cctv') {
      const scan = ((i / 4 / size) | 0) % 2 === 0 ? 0.84 : 1.05;
      d[i] = lum * 0.28 * scan;
      d[i + 1] = Math.min(255, lum * 1.05 * scan);
      d[i + 2] = lum * 0.45 * scan;
    } else if (filter === 'vhs') {
      d[i] = Math.min(255, r * 1.15);
      d[i + 1] = g * 0.85;
      d[i + 2] = Math.min(255, b * 1.18);
    } else {
      d[i] = Math.min(255, r * 1.08 + 10);
      d[i + 1] = Math.min(255, g * 1.0 + 4);
      d[i + 2] = Math.max(0, b * 0.82 - 4);
    }
  }
  ctx.putImageData(img, 0, 0);

  if (filter === 'cctv') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(9, 9, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f4f5';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('REC', 14, 11);
  }

  let dataUrl = canvas.toDataURL('image/jpeg', 0.5);
  let bytes = estimateDataUrlBytes(dataUrl);
  if (bytes > MAX_AVATAR_BYTES) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.35);
    bytes = estimateDataUrlBytes(dataUrl);
  }
  if (bytes > MAX_AVATAR_BYTES) {
    return { ok: false, error: `Zdjęcie przekracza 6 KB (${(bytes / 1024).toFixed(1)} KB). Spróbuj innego filtra.` };
  }
  return { ok: true, dataUrl, bytes };
}
