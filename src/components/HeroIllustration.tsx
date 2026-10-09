// Animated SVG scene for the landing page hero: a character at her desk with the
// Recurra dashboard floating behind her. Pure SVG + CSS, scales with its container.

const NAVY = "#011b33";
const GREEN = "#00856f";
const MINT = "#00c9a7";
const SIDEBAR = "#0e3e3d";
const SKIN = "#9b5637";
const SKIN_SHADE = "#874729";
const HAIR = "#1c1310";
const BLOUSE = "#0e6a6e";
const BLOUSE_SHADE = "#0a5357";
const INK = "#1b2430";
const FONT = "Inter, ui-sans-serif, system-ui, sans-serif";

const css = `
  .hi-float { animation: hi-float 6s ease-in-out infinite; }
  .hi-line { stroke-dasharray: 420; stroke-dashoffset: 420; animation: hi-draw 5s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
  .hi-donut { transform-box: fill-box; transform-origin: center; animation: hi-spin 14s linear infinite; }
  .hi-screen { animation: hi-screen 3s ease-in-out infinite; }
  .hi-steam { animation: hi-steam 3.2s ease-in-out infinite; }
  .hi-eye { transform-box: fill-box; transform-origin: center; animation: hi-blink 4.5s ease-in-out infinite; }
  .hi-head { transform-box: fill-box; transform-origin: 50% 100%; animation: hi-nod 7s ease-in-out infinite; }
  .hi-hand { animation: hi-type 0.5s ease-in-out infinite; }
  .hi-leaf { transform-box: fill-box; transform-origin: 50% 100%; animation: hi-sway 5s ease-in-out infinite; }
  .hi-ping { transform-box: fill-box; transform-origin: center; animation: hi-ping 2.4s ease-out infinite; }
  .hi-toast { animation: hi-toast 6s cubic-bezier(0.22, 1, 0.36, 1) infinite; }

  @keyframes hi-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
  @keyframes hi-draw { 0% { stroke-dashoffset: 420; } 45%, 85% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 0; opacity: 0; } }
  @keyframes hi-spin { to { transform: rotate(360deg); } }
  @keyframes hi-screen { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
  @keyframes hi-steam { 0% { opacity: 0; transform: translateY(6px); } 40% { opacity: 0.55; } 100% { opacity: 0; transform: translateY(-12px); } }
  @keyframes hi-blink { 0%, 92%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.1); } }
  @keyframes hi-nod { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-2deg); } }
  @keyframes hi-type { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2.5px); } }
  @keyframes hi-sway { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(3deg); } }
  @keyframes hi-ping { 0% { transform: scale(0.6); opacity: 0.7; } 100% { transform: scale(2.2); opacity: 0; } }
  @keyframes hi-toast { 0%, 12% { opacity: 0; transform: translateY(10px); } 22%, 80% { opacity: 1; transform: translateY(0); } 92%, 100% { opacity: 0; transform: translateY(-6px); } }

  @media (prefers-reduced-motion: reduce) {
    .hi-float, .hi-donut, .hi-screen, .hi-steam, .hi-eye, .hi-head, .hi-hand, .hi-leaf, .hi-ping, .hi-toast { animation: none; }
    .hi-line { animation: none; stroke-dashoffset: 0; }
    .hi-steam { opacity: 0.4; }
  }
`;

export const HeroIllustration = ({ className = "" }: { className?: string }) => {
  const stats = [
    { label: "REVENUE", value: "₦10.5M" },
    { label: "SUBSCRIBERS", value: "128" },
    { label: "RETRIES", value: "12" },
    { label: "ON TIME", value: "96%" },
  ];

  return (
    <svg
      viewBox="0 0 640 420"
      className={`block w-full h-auto ${className}`}
      role="img"
      aria-label="Illustration of a business owner working on a laptop with the Recurra dashboard behind her"
      fontFamily={FONT}
    >
      <defs>
        <style>{css}</style>
        <linearGradient id="hi-accent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={GREEN} />
          <stop offset="1" stopColor={MINT} />
        </linearGradient>
        <linearGradient id="hi-glow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={MINT} stopOpacity="0.28" />
          <stop offset="1" stopColor={MINT} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hi-desk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2c24" />
          <stop offset="1" stopColor="#261c17" />
        </linearGradient>
        <filter id="hi-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor={NAVY} floodOpacity="0.14" />
        </filter>
        <filter id="hi-soft" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor={NAVY} floodOpacity="0.12" />
        </filter>
        <clipPath id="hi-panel">
          <rect x="28" y="18" width="404" height="232" rx="16" />
        </clipPath>
      </defs>

      {/* Dashboard panel */}
      <g className="hi-float">
        <g filter="url(#hi-shadow)">
          <rect x="28" y="18" width="404" height="232" rx="16" fill="#fff" />
        </g>
        <g clipPath="url(#hi-panel)">
          <rect x="28" y="18" width="404" height="232" fill="#f5f6f8" />
          <rect x="28" y="18" width="84" height="232" fill={SIDEBAR} />
          <rect x="112" y="18" width="320" height="26" fill="#fff" />
        </g>
        <circle cx="46" cy="38" r="8" fill="none" stroke="#fff" strokeWidth="1.5" />
        <path d="M43 41v-6h3.2a2 2 0 0 1 0 4H43m3 0 2.5 2.4" fill="none" stroke={MINT} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <text x="59" y="41.5" fontSize="8.5" fontWeight="700" fill="#fff" letterSpacing="0.6">RECURRA</text>
        <rect x="38" y="62" width="64" height="15" rx="5" fill="#fff" opacity="0.14" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <g key={i}>
            <rect x="44" y={67 + i * 20} width="5" height="5" rx="1.5" fill="#fff" opacity={i === 0 ? 0.9 : 0.35} />
            <rect x="54" y={67.5 + i * 20} width={i % 2 ? 34 : 42} height="4" rx="2" fill="#fff" opacity={i === 0 ? 0.9 : 0.3} />
          </g>
        ))}

        <text x="124" y="35" fontSize="9" fontWeight="600" fill={NAVY}>Dashboard</text>
        <circle cx="416" cy="31" r="3.5" fill="none" stroke={NAVY} strokeOpacity="0.35" strokeWidth="1.2" />

        {stats.map((s, i) => (
          <g key={s.label}>
            <rect x={124 + i * 75} y="54" width="68" height="42" rx="8" fill="#fff" />
            <text x={132 + i * 75} y="68" fontSize="5.5" fontWeight="600" fill={NAVY} opacity="0.4" letterSpacing="0.5">{s.label}</text>
            <text x={132 + i * 75} y="85" fontSize="12" fontWeight="700" fill={i === 2 ? "#e2574c" : NAVY}>{s.value}</text>
          </g>
        ))}

        {/* Line chart */}
        <rect x="124" y="104" width="196" height="134" rx="8" fill="#fff" />
        <text x="134" y="120" fontSize="7" fontWeight="600" fill={NAVY}>Collections over time</text>
        {[146, 172, 198, 224].map((y) => (
          <line key={y} x1="134" y1={y} x2="310" y2={y} stroke={NAVY} strokeOpacity="0.07" strokeDasharray="2 4" />
        ))}
        <path
          className="hi-line"
          d="M134 222 C160 222 168 222 182 190 C194 162 204 162 214 196 C222 222 232 222 246 222 C258 222 262 180 274 180 C286 180 290 222 310 222"
          fill="none"
          stroke="url(#hi-accent)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Donut */}
        <rect x="328" y="104" width="92" height="134" rx="8" fill="#fff" />
        <text x="338" y="120" fontSize="7" fontWeight="600" fill={NAVY}>Revenue by plan</text>
        <g className="hi-donut">
          <circle cx="374" cy="166" r="22" fill="none" stroke={NAVY} strokeWidth="9" />
          <circle cx="374" cy="166" r="22" fill="none" stroke="url(#hi-accent)" strokeWidth="9" strokeDasharray="104 138.2" strokeLinecap="butt" transform="rotate(-90 374 166)" />
        </g>
        <circle cx="342" cy="210" r="2.5" fill={MINT} />
        <rect x="349" y="208" width="40" height="4" rx="2" fill={NAVY} opacity="0.18" />
        <circle cx="342" cy="223" r="2.5" fill={NAVY} />
        <rect x="349" y="221" width="28" height="4" rx="2" fill={NAVY} opacity="0.18" />
      </g>

      {/* Payment received toast */}
      <g className="hi-toast">
        <g filter="url(#hi-soft)">
          <rect x="304" y="232" width="150" height="40" rx="12" fill="#fff" />
        </g>
        <circle cx="324" cy="252" r="9" fill={GREEN} />
        <path d="M319.8 252.2l2.8 2.8 5.6-5.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <text x="340" y="249.5" fontSize="8.5" fontWeight="700" fill={NAVY}>Payment received</text>
        <text x="340" y="261" fontSize="7.5" fill={NAVY} opacity="0.5">₦65,000 · Standard plan</text>
      </g>

      {/* Chair */}
      <path d="M548 388 V262 a26 26 0 0 1 26 -26 h26 a26 26 0 0 1 26 26 V388 Z" fill="#2b2f36" />
      <path d="M560 388 V266 a18 18 0 0 1 18 -18 h18 a18 18 0 0 1 18 18 V388 Z" fill="#353a43" />

      {/* Character: body */}
      <path d="M452 388 C452 312 470 258 512 246 C560 236 596 268 604 332 L608 388 Z" fill={BLOUSE} />
      <path d="M560 262 C588 284 598 330 600 388 L608 388 L604 332 C600 298 586 274 560 262 Z" fill={BLOUSE_SHADE} />
      <path d="M498 250 L520 282 L540 248 Z" fill={SKIN_SHADE} />
      <path d="M494 250 L520 288 L512 246 Z" fill={BLOUSE_SHADE} />
      <path d="M544 246 L520 288 L530 244 Z" fill={BLOUSE_SHADE} />

      {/* Character: head */}
      <g className="hi-head">
        <rect x="506" y="206" width="26" height="48" rx="11" fill={SKIN_SHADE} />
        <circle cx="552" cy="104" r="27" fill={HAIR} />
        <path d="M478 168 C476 124 506 104 536 112 C566 120 572 160 562 204 C556 222 540 226 532 214 C536 190 532 170 520 158 C506 150 492 154 478 168 Z" fill={HAIR} />
        <path d="M480 170 C480 142 498 132 518 136 C540 140 550 162 546 190 C543 214 528 228 510 228 C494 228 482 214 480 196 Z" fill={SKIN} />
        <path d="M480 180 l-6 9 6 3 Z" fill={SKIN} />
        <path d="M479 168 C486 146 508 136 530 142 C546 148 552 166 548 186 C544 170 536 158 522 152 C506 146 490 152 479 168 Z" fill={HAIR} />
        <ellipse cx="545" cy="184" rx="5.5" ry="8.5" fill={SKIN_SHADE} />
        <circle cx="545" cy="199" r="4.5" fill="none" stroke="#d9a441" strokeWidth="1.8" />
        <path d="M488 166 q7 -4.5 14 -0.5" fill="none" stroke={HAIR} strokeWidth="2.2" strokeLinecap="round" />
        <ellipse className="hi-eye" cx="496" cy="176" rx="2.8" ry="3.6" fill={HAIR} />
        <path d="M488 202 q7 6 15 1" fill="none" stroke="#5a2a18" strokeWidth="2" strokeLinecap="round" />
        <circle cx="508" cy="194" r="6" fill="#c9694a" opacity="0.28" />
        {/* braid lines */}
        <path d="M538 92 q14 6 22 22 M532 100 q16 8 26 30 M546 84 q14 8 20 26" fill="none" stroke="#fff" strokeOpacity="0.09" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Desk */}
      <ellipse cx="320" cy="408" rx="300" ry="8" fill={NAVY} opacity="0.08" />
      <rect x="14" y="372" width="612" height="24" rx="8" fill="url(#hi-desk)" />
      <rect x="14" y="372" width="612" height="5" rx="2.5" fill="#fff" opacity="0.06" />

      {/* Plant */}
      <g className="hi-leaf">
        <path d="M447 338 C440 312 428 300 418 296 C426 312 432 326 440 340 Z" fill="#2f7d5b" />
        <path d="M447 338 C446 306 450 288 458 276 C460 298 458 320 452 340 Z" fill="#3a9469" />
        <path d="M449 338 C458 316 470 306 482 304 C474 318 464 330 456 341 Z" fill="#2f7d5b" />
        <path d="M446 338 C438 322 426 318 414 320 C424 328 434 336 442 342 Z" fill="#3a9469" />
      </g>
      <path d="M430 338 h36 l-4 30 a5 5 0 0 1 -5 4 h-18 a5 5 0 0 1 -5 -4 Z" fill={INK} />

      {/* Mug */}
      <path className="hi-steam" d="M104 326 q-6 -8 0 -15 q6 -7 0 -15" fill="none" stroke={NAVY} strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      <path className="hi-steam" style={{ animationDelay: "1.2s" }} d="M118 328 q-6 -8 0 -15 q6 -7 0 -15" fill="none" stroke={NAVY} strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      <path d="M92 348 q-15 0 -13 12 q2 9 14 7" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <rect x="90" y="336" width="42" height="36" rx="7" fill={INK} />
      <rect x="90" y="336" width="42" height="6" rx="3" fill="#fff" opacity="0.08" />

      {/* Notebook */}
      <rect x="150" y="362" width="74" height="10" rx="3" fill="#0e3e3d" />
      <rect x="150" y="362" width="74" height="3" rx="1.5" fill="#fff" opacity="0.12" />

      {/* Laptop, turned toward her: we see the back of the lid and the screen's glow */}
      <path d="M316 290 L404 322 L404 362 L330 362 Z" fill="url(#hi-glow)" />
      <path d="M286 291 L310 285 L325 364 L301 366 Z" fill="#cdd5dc" />
      <path d="M286 291 L310 285 L311.5 293 L287.5 299 Z" fill="#fff" opacity="0.35" />
      <path d="M310 285 L314.5 286 L329.5 364 L325 364 Z" fill="#0f1720" />
      <path className="hi-screen" d="M314.5 289 L316 289.4 L330 362 L328.5 362 Z" fill={MINT} />
      <circle cx="306" cy="326" r="6" fill="none" stroke={NAVY} strokeOpacity="0.22" strokeWidth="1.6" />
      <path d="M303.8 328.6v-5.2h2.6a1.7 1.7 0 0 1 0 3.4h-2.6m2.4 0 2 2" fill="none" stroke={NAVY} strokeOpacity="0.3" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M300 364 h112 a4 4 0 0 1 4 4 a6 6 0 0 1 -6 6 h-108 a6 6 0 0 1 -6 -6 a4 4 0 0 1 4 -4 Z" fill="#cdd5dc" />
      <rect x="304" y="365.5" width="104" height="2" rx="1" fill="#fff" opacity="0.7" />

      {/* Character: arms and hands (in front of the desk) */}
      <path d="M494 286 Q452 340 372 360" fill="none" stroke={BLOUSE_SHADE} strokeWidth="26" strokeLinecap="round" />
      <g className="hi-hand" style={{ animationDelay: "0.25s" }}>
        <ellipse cx="356" cy="361" rx="14" ry="8" fill={SKIN_SHADE} />
      </g>
      <path d="M520 290 Q500 356 420 362" fill="none" stroke={BLOUSE} strokeWidth="28" strokeLinecap="round" />
      <rect x="404" y="350" width="9" height="24" rx="3" fill="#d9a441" transform="rotate(4 408 362)" />
      <g className="hi-hand">
        <ellipse cx="392" cy="362" rx="15" ry="8.5" fill={SKIN} />
        <path d="M380 364 h10 M383 367.5 h9" stroke={SKIN_SHADE} strokeWidth="1.2" strokeLinecap="round" />
      </g>

      {/* Ambient pings */}
      <circle className="hi-ping" cx="470" cy="60" r="7" fill={MINT} />
      <circle cx="470" cy="60" r="5" fill={MINT} />
      <circle className="hi-ping" style={{ animationDelay: "1.1s" }} cx="22" cy="290" r="5" fill={MINT} />
      <circle cx="22" cy="290" r="3.5" fill={MINT} opacity="0.8" />
    </svg>
  );
};
