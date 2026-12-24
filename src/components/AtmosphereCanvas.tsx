'use client';

import { Component, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import type { ThemeSlug } from '@/src/types/game';

function NoirBackdropFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
      style={{
        background:
          'radial-gradient(ellipse at 32% 18%, rgba(217,119,6,0.16), transparent 56%), radial-gradient(ellipse at 74% 72%, rgba(185,28,28,0.10), transparent 52%), linear-gradient(180deg, #101014 0%, #09090b 100%)',
      }}
    />
  );
}

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  public state = { hasError: false };

  public static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  public render() {
    if (this.state.hasError) {
      return <NoirBackdropFallback />;
    }
    return this.props.children;
  }
}

const NoirDesk3DClient = dynamic(
  () => import('./NoirDesk3D').then((module) => module.NoirDesk3D),
  {
    ssr: false,
    loading: () => <NoirBackdropFallback />,
  }
);

interface AtmosphereCanvasProps {
  theme: ThemeSlug;
  tension?: number;
  stage?: NoirCameraStage;
  reducedMotion?: boolean;
}

export function AtmosphereCanvas({
  theme,
  tension = 18,
  stage = 'home',
  reducedMotion = false,
}: AtmosphereCanvasProps) {
  return (
    <>
      <SceneErrorBoundary>
        <NoirDesk3DClient
          theme={theme}
          tension={tension}
          stage={stage}
          reducedMotion={reducedMotion}
        />
      </SceneErrorBoundary>
      {/* Measured readability scrim over 3D scene (no backdrop-filter over WebGL) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 38%, rgba(9,9,11,0.12) 0%, rgba(9,9,11,0.52) 66%, rgba(6,6,8,0.82) 100%), linear-gradient(180deg, rgba(9,9,11,0.48) 0%, rgba(9,9,11,0.06) 24%, rgba(9,9,11,0.14) 72%, rgba(9,9,11,0.72) 100%)',
        }}
      />
    </>
  );
}
