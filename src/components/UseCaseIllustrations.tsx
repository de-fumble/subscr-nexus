// Inline SVG illustrations for the "Who it's for" tabs on the landing page.
// Each one is a stylised product scene in the brand palette and scales with its container.

const NAVY = "#011b33";
const GREEN = "#00856f";
const MINT = "#00c9a7";
const MUTED = "#64748b";
const FONT = "Inter, ui-sans-serif, system-ui, sans-serif";

export const SchoolFeesIllustration = ({ className = "" }: { className?: string }) => {
  const classes = [
    { name: "JSS 1", paid: "48 of 52 paid", pct: 92 },
    { name: "JSS 2", paid: "41 of 47 paid", pct: 87 },
    { name: "SSS 1", paid: "36 of 44 paid", pct: 82 },
    { name: "SSS 2", paid: "33 of 39 paid", pct: 85 },
  ];
  const ring = 2 * Math.PI * 40;

  return (
    <svg
      viewBox="0 0 640 400"
      className={`block w-full h-auto ${className}`}
      role="img"
      aria-label="School fee collection overview showing fees collected per class this term"
      fontFamily={FONT}
    >
      <defs>
        <linearGradient id="school-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3faf7" />
          <stop offset="1" stopColor="#dff1ea" />
        </linearGradient>
        <linearGradient id="school-bar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={GREEN} />
          <stop offset="1" stopColor={MINT} />
        </linearGradient>
        <pattern id="school-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill={GREEN} opacity="0.12" />
        </pattern>
        <filter id="school-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="12" stdDeviation="14" floodColor={NAVY} floodOpacity="0.1" />
        </filter>
      </defs>

      <rect width="640" height="400" fill="url(#school-bg)" />
      <rect width="640" height="400" fill="url(#school-dots)" />
      <circle cx="590" cy="40" r="110" fill={MINT} opacity="0.1" />
      <circle cx="40" cy="390" r="90" fill={GREEN} opacity="0.07" />

      {/* Main card: fees by class */}
      <g filter="url(#school-shadow)">
        <rect x="36" y="36" width="364" height="328" rx="18" fill="#fff" />
      </g>
      <rect x="60" y="60" width="40" height="40" rx="11" fill={GREEN} opacity="0.1" />
      <g transform="translate(68 68)" fill="none" stroke={GREEN} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
        <path d="M22 10v6" />
        <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
      </g>
      <text x="114" y="77" fontSize="15" fontWeight="700" fill={NAVY}>Second term fees</text>
      <text x="114" y="95" fontSize="11" fill={MUTED}>Collected automatically by class</text>
      <rect x="318" y="68" width="58" height="22" rx="11" fill={GREEN} opacity="0.1" />
      <circle cx="331" cy="79" r="3" fill={GREEN} />
      <text x="339" y="83" fontSize="10.5" fontWeight="600" fill={GREEN}>Live</text>
      <line x1="60" y1="118" x2="376" y2="118" stroke="#e8eef2" />

      {classes.map((c, i) => {
        const y = 144 + i * 50;
        return (
          <g key={c.name}>
            <text x="60" y={y} fontSize="12.5" fontWeight="600" fill={NAVY}>{c.name}</text>
            <text x="110" y={y} fontSize="11" fill={MUTED}>{c.paid}</text>
            <text x="376" y={y} fontSize="12" fontWeight="700" fill={NAVY} textAnchor="end">{c.pct}%</text>
            <rect x="60" y={y + 12} width="316" height="8" rx="4" fill="#eef3f6" />
            <rect x="60" y={y + 12} width={(316 * c.pct) / 100} height="8" rx="4" fill="url(#school-bar)" />
          </g>
        );
      })}

      {/* Collection ring */}
      <g filter="url(#school-shadow)">
        <rect x="424" y="36" width="180" height="188" rx="18" fill="#fff" />
      </g>
      <text x="514" y="66" fontSize="11" fontWeight="600" fill={MUTED} textAnchor="middle" letterSpacing="1.2">COLLECTED</text>
      <circle cx="514" cy="130" r="40" fill="none" stroke="#eef3f6" strokeWidth="10" />
      <circle
        cx="514"
        cy="130"
        r="40"
        fill="none"
        stroke="url(#school-bar)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${ring * 0.87} ${ring}`}
        transform="rotate(-90 514 130)"
      />
      <text x="514" y="137" fontSize="21" fontWeight="700" fill={NAVY} textAnchor="middle">87%</text>
      <text x="514" y="202" fontSize="11" fill={MUTED} textAnchor="middle">158 of 182 students</text>

      {/* Next charge */}
      <g filter="url(#school-shadow)">
        <rect x="424" y="244" width="180" height="120" rx="18" fill={NAVY} />
      </g>
      <text x="446" y="274" fontSize="10.5" fontWeight="600" fill="#fff" opacity="0.55" letterSpacing="1.2">NEXT CHARGE</text>
      <text x="446" y="302" fontSize="18" fontWeight="700" fill="#fff">Third term</text>
      <text x="446" y="321" fontSize="11" fill="#fff" opacity="0.6">Runs on 12 January</text>
      <rect x="446" y="334" width="96" height="18" rx="9" fill={MINT} opacity="0.16" />
      <circle cx="457" cy="343" r="3" fill={MINT} />
      <text x="465" y="346.5" fontSize="9.5" fontWeight="600" fill={MINT}>Auto debit on</text>

      {/* Payment received toast */}
      <g filter="url(#school-shadow)">
        <rect x="208" y="332" width="196" height="50" rx="14" fill="#fff" />
      </g>
      <circle cx="233" cy="357" r="12" fill={GREEN} />
      <path d="M227.5 357.2l3.6 3.6 7.2-7.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="254" y="353" fontSize="11.5" fontWeight="700" fill={NAVY}>Payment received</text>
      <text x="254" y="369" fontSize="10.5" fill={MUTED}>₦85,000 · JSS 2 tuition</text>
    </svg>
  );
};

export const CooperativeIllustration = ({ className = "" }: { className?: string }) => {
  const months = [
    { label: "Jan", value: 52 },
    { label: "Feb", value: 64 },
    { label: "Mar", value: 58 },
    { label: "Apr", value: 78 },
    { label: "May", value: 88 },
    { label: "Jun", value: 104 },
  ];
  const members = [
    { initials: "AO", name: "Amaka O.", note: "₦25,000 monthly", status: "Paid", tone: "ok" },
    { initials: "TB", name: "Tunde B.", note: "₦40,000 monthly", status: "Retrying", tone: "warn" },
    { initials: "KE", name: "Kemi E.", note: "₦15,000 weekly", status: "Paid", tone: "ok" },
  ];

  return (
    <svg
      viewBox="0 0 640 400"
      className={`block w-full h-auto ${className}`}
      role="img"
      aria-label="Cooperative loan repayment overview showing monthly repayments and member status"
      fontFamily={FONT}
    >
      <defs>
        <linearGradient id="coop-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3faf7" />
          <stop offset="1" stopColor="#dff1ea" />
        </linearGradient>
        <linearGradient id="coop-bar" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={GREEN} />
          <stop offset="1" stopColor={MINT} />
        </linearGradient>
        <pattern id="coop-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill={GREEN} opacity="0.12" />
        </pattern>
        <filter id="coop-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="12" stdDeviation="14" floodColor={NAVY} floodOpacity="0.1" />
        </filter>
      </defs>

      <rect width="640" height="400" fill="url(#coop-bg)" />
      <rect width="640" height="400" fill="url(#coop-dots)" />
      <circle cx="50" cy="40" r="110" fill={MINT} opacity="0.1" />
      <circle cx="610" cy="390" r="90" fill={GREEN} opacity="0.07" />

      {/* Main card: repayments chart */}
      <g filter="url(#coop-shadow)">
        <rect x="36" y="36" width="330" height="328" rx="18" fill="#fff" />
      </g>
      <rect x="60" y="60" width="40" height="40" rx="11" fill={GREEN} opacity="0.1" />
      <g transform="translate(68 68)" fill="none" stroke={GREEN} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 22h18" />
        <path d="M6 18v-7" />
        <path d="M10 18v-7" />
        <path d="M14 18v-7" />
        <path d="M18 18v-7" />
        <path d="M12 2l8 5H4z" />
      </g>
      <text x="114" y="77" fontSize="15" fontWeight="700" fill={NAVY}>Loan repayments</text>
      <text x="114" y="95" fontSize="11" fill={MUTED}>Deducted on schedule</text>

      <text x="60" y="146" fontSize="26" fontWeight="700" fill={NAVY}>₦4.2M</text>
      <text x="60" y="165" fontSize="11" fill={MUTED}>repaid in the last 6 months</text>
      <rect x="244" y="128" width="98" height="22" rx="11" fill={GREEN} opacity="0.1" />
      <path d="M255 143l5-6 4 3 6-7" fill="none" stroke={GREEN} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <text x="277" y="143" fontSize="10.5" fontWeight="700" fill={GREEN}>96% on time</text>

      {[200, 235, 270, 305].map((y) => (
        <line key={y} x1="60" y1={y} x2="342" y2={y} stroke="#eef3f6" strokeDasharray="3 5" />
      ))}
      {months.map((m, i) => {
        const x = 68 + i * 47;
        const isLast = i === months.length - 1;
        return (
          <g key={m.label}>
            <rect
              x={x}
              y={305 - m.value}
              width="28"
              height={m.value}
              rx="7"
              fill={isLast ? "url(#coop-bar)" : GREEN}
              opacity={isLast ? 1 : 0.18}
            />
            <text x={x + 14} y="328" fontSize="10.5" fill={MUTED} textAnchor="middle" fontWeight={isLast ? 700 : 400}>
              {m.label}
            </text>
          </g>
        );
      })}

      {/* Members card */}
      <g filter="url(#coop-shadow)">
        <rect x="390" y="36" width="214" height="204" rx="18" fill="#fff" />
      </g>
      <text x="410" y="66" fontSize="11" fontWeight="600" fill={MUTED} letterSpacing="1.2">MEMBERS</text>
      {members.map((m, i) => {
        const y = 102 + i * 48;
        const ok = m.tone === "ok";
        const pillW = ok ? 40 : 56;
        return (
          <g key={m.initials}>
            {i > 0 && <line x1="410" y1={y - 24} x2="584" y2={y - 24} stroke="#eef3f6" />}
            <circle cx="424" cy={y} r="14" fill={ok ? GREEN : "#f59e0b"} opacity="0.12" />
            <text x="424" y={y + 3.5} fontSize="10" fontWeight="700" fill={ok ? GREEN : "#b45309"} textAnchor="middle">{m.initials}</text>
            <text x="446" y={y - 2} fontSize="11.5" fontWeight="600" fill={NAVY}>{m.name}</text>
            <text x="446" y={y + 12} fontSize="9.5" fill={MUTED}>{m.note}</text>
            <rect x={584 - pillW} y={y - 9} width={pillW} height="18" rx="9" fill={ok ? GREEN : "#f59e0b"} opacity="0.12" />
            <text x={584 - pillW / 2} y={y + 3.5} fontSize="9.5" fontWeight="700" fill={ok ? GREEN : "#b45309"} textAnchor="middle">{m.status}</text>
          </g>
        );
      })}

      {/* Recovered by retry */}
      <g filter="url(#coop-shadow)">
        <rect x="390" y="260" width="214" height="104" rx="18" fill={NAVY} />
      </g>
      <text x="410" y="290" fontSize="10.5" fontWeight="600" fill="#fff" opacity="0.55" letterSpacing="1.2">RECOVERED BY RETRY</text>
      <text x="410" y="322" fontSize="22" fontWeight="700" fill="#fff">₦320,000</text>
      <text x="410" y="342" fontSize="10.5" fill="#fff" opacity="0.6">11 failed payments recovered</text>
      <circle cx="568" cy="312" r="18" fill={MINT} opacity="0.16" />
      <g transform="translate(558 302) scale(0.83)" fill="none" stroke={MINT} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
        <path d="M8 16H3v5" />
      </g>
    </svg>
  );
};
