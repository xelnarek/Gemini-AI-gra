'use client';

import { useRef, useState } from 'react';
import { Camera, RefreshCw } from 'lucide-react';
import {
  captureFilteredSelfie,
  createSvgAvatarDataUrl,
  type SelfieFilter,
} from '@/src/lib/avatar';
import { AVATAR_PALETTE } from '@/src/lib/constants';

interface AvatarStudioProps {
  nick: string;
  color: string;
  avatar: string;
  onChange: (patch: { color?: string; avatar?: string }) => void;
}

const FILTERS: Array<{ id: SelfieFilter; label: string }> = [
  { id: 'prl', label: 'PRL B&W' },
  { id: 'cctv', label: 'CCTV+REC' },
  { id: 'vhs', label: 'VHS' },
  { id: 'polaroid', label: 'Polaroid' },
];

export function AvatarStudio({ nick, color, avatar, onChange }: AvatarStudioProps) {
  const [filter, setFilter] = useState<SelfieFilter>('prl');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [err, setErr] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const previewUrl = avatar || createSvgAvatarDataUrl(nick, color);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const openCamera = async () => {
    setErr('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErr('Przeglądarka nie udostępnia kamery.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      setErr('Brak zgody na kamerę. Zostaje portret SVG.');
    }
  };

  const takeSelfie = () => {
    if (!videoRef.current) return;
    const res = captureFilteredSelfie(videoRef.current, filter);
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    onChange({ avatar: res.dataUrl });
    stopCamera();
  };

  return (
    <div className="space-y-3 border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl}
          alt={nick || 'Awatar gracza'}
          className="h-16 w-16 shrink-0 border border-[var(--border-strong)] bg-[#09090b] object-cover"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {AVATAR_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Kolor ${hex}`}
                onClick={() => onChange({ color: hex, avatar: createSvgAvatarDataUrl(nick, hex) })}
                className={`h-7 w-7 border ${
                  color === hex ? 'border-[var(--ink)] scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={cameraOpen ? stopCamera : () => void openCamera()}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)]"
            >
              <Camera className="h-3.5 w-3.5 text-[var(--accent)]" />
              {cameraOpen ? 'Zamknij kamerę' : 'Selfie (64x64)'}
            </button>
            <button
              type="button"
              onClick={() => onChange({ avatar: createSvgAvatarDataUrl(nick, color) })}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset SVG
            </button>
          </div>
        </div>
      </div>

      {cameraOpen && (
        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <video ref={videoRef} playsInline muted className="h-44 w-full border border-[var(--border)] bg-black object-cover" />
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[40px] px-3 text-xs font-semibold ${
                  filter === f.id
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={takeSelfie}
            className="min-h-[48px] w-full bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)]"
          >
            Zrób zdjęcie z filtrem ({filter.toUpperCase()})
          </button>
        </div>
      )}

      {err && <p className="text-xs text-[#f87171]">{err}</p>}
    </div>
  );
}
