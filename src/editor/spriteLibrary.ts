// Built-in SVG data-URI spritesheets (with true alpha channels for Phaser 4.2 Glow/Shadow/Bloom filters)
// plus generated raster image assets from /src/assets/images/.

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

// 4-frame Hero Explorer Spritesheet (256x64, frameWidth: 64, frameHeight: 64)
const HERO_SHEET_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="64" viewBox="0 0 256 64">
  ${[0, 1, 2, 3].map((f) => {
    const ox = f * 64;
    const legL = f === 1 ? -6 : f === 3 ? 6 : 0;
    const legR = f === 1 ? 6 : f === 3 ? -6 : 0;
    const bob = f % 2 === 1 ? -2 : 0;
    const scarf = f === 1 ? 3 : f === 3 ? -2 : 0;
    return `
    <g transform="translate(${ox}, ${bob})">
      <!-- Cape / Scarf -->
      <path d="M22 30 Q10 ${34 + scarf} 6 ${42 + scarf} L14 ${46 + scarf} Q22 40 26 36 Z" fill="#f97316" stroke="#7c2d12" stroke-width="2"/>
      <!-- Back Leg -->
      <rect x="${25 + legR}" y="44" width="7" height="14" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
      <!-- Front Leg -->
      <rect x="${33 + legL}" y="44" width="7" height="14" rx="3" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <!-- Torso Armor -->
      <rect x="21" y="26" width="22" height="20" rx="5" fill="#0284c7" stroke="#0f172a" stroke-width="2"/>
      <rect x="26" y="30" width="12" height="6" rx="2" fill="#38bdf8"/>
      <!-- Helmet -->
      <circle cx="32" cy="18" r="12" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
      <!-- Visor -->
      <rect x="27" y="13" width="14" height="8" rx="3" fill="#0ea5e9" stroke="#0369a1" stroke-width="1.5"/>
      <rect x="30" y="15" width="7" height="2.5" rx="1" fill="#bae6fd"/>
      <!-- Antenna -->
      <line x1="24" y1="9" x2="20" y2="3" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
      <circle cx="20" cy="3" r="2.2" fill="#fbbf24"/>
    </g>`;
  }).join('')}
</svg>
`;

// 4-frame Spinning Golden Gem Spritesheet (160x40, frameWidth: 40, frameHeight: 40)
const COIN_SHEET_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="160" height="40" viewBox="0 0 160 40">
  ${[1, 0.72, 0.35, 0.72].map((sx, f) => {
    const ox = f * 40 + 20;
    return `
    <g transform="translate(${ox}, 20) scale(${sx}, 1)">
      <polygon points="0,-16 13,-4 9,15 -9,15 -13,-4" fill="#f59e0b" stroke="#78350f" stroke-width="2" stroke-linejoin="round"/>
      <polygon points="0,-12 9,-3 6,11 -6,11 -9,-3" fill="#fde047"/>
      <polygon points="0,-12 4,-3 0,4 -4,-3" fill="#fef9c3"/>
    </g>`;
  }).join('')}
</svg>
`;

// 2-frame Patrol Hover Drone Spritesheet (112x56, frameWidth: 56, frameHeight: 56)
const DRONE_SHEET_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="112" height="56" viewBox="0 0 112 56">
  ${[0, 1].map((f) => {
    const ox = f * 56;
    const flame = f === 0 ? 10 : 15;
    const glow = f === 0 ? '#ef4444' : '#fb7185';
    return `
    <g transform="translate(${ox}, 0)">
      <!-- Thruster Flame -->
      <polygon points="22,40 28,${40 + flame} 34,40" fill="#38bdf8" opacity="0.9"/>
      <!-- Side Wings -->
      <path d="M6 26 L16 20 L16 32 Z" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <path d="M50 26 L40 20 L40 32 Z" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <!-- Chassis -->
      <ellipse cx="28" cy="27" rx="16" ry="13" fill="#334155" stroke="#0f172a" stroke-width="2"/>
      <ellipse cx="28" cy="23" rx="12" ry="7" fill="#64748b"/>
      <!-- Scanner Eye -->
      <rect x="17" y="23" width="22" height="8" rx="4" fill="#0f172a"/>
      <circle cx="${f === 0 ? 25 : 31}" cy="27" r="3.2" fill="${glow}"/>
    </g>`;
  }).join('')}
</svg>
`;

// Glowing Star Spark Particle (32x32)
const SPARK_PARTICLE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <defs>
    <radialGradient id="g" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="45%" stop-color="#38bdf8" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="16" cy="16" r="15" fill="url(#g)"/>
  <polygon points="16,3 18.5,13.5 29,16 18.5,18.5 16,29 13.5,18.5 3,16 13.5,13.5" fill="#ffffff"/>
</svg>
`;

// Portal Rune Ring (96x96)
const PORTAL_RUNE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <defs>
    <radialGradient id="pg" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#0284c7" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#0369a1" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="48" cy="48" rx="34" ry="42" fill="url(#pg)"/>
  <ellipse cx="48" cy="48" rx="30" ry="38" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-dasharray="10 6"/>
  <ellipse cx="48" cy="48" rx="20" ry="28" fill="none" stroke="#f0f9ff" stroke-width="2"/>
</svg>
`;

// NineSlice UI Panel (96x96)
const UI_PANEL_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <rect x="2" y="2" width="92" height="92" rx="12" fill="#0f172a" fill-opacity="0.82" stroke="#38bdf8" stroke-width="3"/>
  <rect x="7" y="7" width="82" height="82" rx="8" fill="none" stroke="#1e293b" stroke-width="2"/>
  <circle cx="13" cy="13" r="2.5" fill="#7dd3fc"/>
  <circle cx="83" cy="13" r="2.5" fill="#7dd3fc"/>
  <circle cx="13" cy="83" r="2.5" fill="#7dd3fc"/>
  <circle cx="83" cy="83" r="2.5" fill="#7dd3fc"/>
</svg>
`;

export const GENERATED_ASSETS = {
  skyBackdrop: '/src/assets/images/phaser_sky_backdrop_1795514002020.jpg',
  stoneTile: '/src/assets/images/phaser_stone_tile_1795514002264.jpg',
  crateProp: '/src/assets/images/phaser_crate_prop_1795514001782.jpg',
  heroSheet: svgDataUri(HERO_SHEET_SVG),
  coinSheet: svgDataUri(COIN_SHEET_SVG),
  droneSheet: svgDataUri(DRONE_SHEET_SVG),
  sparkParticle: svgDataUri(SPARK_PARTICLE_SVG),
  portalRune: svgDataUri(PORTAL_RUNE_SVG),
  uiPanel: svgDataUri(UI_PANEL_SVG),
} as const;
