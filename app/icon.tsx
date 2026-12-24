import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const size = { width: 512, height: 512 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#09090b',
          border: '18px solid #272730',
          boxSizing: 'border-box',
          position: 'relative',
        }}
      >
        <div
          style={{
            width: 340,
            height: 340,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            border: '6px solid #d97706',
            background: '#111115',
            padding: 24,
          }}
        >
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: '9999px',
              border: '12px solid #d97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 20,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '9999px',
                background: '#dc2626',
              }}
            />
          </div>
          <div
            style={{
              color: '#f4f4f5',
              fontSize: 82,
              fontWeight: 800,
              letterSpacing: 12,
              lineHeight: 1,
            }}
          >
            LOBO
          </div>
          <div
            style={{
              color: '#d97706',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 6,
              marginTop: 10,
            }}
          >
            TAJNE AKTA
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
