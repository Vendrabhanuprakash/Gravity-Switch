import { getRobotSkin, RobotSkinId } from '../game/content';

interface RobotLogoProps {
  size?: number;
  className?: string;
  skin?: RobotSkinId;
  pose?: 'idle' | 'hero' | 'celebrate';
}

/**
 * Large stylized 2.5D vector illustration of NOVA-7 — rounded yellow & ivory armor,
 * charcoal articulated joints, asymmetrical antenna, glowing gravity core, and magnetic boots.
 */
export function RobotLogo({
  size = 112,
  className = '',
  skin = 'standard',
  pose = 'idle',
}: RobotLogoProps) {
  const palette = getRobotSkin(skin);
  const uid = `${skin}-${pose}`;
  const isCelebrate = pose === 'celebrate';
  const isHero = pose === 'hero';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`nv-shell-${uid}`} x1="36" y1="26" x2="104" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.shellTop} />
          <stop offset="48%" stopColor={palette.shellMid} />
          <stop offset="100%" stopColor={palette.shellBot} />
        </linearGradient>
        <linearGradient id={`nv-ivory-${uid}`} x1="40" y1="20" x2="96" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffef8" />
          <stop offset="100%" stopColor="#e7e5d8" />
        </linearGradient>
        <linearGradient id={`nv-ring-${uid}`} x1="14" y1="20" x2="126" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.downAccent} />
          <stop offset="100%" stopColor={palette.upAccent} />
        </linearGradient>
        <radialGradient id={`nv-aura-${uid}`} cx="50%" cy="54%" r="46%">
          <stop offset="0%" stopColor={isCelebrate ? '#34d399' : palette.downAccent} stopOpacity="0.28" />
          <stop offset="65%" stopColor={palette.upAccent} stopOpacity="0.08" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`nv-visor-${uid}`} x1="42" y1="46" x2="98" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141c2f" />
          <stop offset="100%" stopColor="#060a14" />
        </linearGradient>
      </defs>

      {/* Soft grounded aura */}
      <ellipse cx="70" cy="82" rx="60" ry="60" fill={`url(#nv-aura-${uid})`} />

      {/* Grounded contact shadow ellipse */}
      <ellipse cx="70" cy="144" rx={isHero ? 38 : 32} ry="6.5" fill="rgba(2,6,14,0.55)" />
      <ellipse
        cx="70"
        cy="143"
        rx={isHero ? 26 : 22}
        ry="3"
        fill={isCelebrate ? '#34d399' : palette.downAccent}
        opacity="0.45"
      />

      {/* Orbital gravity arcs framing hero/celebrate poses */}
      {(isHero || isCelebrate) && (
        <g opacity={isCelebrate ? '0.85' : '0.62'}>
          <path
            d="M16 88C12 52 38 22 72 20C90 19 106 27 116 40"
            stroke={`url(#${`nv-ring-${uid}`})`}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="6 8"
          />
          <path
            d="M124 72C128 108 102 136 68 138C50 139 34 131 24 118"
            stroke={`url(#${`nv-ring-${uid}`})`}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <polygon points="118,43 111,36 121,34" fill={palette.upAccent} />
          <polygon points="22,115 29,122 19,124" fill={palette.downAccent} />
        </g>
      )}

      {/* Backpack gravity thruster housing peeking behind shoulder */}
      <rect x="26" y="74" width="16" height="32" rx="6" fill="#27272a" stroke={palette.trim} strokeWidth="2.5" />
      <rect x="30" y="80" width="6" height="16" rx="2.5" fill={palette.downAccent} opacity="0.88" />

      {/* Left Arm (charcoal joint + yellow forearm + magnetic glove) */}
      <g transform={isCelebrate ? 'rotate(-140 42 86)' : 'rotate(-14 42 86)'}>
        <circle cx="38" cy="88" r="7" fill="#292524" stroke={palette.trim} strokeWidth="2" />
        <rect x="26" y="88" width="13" height="24" rx="6" fill={`url(#nv-shell-${uid})`} stroke={palette.trim} strokeWidth="2.4" />
        <rect x="28" y="106" width="9" height="5" rx="2" fill={palette.downAccent} />
      </g>

      {/* Right Arm */}
      <g transform={isCelebrate ? 'rotate(142 98 86)' : 'rotate(18 98 86)'}>
        <circle cx="102" cy="88" r="7" fill="#292524" stroke={palette.trim} strokeWidth="2" />
        <rect x="101" y="88" width="13" height="24" rx="6" fill={`url(#nv-shell-${uid})`} stroke={palette.trim} strokeWidth="2.4" />
        <rect x="103" y="106" width="9" height="5" rx="2" fill={palette.upAccent} />
      </g>

      {/* Articulated Charcoal Legs & Magnetic Armored Boots */}
      <g>
        {/* Left leg */}
        <rect x="49" y="114" width="11" height="16" rx="5" fill="#292524" stroke={palette.trim} strokeWidth="2" />
        <rect x="43" y="126" width="21" height="14" rx="6" fill="#44403c" stroke={palette.trim} strokeWidth="2.4" />
        <rect x="45" y="128" width="16" height="4" rx="2" fill="#d6d3d1" opacity="0.45" />
        <rect x="44" y="136.5" width="19" height="4" rx="2" fill={palette.downAccent} />

        {/* Right leg */}
        <rect x="80" y="114" width="11" height="16" rx="5" fill="#292524" stroke={palette.trim} strokeWidth="2" />
        <rect x="76" y="126" width="21" height="14" rx="6" fill="#44403c" stroke={palette.trim} strokeWidth="2.4" />
        <rect x="78" y="128" width="16" height="4" rx="2" fill="#d6d3d1" opacity="0.45" />
        <rect x="77" y="136.5" width="19" height="4" rx="2" fill={palette.upAccent} />
      </g>

      {/* Asymmetrical Antenna (distinctive silhouette!) */}
      <g>
        <rect x="83" y="29" width="10" height="7" rx="3" fill="#292524" stroke={palette.trim} strokeWidth="1.8" />
        <path
          d="M88 30 L94 16 L90 12"
          stroke="#d6d3d1"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="90" cy="11" r="6.5" fill={palette.downAccent} stroke={palette.trim} strokeWidth="2" />
        <circle cx="88" cy="9" r="2.2" fill="#ffffff" />
      </g>

      {/* Torso / Lower Yellow Armor Chassis */}
      <rect
        x="43"
        y="80"
        width="54"
        height="39"
        rx="15"
        fill={`url(#nv-shell-${uid})`}
        stroke={palette.trim}
        strokeWidth="3"
      />
      {/* Ivory chest armor bib plate */}
      <path
        d="M52 84 H88 C90 84 91 86 90 89 L84 109 C83 111 81 112 78 112 H62 C59 112 57 111 56 109 L50 89 C49 86 50 84 52 84 Z"
        fill={`url(#nv-ivory-${uid})`}
        stroke={palette.trim}
        strokeWidth="2"
      />
      {/* Glowing Gravity Energy Core */}
      <circle cx="70" cy="98" r="10.5" fill="#1c1917" stroke={palette.trim} strokeWidth="1.6" />
      <circle cx="70" cy="98" r="8" fill={isCelebrate ? '#065f46' : '#083344'} />
      <path
        d="M65 95 L70 102 L75 95"
        stroke={isCelebrate ? '#6ee7b7' : palette.downAccent}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="70" cy="94" r="1.5" fill={palette.upAccent} />

      {/* Mechanical Charcoal Neck Collar */}
      <rect x="57" y="76" width="26" height="9" rx="4" fill="#292524" stroke={palette.trim} strokeWidth="2" />

      {/* Ear Stabilizer Pods */}
      <rect x="28" y="47" width="11" height="22" rx="5" fill="#292524" stroke={palette.trim} strokeWidth="2.4" />
      <rect x="30.5" y="51" width="4" height="14" rx="2" fill={palette.downAccent} />
      <rect x="101" y="47" width="11" height="22" rx="5" fill="#292524" stroke={palette.trim} strokeWidth="2.4" />
      <rect x="105.5" y="51" width="4" height="14" rx="2" fill={palette.upAccent} />

      {/* Main Rounded Head (Ivory crown cap + Yellow cheek armor) */}
      <rect
        x="35"
        y="32"
        width="70"
        height="50"
        rx="22"
        fill={`url(#nv-ivory-${uid})`}
        stroke={palette.trim}
        strokeWidth="3.2"
      />
      {/* Lower yellow jaw band */}
      <path
        d="M36 62 C36 74 44 82 57 82 H83 C96 82 104 74 104 62 V68 C104 76 96 82 83 82 H57 C44 82 36 76 36 68 Z"
        fill={palette.shellMid}
      />
      <path d="M40 69 H100" stroke={palette.shellBot} strokeWidth="2.5" opacity="0.55" />
      {/* Subtle ivory crown highlight */}
      <path
        d="M48 39 C58 35 82 35 92 39"
        stroke="#ffffff"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Curved Dark Glass Visor */}
      <rect
        x="43"
        y="43"
        width="54"
        height="29"
        rx="13"
        fill={`url(#nv-visor-${uid})`}
        stroke="#44403c"
        strokeWidth="2"
      />
      {/* Specular diagonal visor sheen */}
      <path d="M49 47 H74 C76 47 74 52 70 53 H49 C47 52 47 47 49 47 Z" fill="rgba(255,255,255,0.16)" />

      {/* Expressive Digital Eyes */}
      {isCelebrate ? (
        <g stroke="#6ee7b7" strokeWidth="4.2" strokeLinecap="round" fill="none">
          <path d="M51 60 C54 53 60 53 63 60" />
          <path d="M77 60 C80 53 86 53 89 60" />
        </g>
      ) : (
        <g>
          <rect x="52" y="51.5" width="11.5" height="14" rx="5.5" fill={palette.downAccent} />
          <rect x="76.5" y="51.5" width="11.5" height="14" rx="5.5" fill={palette.downAccent} />
          <circle cx="55.5" cy="55" r="2.3" fill="#ffffff" />
          <circle cx="80" cy="55" r="2.3" fill="#ffffff" />
        </g>
      )}
    </svg>
  );
}

/**
 * Custom bold stylized logo lockup for the main menu — featuring an original
 * dual-polarity gravity chevron emblem integrated directly into the wordmark.
 */
export function GravityWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col items-start select-none" aria-label="Gravity Switch — Escape the Impossible">
      <div className="flex items-center gap-3">
        {/* Original interlocking polarity emblem */}
        <svg
          width={compact ? 42 : 54}
          height={compact ? 42 : 54}
          viewBox="0 0 56 56"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect x="3" y="3" width="50" height="50" rx="14" fill="#18181b" stroke="#facc15" strokeWidth="2.8" />
          <path
            d="M17 24 L28 13 L39 24"
            stroke="#a78bfa"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 32 L28 43 L39 32"
            stroke="#22d3ee"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="14" y="26.5" width="28" height="3" rx="1.5" fill="#facc15" />
        </svg>

        <div className="leading-[0.9]">
          <h1
            className={`font-display font-black tracking-tight text-amber-50 ${
              compact ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'
            }`}
            style={{ textShadow: '0 4px 0 #1c1917, 0 10px 26px rgba(0,0,0,0.5)' }}
          >
            GRAVITY
            <span className="block text-amber-400">SWITCH</span>
          </h1>
        </div>
      </div>

      <p
        className={`font-display font-bold tracking-[0.26em] uppercase text-cyan-300/95 ${
          compact ? 'mt-1.5 text-[11px] pl-[54px]' : 'mt-2.5 text-xs sm:text-sm pl-[66px]'
        }`}
      >
        Escape the Impossible
      </p>
    </div>
  );
}
