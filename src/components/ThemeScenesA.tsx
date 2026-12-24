'use client';

interface SceneProps {
  accent: string;
}

export function PrlScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Distant concrete panel blocks */}
      <g fill="#0e1014" stroke={accent} strokeOpacity="0.18" strokeWidth="0.8">
        <rect x="6" y="88" width="58" height="198" />
        <rect x="74" y="54" width="90" height="232" />
        <rect x="174" y="96" width="60" height="190" />
      </g>
      {/* Brutalist panel grid lines */}
      <g stroke="#242730" strokeWidth="0.7">
        {[78, 102, 126, 150, 174, 198, 222].map((y) => (
          <line key={y} x1="74" y1={y} x2="164" y2={y} />
        ))}
        {[104, 134].map((x) => (
          <line key={x} x1={x} y1="54" x2={x} y2="286" />
        ))}
      </g>
      {/* Glowing stairwell column & isolated lit windows */}
      <rect x="111" y="64" width="16" height="156" fill={accent} fillOpacity="0.14" />
      <rect x="114" y="82" width="10" height="14" fill={accent} fillOpacity="0.78" />
      <rect x="114" y="130" width="10" height="14" fill={accent} fillOpacity="0.52" />
      <rect x="114" y="178" width="10" height="14" fill="#dc2626" fillOpacity="0.65" />
      <rect x="20" y="110" width="12" height="14" fill={accent} fillOpacity="0.45" />
      <rect x="40" y="158" width="12" height="14" fill={accent} fillOpacity="0.22" />
      <rect x="188" y="122" width="14" height="14" fill={accent} fillOpacity="0.42" />
      <rect x="210" y="170" width="12" height="14" fill={accent} fillOpacity="0.28" />
      {/* Roof TV antennas */}
      <g stroke={accent} strokeOpacity="0.4" strokeWidth="1">
        <line x1="94" y1="54" x2="94" y2="28" />
        <line x1="86" y1="36" x2="102" y2="36" />
        <line x1="146" y1="54" x2="146" y2="34" />
        <line x1="139" y1="40" x2="153" y2="40" />
      </g>
      {/* Streetlamp cone & wet lastryko reflection */}
      <polygon points="48,196 16,288 80,288" fill={accent} fillOpacity="0.12" />
      <line x1="48" y1="286" x2="48" y2="196" stroke="#30323c" strokeWidth="2.5" />
      <rect x="42" y="192" width="12" height="4" rx="1" fill={accent} />
      {/* Diagonal rain streaks */}
      <g stroke="#e4e4e7" strokeOpacity="0.16" strokeWidth="0.7">
        <line x1="20" y1="20" x2="4" y2="68" />
        <line x1="66" y1="40" x2="50" y2="92" />
        <line x1="138" y1="12" x2="122" y2="64" />
        <line x1="192" y1="30" x2="176" y2="82" />
        <line x1="226" y1="90" x2="210" y2="142" />
        <line x1="158" y1="150" x2="142" y2="202" />
      </g>
    </g>
  );
}

export function ClassicScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Mansion facade & pitched roof */}
      <polygon points="120,46 24,106 216,106" fill="#120e0b" stroke={accent} strokeOpacity="0.32" strokeWidth="1.2" />
      <rect x="34" y="106" width="172" height="178" fill="#0d0b09" stroke={accent} strokeOpacity="0.22" strokeWidth="1" />
      {/* Columns */}
      {[50, 82, 150, 182].map((x) => (
        <rect key={x} x={x} y="106" width="9" height="162" fill="#17130f" stroke={accent} strokeOpacity="0.16" />
      ))}
      {/* Arched glowing conservatory window */}
      <path d="M98,178 A22,22 0 0,1 142,178 L142,248 L98,248 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeOpacity="0.5" strokeWidth="1.2" />
      <line x1="120" y1="156" x2="120" y2="248" stroke="#0b0907" strokeWidth="2" />
      <line x1="98" y1="196" x2="142" y2="196" stroke="#0b0907" strokeWidth="2" />
      <line x1="98" y1="222" x2="142" y2="222" stroke="#0b0907" strokeWidth="2" />
      {/* Rose attic window */}
      <circle cx="120" cy="84" r="11" fill={accent} fillOpacity="0.45" stroke={accent} strokeWidth="1.2" />
      {/* Wrought iron fence silhouette */}
      <g stroke="#060504" strokeWidth="2.5">
        <line x1="0" y1="242" x2="240" y2="242" />
        {[12, 28, 44, 60, 76, 164, 180, 196, 212, 228].map((x) => (
          <line key={x} x1={x} y1="230" x2={x} y2="288" />
        ))}
      </g>
      {/* Shattered goblet glint */}
      <path d="M168,204 L178,194 L184,210 Z" fill={accent} fillOpacity="0.6" />
      <circle cx="182" cy="192" r="2" fill="#f5d08a" fillOpacity="0.8" />
    </g>
  );
}

export function SpyScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Searchlight beams crossing the sky */}
      <polygon points="0,0 58,0 164,250 118,260" fill={accent} fillOpacity="0.14" />
      <polygon points="240,0 190,0 64,240 104,256" fill={accent} fillOpacity="0.11" />
      {/* Cold embassy towers */}
      <rect x="14" y="84" width="66" height="140" fill="#091116" stroke={accent} strokeOpacity="0.28" />
      <rect x="160" y="72" width="68" height="152" fill="#091116" stroke={accent} strokeOpacity="0.28" />
      <rect x="28" y="102" width="10" height="12" fill={accent} fillOpacity="0.45" />
      <rect x="184" y="92" width="12" height="12" fill="#dc2626" fillOpacity="0.65" />
      {/* Suspension bridge silhouette */}
      <line x1="0" y1="204" x2="240" y2="204" stroke={accent} strokeOpacity="0.45" strokeWidth="2.5" />
      <path d="M0,190 Q120,126 240,190" fill="none" stroke={accent} strokeOpacity="0.55" strokeWidth="1.8" />
      {[32, 64, 96, 120, 144, 176, 208].map((x) => (
        <line key={x} x1={x} y1={164 + Math.abs(120 - x) * 0.2} x2={x} y2="204" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
      ))}
      {/* Misty river sheen */}
      <rect x="0" y="206" width="240" height="94" fill="#060c10" />
      {[218, 228, 240, 254].map((y, i) => (
        <line key={y} x1={38 - i * 8} y1={y} x2={202 + i * 8} y2={y} stroke={accent} strokeOpacity={0.28 - i * 0.05} strokeWidth="1" />
      ))}
      {/* Crosshair reticle hint */}
      <circle cx="120" cy="118" r="24" fill="none" stroke="#dc2626" strokeOpacity="0.4" strokeDasharray="4 4" strokeWidth="1" />
      <line x1="120" y1="88" x2="120" y2="148" stroke="#dc2626" strokeOpacity="0.3" strokeWidth="0.8" />
      <line x1="90" y1="118" x2="150" y2="118" stroke="#dc2626" strokeOpacity="0.3" strokeWidth="0.8" />
    </g>
  );
}

export function WeseleScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Hall curtains framing edges */}
      <path d="M0,0 L48,0 Q26,120 42,260 L0,260 Z" fill="#180a10" stroke="#9f1239" strokeOpacity="0.35" strokeWidth="1" />
      <path d="M240,0 L192,0 Q214,120 198,260 L240,260 Z" fill="#180a10" stroke="#9f1239" strokeOpacity="0.35" strokeWidth="1" />
      {/* Festoon string lights */}
      <path d="M0,56 Q60,96 120,56 Q180,96 240,56" fill="none" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" />
      <path d="M0,88 Q60,126 120,88 Q180,126 240,88" fill="none" stroke="#f43f5e" strokeOpacity="0.45" strokeWidth="1" />
      {[28, 60, 92, 148, 180, 212].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={i % 2 === 0 ? 74 : 78} r="7" fill={accent} fillOpacity="0.18" />
          <circle cx={x} cy={i % 2 === 0 ? 74 : 78} r="3" fill={accent} />
        </g>
      ))}
      {/* Grand arched hall doors */}
      <path d="M76,260 L76,158 Q120,120 164,158 L164,260 Z" fill="#12090d" stroke={accent} strokeOpacity="0.45" strokeWidth="1.4" />
      <path d="M84,260 L84,164 Q120,132 156,164 L156,260 Z" fill={accent} fillOpacity="0.1" />
      {/* Falling confetti flecks */}
      <rect x="70" y="138" width="5" height="3" transform="rotate(24 70 138)" fill={accent} fillOpacity="0.7" />
      <rect x="160" y="122" width="5" height="3" transform="rotate(-18 160 122)" fill="#e11d48" fillOpacity="0.75" />
      <rect x="114" y="106" width="4" height="2.5" transform="rotate(42 114 106)" fill={accent} fillOpacity="0.6" />
      <rect x="94" y="182" width="5" height="3" transform="rotate(-35 94 182)" fill="#f43f5e" fillOpacity="0.6" />
      {/* Crimson floor spill */}
      <ellipse cx="148" cy="246" rx="34" ry="8" fill="#be123c" fillOpacity="0.4" />
    </g>
  );
}

export function BiuroScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Distant skyline haze */}
      <rect x="0" y="160" width="240" height="100" fill={accent} fillOpacity="0.05" />
      {/* Glass office skyline */}
      <rect x="12" y="64" width="56" height="222" fill="#081016" stroke={accent} strokeOpacity="0.26" />
      <rect x="78" y="32" width="84" height="254" fill="#0a161e" stroke={accent} strokeOpacity="0.38" />
      <rect x="172" y="78" width="56" height="208" fill="#081016" stroke={accent} strokeOpacity="0.26" />
      {/* Horizontal office blinds */}
      <g stroke={accent} strokeOpacity="0.2" strokeWidth="0.8">
        {[56, 76, 96, 116, 136, 156, 176, 196, 216].map((y) => (
          <line key={y} x1="78" y1={y} x2="162" y2={y} />
        ))}
      </g>
      {/* Late-night lit conference floor & shredded paper silhouette */}
      <rect x="86" y="116" width="68" height="18" fill={accent} fillOpacity="0.38" />
      <rect x="94" y="122" width="18" height="12" fill="#050a0d" fillOpacity="0.6" />
      <rect x="22" y="144" width="36" height="10" fill={accent} fillOpacity="0.28" />
      <rect x="184" y="118" width="30" height="10" fill={accent} fillOpacity="0.28" />
      {/* CCTV camera bracket & amber lens flare */}
      <g transform="translate(176 42)">
        <line x1="64" y1="6" x2="26" y2="12" stroke="#334155" strokeWidth="3" />
        <polygon points="8,16 32,8 34,20 10,26" fill="#18222a" stroke={accent} strokeOpacity="0.8" strokeWidth="1.1" />
        <circle cx="14" cy="20" r="2.6" fill="#ef4444" />
        <polygon points="10,24 -46,104 20,116" fill={accent} fillOpacity="0.09" />
      </g>
      {/* Loading bay stripes */}
      <g fill={accent} fillOpacity="0.25">
        {[82, 98, 114, 130, 146].map((x) => (
          <polygon key={x} points={`${x},224 ${x + 8},224 ${x + 2},238 ${x - 6},238`} />
        ))}
      </g>
    </g>
  );
}

export function RodScene({ accent }: SceneProps) {
  return (
    <g>
      {/* Smoky orange horizon glow */}
      <ellipse cx="120" cy="182" rx="115" ry="66" fill="#9a3412" fillOpacity="0.3" />
      <ellipse cx="120" cy="196" rx="70" ry="34" fill="#ea580c" fillOpacity="0.22" />
      {/* Distant dark trees */}
      <path d="M0,210 L18,128 L34,210 L52,138 L70,210 L178,210 L194,132 L212,210 L228,144 L240,210 Z" fill="#070a07" />
      {/* Allotment wooden shed */}
      <polygon points="120,98 44,154 196,154" fill="#14110b" stroke={accent} strokeOpacity="0.46" strokeWidth="1.3" />
      <rect x="64" y="154" width="112" height="106" fill="#0d0e0a" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
      {/* Fiery glowing window */}
      <rect x="96" y="172" width="48" height="44" fill="#ea580c" fillOpacity="0.55" stroke={accent} strokeWidth="1.3" />
      <line x1="120" y1="172" x2="120" y2="216" stroke="#180d07" strokeWidth="2.5" />
      <line x1="96" y1="194" x2="144" y2="194" stroke="#180d07" strokeWidth="2.5" />
      {/* Rising flame tongues & sparks */}
      <path d="M104,172 Q112,144 120,162 Q128,134 136,172 Z" fill="#f97316" fillOpacity="0.62" />
      <circle cx="92" cy="122" r="2" fill={accent} fillOpacity="0.85" />
      <circle cx="146" cy="108" r="1.8" fill="#f97316" fillOpacity="0.9" />
      <circle cx="118" cy="84" r="1.5" fill={accent} fillOpacity="0.75" />
      <circle cx="164" cy="134" r="1.6" fill="#fb923c" fillOpacity="0.8" />
      {/* Wooden picket fence */}
      <g fill="#070806">
        <rect x="0" y="238" width="240" height="4" />
        {[10, 30, 50, 186, 206, 226].map((x) => (
          <polygon key={x} points={`${x},220 ${x + 5},212 ${x + 10},220 ${x + 10},268 ${x},268`} />
        ))}
      </g>
    </g>
  );
}
