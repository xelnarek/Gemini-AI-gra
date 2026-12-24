'use client';

interface SceneProps {
  accent: string;
}

export function HotelScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Art-deco hallway perspective */}
      <polygon points="0,0 76,72 76,216 0,288" fill="#140c0f" stroke={accent} strokeOpacity="0.26" strokeWidth="1" />
      <polygon points="240,0 164,72 164,216 240,288" fill="#140c0f" stroke={accent} strokeOpacity="0.26" strokeWidth="1" />
      {/* Deep corridor vanishing floor */}
      <polygon points="76,216 164,216 240,288 0,288" fill="#220b11" />
      <line x1="100" y1="216" x2="54" y2="288" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
      <line x1="140" y1="216" x2="186" y2="288" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
      {/* End-of-hall door 404 */}
      <rect x="92" y="90" width="56" height="126" fill="#090708" stroke={accent} strokeOpacity="0.72" strokeWidth="1.5" />
      <path d="M92,90 Q120,68 148,90" fill="none" stroke={accent} strokeOpacity="0.75" strokeWidth="1.5" />
      {/* Warm slit under door */}
      <rect x="94" y="212" width="52" height="4" fill={accent} fillOpacity="0.9" />
      <polygon points="94,216 146,216 172,260 68,260" fill={accent} fillOpacity="0.18" />
      {/* Brass room number */}
      <text x="120" y="130" textAnchor="middle" fill={accent} fontFamily="monospace" fontWeight="700" fontSize="14" letterSpacing="2">
        404
      </text>
      {/* Wall sconces */}
      <circle cx="52" cy="108" r="11" fill={accent} fillOpacity="0.22" />
      <circle cx="52" cy="108" r="3" fill={accent} />
      <circle cx="188" cy="108" r="11" fill={accent} fillOpacity="0.22" />
      <circle cx="188" cy="108" r="3" fill={accent} />
      {/* Door keyhole */}
      <circle cx="136" cy="158" r="3" fill={accent} />
    </g>
  );
}

export function HorrorScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Blood moon halo */}
      <circle cx="120" cy="72" r="48" fill="#991b1b" fillOpacity="0.22" />
      <circle cx="120" cy="72" r="24" fill={accent} fillOpacity="0.4" />
      {/* Jagged dead pines */}
      <path d="M0,250 L22,116 L38,214 L58,82 L74,224 L96,130 L112,234 L132,120 L152,220 L176,88 L196,218 L218,124 L240,250 Z" fill="#070808" stroke={accent} strokeOpacity="0.2" strokeWidth="0.9" />
      {/* Tilted creepy cabin */}
      <g transform="rotate(-2 120 194)">
        <polygon points="120,142 76,178 164,178" fill="#100809" stroke={accent} strokeOpacity="0.44" />
        <rect x="86" y="178" width="68" height="72" fill="#0c0708" stroke={accent} strokeOpacity="0.32" />
        <rect x="108" y="192" width="22" height="24" fill={accent} fillOpacity="0.68" />
        <line x1="119" y1="192" x2="119" y2="216" stroke="#0b0607" strokeWidth="2" />
      </g>
      {/* Low creeping fog */}
      <ellipse cx="64" cy="236" rx="84" ry="18" fill="#1c1917" fillOpacity="0.48" />
      <ellipse cx="182" cy="244" rx="90" ry="20" fill="#1c1917" fillOpacity="0.45" />
      {/* Red soundwave / recorder glitch line */}
      <polyline points="20,252 78,252 88,240 98,262 108,232 118,266 128,244 138,252 220,252" fill="none" stroke={accent} strokeOpacity="0.58" strokeWidth="1.3" />
    </g>
  );
}

export function OccultScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Arcane concentric ritual rings */}
      <circle cx="120" cy="140" r="74" fill={accent} fillOpacity="0.08" stroke={accent} strokeOpacity="0.52" strokeWidth="1.4" />
      <circle cx="120" cy="140" r="62" fill="none" stroke={accent} strokeOpacity="0.38" strokeDasharray="5 4" strokeWidth="1" />
      <polygon points="120,70 180,176 60,176" fill="none" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />
      <polygon points="120,210 60,104 180,104" fill="none" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />
      {/* All-seeing inner eye */}
      <path d="M90,140 Q120,116 150,140 Q120,164 90,140 Z" fill="#120b07" stroke={accent} strokeWidth="1.6" />
      <circle cx="120" cy="140" r="7" fill="#dc2626" fillOpacity="0.9" />
      <circle cx="120" cy="140" r="2.5" fill="#09090b" />
      {/* Ritual candles */}
      {[
        [46, 212],
        [82, 224],
        [158, 224],
        [194, 212],
      ].map(([x, y]) => (
        <g key={x}>
          <rect x={x - 3} y={y} width="6" height="22" fill="#e7e5e4" fillOpacity="0.62" />
          <ellipse cx={x} cy={y - 6} rx="3.2" ry="6" fill={accent} fillOpacity="0.95" />
          <circle cx={x} cy={y - 6} r="13" fill={accent} fillOpacity="0.2" />
        </g>
      ))}
    </g>
  );
}

export function ScifiScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Distant stars */}
      {[
        [24, 38], [58, 66], [96, 28], [156, 38], [202, 54], [218, 92], [38, 128], [204, 152],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 1.5 : 0.9} fill="#e0f2fe" fillOpacity="0.78" />
      ))}
      {/* Octagonal airlock bulkhead */}
      <polygon points="62,46 178,46 212,80 212,192 178,226 62,226 28,192 28,80" fill="#071018" stroke={accent} strokeOpacity="0.52" strokeWidth="1.8" />
      <circle cx="120" cy="136" r="64" fill="#0a1924" stroke={accent} strokeOpacity="0.68" strokeWidth="2" />
      <circle cx="120" cy="136" r="46" fill="none" stroke="#e11d48" strokeOpacity="0.65" strokeDasharray="8 6" strokeWidth="2" />
      {/* Planet horizon inside viewport */}
      <clipPath id="scifi-port">
        <circle cx="120" cy="136" r="40" />
      </clipPath>
      <g clipPath="url(#scifi-port)">
        <rect x="80" y="96" width="80" height="80" fill="#030712" />
        <circle cx="144" cy="172" r="56" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.5" />
      </g>
      {/* Warning oxygen bar */}
      <rect x="76" y="206" width="88" height="6" rx="2" fill="#0f172a" stroke={accent} strokeOpacity="0.45" />
      <rect x="78" y="208" width="26" height="2" rx="1" fill="#e11d48" />
    </g>
  );
}

export function CyberScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Neon perspective grid */}
      <g stroke={accent} strokeOpacity="0.28" strokeWidth="0.8">
        {[208, 224, 242, 264].map((y) => (
          <line key={y} x1="0" y1={y} x2="240" y2={y} />
        ))}
        <line x1="120" y1="208" x2="10" y2="296" />
        <line x1="120" y1="208" x2="70" y2="296" />
        <line x1="120" y1="208" x2="170" y2="296" />
        <line x1="120" y1="208" x2="230" y2="296" />
      </g>
      {/* Megacity skyscrapers */}
      <rect x="8" y="56" width="52" height="158" fill="#080a16" stroke={accent} strokeOpacity="0.4" strokeWidth="1" />
      <rect x="70" y="24" width="100" height="190" fill="#0a081a" stroke="#e11d48" strokeOpacity="0.45" strokeWidth="1.2" />
      <rect x="180" y="70" width="52" height="144" fill="#080a16" stroke={accent} strokeOpacity="0.4" strokeWidth="1" />
      {/* Neon signage bars */}
      <rect x="86" y="64" width="68" height="14" fill="#e11d48" fillOpacity="0.42" stroke="#fb7185" strokeWidth="0.8" />
      <rect x="86" y="90" width="44" height="9" fill={accent} fillOpacity="0.55" />
      <rect x="16" y="96" width="10" height="44" fill={accent} fillOpacity="0.4" />
      <rect x="196" y="102" width="22" height="10" fill="#e11d48" fillOpacity="0.55" />
      {/* Glitch scan slices */}
      <rect x="0" y="142" width="240" height="2" fill={accent} fillOpacity="0.35" />
      <rect x="34" y="168" width="110" height="2" fill="#e11d48" fillOpacity="0.4" />
      <text x="120" y="74" textAnchor="middle" fill="#ffe4e6" fontFamily="monospace" fontWeight="700" fontSize="8" letterSpacing="2">
        0-DAY
      </text>
    </g>
  );
}

export function FantasyScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Golden crescent moon */}
      <circle cx="176" cy="64" r="24" fill={accent} fillOpacity="0.28" />
      <circle cx="186" cy="58" r="21" fill="#0c0a14" />
      {/* Citadel silhouette with twin spires */}
      <path d="M40,268 L40,126 L56,88 L72,126 L72,150 L96,150 L96,112 L120,66 L144,112 L144,150 L168,150 L168,126 L184,88 L200,126 L200,268 Z" fill="#100d16" stroke={accent} strokeOpacity="0.42" strokeWidth="1.2" />
      {/* Illuminated gothic gate */}
      <path d="M98,268 L98,200 Q120,164 142,200 L142,268 Z" fill={accent} fillOpacity="0.24" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" />
      <rect x="116" y="120" width="8" height="16" rx="4" fill={accent} fillOpacity="0.72" />
      {/* Crossed dagger accent */}
      <path d="M120,192 L124,228 L120,238 L116,228 Z" fill="#be123c" fillOpacity="0.85" />
      <line x1="110" y1="226" x2="130" y2="226" stroke={accent} strokeWidth="2" />
    </g>
  );
}

export function CustomScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Dossier grid */}
      <g stroke={accent} strokeOpacity="0.16" strokeWidth="0.7">
        {[60, 100, 140, 180, 220].map((y) => (
          <line key={y} x1="20" y1={y} x2="220" y2={y} />
        ))}
        {[60, 100, 140, 180].map((x) => (
          <line key={x} x1={x} y1="40" x2={x} y2="250" />
        ))}
      </g>
      {/* Classified reticle */}
      <circle cx="120" cy="144" r="58" fill={accent} fillOpacity="0.06" stroke={accent} strokeOpacity="0.55" strokeDasharray="6 5" strokeWidth="1.4" />
      <circle cx="120" cy="144" r="32" fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      <line x1="120" y1="68" x2="120" y2="220" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      <line x1="44" y1="144" x2="196" y2="144" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      <text x="120" y="149" textAnchor="middle" fill={accent} fontFamily="monospace" fontWeight="700" fontSize="18">
        ?
      </text>
    </g>
  );
}
