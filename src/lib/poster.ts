import { getIntensityMeta, getThemeMeta } from './constants';
import type { FinaleResponse, ThemeSlug } from '@/src/types/game';

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let linesDrawn = 0;
  let currY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      linesDrawn++;
      if (linesDrawn >= maxLines) {
        const truncated = `${line.slice(0, Math.max(1, line.length - 1))}…`;
        ctx.fillText(truncated, x, currY);
        return currY + lineHeight;
      }
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

export async function generateFinalePosterPng(
  finale: FinaleResponse,
  themeSlug: ThemeSlug
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback gracefully
    }
  }

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Brak wsparcia Canvas.');

  const theme = getThemeMeta(themeSlug);

  // Dark OLED gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, theme.bgHex);
  grad.addColorStop(0.55, '#0b0b0f');
  grad.addColorStop(1, '#09090b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle spotlight ellipse
  const radial = ctx.createRadialGradient(540, 380, 60, 540, 380, 680);
  radial.addColorStop(0, `${theme.accentHex}2a`);
  radial.addColorStop(1, 'rgba(9,9,11,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // Subtle film grain specks
  for (let i = 0; i < 3600; i++) {
    const gx = Math.random() * width;
    const gy = Math.random() * height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Outer dossier frame
  ctx.strokeStyle = theme.accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(76, 76, width - 152, height - 152);

  // Top header
  ctx.fillStyle = theme.accentHex;
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('LOBO GAME  /  RAPORT KOŃCOWY', 112, 160);

  const intensityMeta = getIntensityMeta(finale.intensity ?? 3);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillText(`KLIMAT: ${theme.label.toUpperCase()}  ·  POZIOM ${intensityMeta.level}/4: ${intensityMeta.label}`, 112, 208);

  // Divider
  ctx.fillStyle = theme.accentHex;
  ctx.fillRect(112, 240, width - 224, 3);

  // Title
  ctx.fillStyle = '#f4f4f5';
  ctx.font = '700 76px "Oswald", sans-serif';
  let y = drawWrappedText(ctx, finale.caseTitle.toUpperCase(), 112, 340, width - 224, 88, 3);

  // Outcome line
  y += 28;
  ctx.fillStyle = finale.won ? theme.accentHex : '#ef4444';
  ctx.font = '700 42px "Oswald", sans-serif';
  ctx.fillText(finale.won ? 'SPRAWA ROZWIĄZANA' : 'SPRAWCA UCIEKŁ', 112, y);

  // Score panel
  y += 56;
  ctx.fillStyle = '#131318';
  ctx.fillRect(112, y, width - 224, 210);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(112, y, width - 224, 210);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillText('WYNIK ŚLEDCZY', 152, y + 60);
  ctx.fillStyle = theme.accentHex;
  ctx.font = '700 96px "Oswald", sans-serif';
  ctx.fillText(`${finale.score} PKT`, 152, y + 162);

  ctx.fillStyle = '#e4e4e7';
  ctx.font = '600 32px "Inter", sans-serif';
  drawWrappedText(ctx, finale.rankTitle, 560, y + 105, 360, 42, 2);

  // Truth dossier section
  y += 280;
  ctx.fillStyle = theme.accentHex;
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText('USTALENIA:', 112, y);
  y += 52;

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText('WINNY:', 112, y);
  ctx.fillStyle = '#f4f4f5';
  ctx.font = '700 40px "Oswald", sans-serif';
  y = drawWrappedText(ctx, finale.culpritName, 250, y, width - 360, 48, 2);

  y += 24;
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText('MOTYW:', 112, y);
  ctx.fillStyle = '#e4e4e7';
  ctx.font = '500 32px "Inter", sans-serif';
  y = drawWrappedText(ctx, finale.motive, 250, y, width - 360, 42, 2);

  y += 24;
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText('METODA:', 112, y);
  ctx.fillStyle = '#e4e4e7';
  ctx.font = '500 32px "Inter", sans-serif';
  y = drawWrappedText(ctx, finale.method, 250, y, width - 360, 42, 2);

  y += 38;
  ctx.fillStyle = '#d4d4d8';
  ctx.font = '400 30px "Inter", sans-serif';
  y = drawWrappedText(ctx, finale.truthSummary, 112, y, width - 224, 44, 5);

  if (finale.awards.length > 0) {
    y += 40;
    ctx.fillStyle = theme.accentHex;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('TYTUŁY EKIPY:', 112, y);
    y += 48;
    for (const award of finale.awards.slice(0, 5)) {
      ctx.fillStyle = '#f4f4f5';
      ctx.font = '600 28px "Inter", sans-serif';
      const line = `${award.nick} — ${award.titleAward} (${award.points} pkt)`;
      y = drawWrappedText(ctx, line, 112, y, width - 224, 38, 2);
    }
  }

  // Big diagonal SVG-like stamp "ZAMKNIĘTO"
  ctx.save();
  ctx.translate(680, 1520);
  ctx.rotate(-0.18);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.strokeRect(-260, -76, 520, 152);
  ctx.strokeStyle = 'rgba(220,38,38,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-244, -60, 488, 120);
  ctx.fillStyle = '#dc2626';
  ctx.font = '700 84px "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZAMKNIĘTO', 0, 28);
  ctx.restore();

  // Footer
  ctx.fillStyle = '#71717a';
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText('ARCHIWUM LOBO GAME  ·  TAJNE AKTA', 112, 1800);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('Nie udało się wygenerować PNG.'));
      else resolve(blob);
    }, 'image/png');
  });
}
