import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#09090b',
          border: '8px solid #d97706',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: '9999px',
            border: '6px solid #d97706',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 8,
          }}
        >
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: '9999px',
              background: '#dc2626',
            }}
          />
        </div>
        <div
          style={{
            color: '#f4f4f5',
            fontSize: 34,
            fontWeight: 800,
            letterSpacing: 5,
          }}
        >
          LOBO
        </div>
      </div>
    ),
    { ...size }
  );
}
