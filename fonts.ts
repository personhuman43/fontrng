import type { FontDef, RarityTier, CutsceneArchetype } from './types.ts';

interface RawFontSeed {
  name: string;
  googleFont?: string;
  family?: string;
  category: FontDef['category'];
  rarity: number;
  accentColor?: string;
  secondaryColor?: string;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  letterSpacing?: string;
  tagline?: string;
  isSymbolFont?: boolean;
  shopExclusive?: boolean;
  questExclusive?: boolean;
}

const TIER_PALETTES: Record<RarityTier, [string, string][]> = {
  Common: [
    ['#3F3F46', '#71717A'],
    ['#334155', '#64748B'],
    ['#44403C', '#78716C'],
    ['#1F2937', '#6B7280'],
  ],
  Uncommon: [
    ['#0F766E', '#14B8A6'],
    ['#15803D', '#22C55E'],
    ['#0369A1', '#0EA5E9'],
    ['#4D7C0F', '#84CC16'],
  ],
  Rare: [
    ['#1D4ED8', '#60A5FA'],
    ['#0E7490', '#22D3EE'],
    ['#4338CA', '#818CF8'],
    ['#0F766E', '#2DD4BF'],
  ],
  Epic: [
    ['#7E22CE', '#C084FC'],
    ['#BE185D', '#F472B6'],
    ['#6D28D9', '#A78BFA'],
    ['#9D174D', '#FB7185'],
  ],
  Legendary: [
    ['#B45309', '#FBBF24'],
    ['#C2410C', '#FB923C'],
    ['#A16207', '#FDE047'],
    ['#B91C1C', '#F87171'],
  ],
  Mythic: [
    ['#DC2626', '#FDE047'],
    ['#9333EA', '#38BDF8'],
    ['#E11D48', '#F59E0B'],
    ['#0284C7', '#A855F7'],
  ],
  Transcendent: [
    ['#06B6D4', '#F43F5E'],
    ['#F59E0B', '#EC4899'],
    ['#10B981', '#6366F1'],
    ['#F43F5E', '#FACC15'],
  ],
  Apex: [['#FACC15', '#FFFFFF']],
};

const TAGLINES: Record<RarityTier, string[]> = {
  Common: [
    'Clean ink on fresh newsprint.',
    'Reliable lead type from the press floor.',
    'Everyday legibility, sharp kerning.',
    'Crisp glyph rhythm for daily drafts.',
  ],
  Uncommon: [
    'Cut with deliberate counters and steady stroke.',
    'A foundry sleeper prized by bookmakers.',
    'Balanced geometry with unmistakable voice.',
    'Stamped cleanly into archival stock.',
  ],
  Rare: [
    'A resonant specimen — the press shudders.',
    'Hand-cut punches gleam under foundry light.',
    'Rare kerning architecture enters the vault.',
    'Ink crystallizes into living typographic form.',
  ],
  Epic: [
    'Gilded matrices lock into celestial alignment.',
    'An unmistakable masterpiece of the type foundry.',
    'Every ascender cuts like tempered brass.',
    'The vault echoes with harmonic letterforms.',
  ],
  Legendary: [
    'Molten gold pours into ancient letter molds.',
    'Legends speak of a typeface carved by lightning.',
    'Spire-tall serifs pierce the drafting horizon.',
    'A crown jewel of typographic alchemy.',
  ],
  Mythic: [
    'Light bends around its impossible bezier curves.',
    'Forged beyond the edge of mortal kerning.',
    'The alphabet fractures to make room for this glyph.',
    'Cosmic typography awakened from deep ink.',
  ],
  Transcendent: [
    'Language itself dissolves into pure geometry.',
    'Dimensions fold along its golden baseline.',
    'An artifact from the Library of Infinite Type.',
    'Time pauses at the stroke of its terminal.',
  ],
  Apex: ['THE ULTIMATE GLYPH SINGULARITY · ✋︎ ✌︎ ☠︎ ☀︎ ❄︎ ✦ ❖ ⌘'],
};

export function getRarityTier(rarity: number): RarityTier {
  if (rarity >= 2_500_000_000) return 'Apex';
  if (rarity >= 100_000_000) return 'Transcendent';
  if (rarity >= 1_000_000) return 'Mythic';
  if (rarity >= 100_000) return 'Legendary';
  if (rarity >= 10_000) return 'Epic';
  if (rarity >= 1_000) return 'Rare';
  if (rarity >= 50) return 'Uncommon';
  return 'Common';
}

export function getCutsceneArchetype(rarity: number): CutsceneArchetype {
  if (rarity >= 2_500_000_000) return 'wingdings';
  if (rarity >= 100_000_000) return 'tesseract';
  if (rarity >= 1_000_000) return 'eclipse';
  if (rarity >= 100_000) return 'spire';
  if (rarity >= 10_000) return 'astrolabe';
  return 'monolith';
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Curated rollable font catalog spanning 1 in 2 all the way to Wingdings (1 in 2,500,000,000).
 * Every font has a distinct rarity and unique styling/Google Font family.
 */
const RAW_FONTS: RawFontSeed[] = [
  // ===== COMMON (1 in 2 to 1 in 49) — 24 fonts =====
  { name: 'System Sans', family: 'system-ui, sans-serif', category: 'Sans', rarity: 2 },
  { name: 'Arial', family: 'Arial, Helvetica, sans-serif', category: 'Sans', rarity: 3 },
  { name: 'Helvetica', family: '"Helvetica Neue", Helvetica, Arial, sans-serif', category: 'Sans', rarity: 4 },
  { name: 'Verdana', family: 'Verdana, Geneva, sans-serif', category: 'Sans', rarity: 5 },
  { name: 'Tahoma', family: 'Tahoma, Geneva, sans-serif', category: 'Sans', rarity: 6 },
  { name: 'Trebuchet MS', family: '"Trebuchet MS", sans-serif', category: 'Sans', rarity: 7 },
  { name: 'Times New Roman', family: '"Times New Roman", Times, serif', category: 'Serif', rarity: 8 },
  { name: 'Georgia', family: 'Georgia, serif', category: 'Serif', rarity: 9 },
  { name: 'Courier New', family: '"Courier New", Courier, monospace', category: 'Mono', rarity: 10 },
  { name: 'Open Sans', googleFont: 'Open Sans', category: 'Sans', rarity: 11 },
  { name: 'Lato', googleFont: 'Lato', category: 'Sans', rarity: 12 },
  { name: 'Montserrat', googleFont: 'Montserrat', category: 'Sans', rarity: 13 },
  { name: 'Poppins', googleFont: 'Poppins', category: 'Sans', rarity: 14 },
  { name: 'Nunito', googleFont: 'Nunito', category: 'Sans', rarity: 15 },
  { name: 'Raleway', googleFont: 'Raleway', category: 'Sans', rarity: 16 },
  { name: 'Ubuntu', googleFont: 'Ubuntu', category: 'Sans', rarity: 17 },
  { name: 'Merriweather', googleFont: 'Merriweather', category: 'Serif', rarity: 18 },
  { name: 'PT Serif', googleFont: 'PT Serif', category: 'Serif', rarity: 20 },
  { name: 'Rubik', googleFont: 'Rubik', category: 'Sans', rarity: 22 },
  { name: 'Quicksand', googleFont: 'Quicksand', category: 'Sans', rarity: 23 },
  { name: 'Fira Sans', googleFont: 'Fira Sans', category: 'Sans', rarity: 29 },
  { name: 'Noto Sans', googleFont: 'Noto Sans', category: 'Sans', rarity: 30 },
  { name: 'DM Sans', googleFont: 'DM Sans', category: 'Sans', rarity: 32 },
  { name: 'Exo 2', googleFont: 'Exo 2', category: 'Sans', rarity: 44 },

  // ===== UNCOMMON (1 in 50 to 1 in 999) — 20 fonts =====
  { name: 'Bitter', googleFont: 'Bitter', category: 'Serif', rarity: 50 },
  { name: 'Lora', googleFont: 'Lora', category: 'Serif', rarity: 55 },
  { name: 'Libre Baskerville', googleFont: 'Libre Baskerville', category: 'Serif', rarity: 60 },
  { name: 'Crimson Text', googleFont: 'Crimson Text', category: 'Serif', rarity: 65 },
  { name: 'EB Garamond', googleFont: 'EB Garamond', category: 'Serif', rarity: 70 },
  { name: 'Arvo', googleFont: 'Arvo', category: 'Serif', rarity: 80 },
  { name: 'Spectral', googleFont: 'Spectral', category: 'Serif', rarity: 100 },
  { name: 'IBM Plex Sans', googleFont: 'IBM Plex Sans', category: 'Sans', rarity: 130 },
  { name: 'JetBrains Mono', googleFont: 'JetBrains Mono', category: 'Mono', rarity: 150 },
  { name: 'Fira Code', googleFont: 'Fira Code', category: 'Mono', rarity: 160 },
  { name: 'Source Code Pro', googleFont: 'Source Code Pro', category: 'Mono', rarity: 170 },
  { name: 'Space Mono', googleFont: 'Space Mono', category: 'Mono', rarity: 180 },
  { name: 'Cousine', googleFont: 'Cousine', category: 'Mono', rarity: 215 },
  { name: 'Oswald', googleFont: 'Oswald', category: 'Display', rarity: 260 },
  { name: 'Bebas Neue', googleFont: 'Bebas Neue', category: 'Display', rarity: 275 },
  { name: 'Anton', googleFont: 'Anton', category: 'Display', rarity: 290 },
  { name: 'Fredoka', googleFont: 'Fredoka', category: 'Display', rarity: 380 },
  { name: 'Josefin Sans', googleFont: 'Josefin Sans', category: 'Sans', rarity: 525 },
  { name: 'Comic Sans MS', family: '"Comic Sans MS", "Comic Neue", cursive', googleFont: 'Comic Neue', category: 'Handwriting', rarity: 975 },
  { name: 'Papyrus', family: 'Papyrus, "Macondo", fantasy', googleFont: 'Macondo', category: 'Display', rarity: 990 },

  // ===== RARE (1 in 1,000 to 1 in 9,999) — 12 fonts [3D CUTSCENES START HERE!] =====
  { name: 'Playfair Display', googleFont: 'Playfair Display', category: 'Serif', rarity: 1_000, accentColor: '#2563EB', secondaryColor: '#93C5FD' },
  { name: 'Bricolage Grotesque', googleFont: 'Bricolage Grotesque', category: 'Display', rarity: 1_300, accentColor: '#4F46E5', secondaryColor: '#A5B4FC' },
  { name: 'Cormorant Garamond', googleFont: 'Cormorant Garamond', category: 'Serif', rarity: 1_450, accentColor: '#1D4ED8', secondaryColor: '#60A5FA' },
  { name: 'Bodoni Moda', googleFont: 'Bodoni Moda', category: 'Serif', rarity: 1_600, accentColor: '#0F172A', secondaryColor: '#38BDF8' },
  { name: 'Pacifico', googleFont: 'Pacifico', category: 'Handwriting', rarity: 1_750, accentColor: '#0284C7', secondaryColor: '#7DD3FC' },
  { name: 'Dancing Script', googleFont: 'Dancing Script', category: 'Handwriting', rarity: 1_900, accentColor: '#0369A1', secondaryColor: '#38BDF8' },
  { name: 'Lobster', googleFont: 'Lobster', category: 'Display', rarity: 2_100, accentColor: '#DC2626', secondaryColor: '#FCA5A5' },
  { name: 'Caveat', googleFont: 'Caveat', category: 'Handwriting', rarity: 2_300, accentColor: '#0F766E', secondaryColor: '#5EEAD4' },
  { name: 'Great Vibes', googleFont: 'Great Vibes', category: 'Handwriting', rarity: 2_750, accentColor: '#4338CA', secondaryColor: '#C7D2FE' },
  { name: 'Permanent Marker', googleFont: 'Permanent Marker', category: 'Handwriting', rarity: 3_250, accentColor: '#1E293B', secondaryColor: '#94A3B8' },
  { name: 'Special Elite', googleFont: 'Special Elite', category: 'Mono', rarity: 3_650 },
  { name: 'Amatic SC', googleFont: 'Amatic SC', category: 'Handwriting', rarity: 4_000, accentColor: '#0F766E', secondaryColor: '#99F6E4' },

  // ===== EPIC (1 in 10,000 to 1 in 99,999) — 36 fonts =====
  { name: 'Cinzel', googleFont: 'Cinzel', category: 'Serif', rarity: 10_000, accentColor: '#9333EA', secondaryColor: '#E9D5FF' },
  { name: 'Orbitron', googleFont: 'Orbitron', category: 'Display', rarity: 11_500, accentColor: '#7C3AED', secondaryColor: '#38BDF8' },
  { name: 'Chakra Petch', googleFont: 'Chakra Petch', category: 'Display', rarity: 13_000, accentColor: '#6D28D9', secondaryColor: '#C4B5FD' },
  { name: 'Oxanium', googleFont: 'Oxanium', category: 'Display', rarity: 14_500, accentColor: '#A21CAF', secondaryColor: '#F0ABFC' },
  { name: 'Audiowide', googleFont: 'Audiowide', category: 'Display', rarity: 16_000, accentColor: '#BE185D', secondaryColor: '#F9A8D4' },
  { name: 'Syncopate', googleFont: 'Syncopate', category: 'Display', rarity: 18_000 },
  { name: 'Michroma', googleFont: 'Michroma', category: 'Display', rarity: 20_000 },
  { name: 'Electrolize', googleFont: 'Electrolize', category: 'Display', rarity: 22_000 },
  { name: 'Saira Stencil One', googleFont: 'Saira Stencil One', category: 'Display', rarity: 24_000 },
  { name: 'Black Ops One', googleFont: 'Black Ops One', category: 'Display', rarity: 26_000 },
  { name: 'Bungee', googleFont: 'Bungee', category: 'Display', rarity: 28_000 },
  { name: 'Bungee Shade', googleFont: 'Bungee Shade', category: 'Display', rarity: 30_000 },
  { name: 'Press Start 2P', googleFont: 'Press Start 2P', category: 'Mono', rarity: 33_000 },
  { name: 'VT323', googleFont: 'VT323', category: 'Mono', rarity: 36_000 },
  { name: 'Silkscreen', googleFont: 'Silkscreen', category: 'Mono', rarity: 39_000 },
  { name: 'DotGothic16', googleFont: 'DotGothic16', category: 'Mono', rarity: 42_000 },
  { name: 'Pixelify Sans', googleFont: 'Pixelify Sans', category: 'Display', rarity: 45_000 },
  { name: 'Major Mono Display', googleFont: 'Major Mono Display', category: 'Mono', rarity: 48_000 },
  { name: 'Syne', googleFont: 'Syne', category: 'Display', rarity: 52_000 },
  { name: 'Syne Mono', googleFont: 'Syne Mono', category: 'Mono', rarity: 56_000 },
  { name: 'Abril Fatface', googleFont: 'Abril Fatface', category: 'Display', rarity: 60_000 },
  { name: 'Yeseva One', googleFont: 'Yeseva One', category: 'Serif', rarity: 64_000 },
  { name: 'Poiret One', googleFont: 'Poiret One', category: 'Display', rarity: 68_000 },
  { name: 'Limelight', googleFont: 'Limelight', category: 'Display', rarity: 72_000 },
  { name: 'Monoton', googleFont: 'Monoton', category: 'Display', rarity: 76_000 },
  { name: 'Fascinate', googleFont: 'Fascinate', category: 'Display', rarity: 80_000 },
  { name: 'Shrikhand', googleFont: 'Shrikhand', category: 'Display', rarity: 84_000 },
  { name: 'Bangers', googleFont: 'Bangers', category: 'Display', rarity: 88_000 },
  { name: 'Creepster', googleFont: 'Creepster', category: 'Gothic', rarity: 92_000 },
  { name: 'Nosifer', googleFont: 'Nosifer', category: 'Gothic', rarity: 95_000 },
  { name: 'Butcherman', googleFont: 'Butcherman', category: 'Gothic', rarity: 98_000 },

  // ===== LEGENDARY (1 in 100,000 to 1 in 999,999) — 30 fonts =====
  { name: 'Cinzel Decorative', googleFont: 'Cinzel Decorative', category: 'Serif', rarity: 100_000, accentColor: '#D97706', secondaryColor: '#FEF08A' },
  { name: 'Uncial Antiqua', googleFont: 'Uncial Antiqua', category: 'Gothic', rarity: 120_000 },
  { name: 'UnifrakturMaguntia', googleFont: 'UnifrakturMaguntia', category: 'Gothic', rarity: 140_000 },
  { name: 'UnifrakturCook', googleFont: 'UnifrakturCook', category: 'Gothic', rarity: 160_000 },
  { name: 'Pirata One', googleFont: 'Pirata One', category: 'Gothic', rarity: 185_000 },
  { name: 'MedievalSharp', googleFont: 'MedievalSharp', category: 'Gothic', rarity: 210_000 },
  { name: 'Almendra Display', googleFont: 'Almendra Display', category: 'Gothic', rarity: 240_000 },
  { name: 'Germania One', googleFont: 'Germania One', category: 'Gothic', rarity: 270_000 },
  { name: 'New Rocker', googleFont: 'New Rocker', category: 'Gothic', rarity: 300_000 },
  { name: 'Metal Mania', googleFont: 'Metal Mania', category: 'Gothic', rarity: 335_000 },
  { name: 'Fruktur', googleFont: 'Fruktur', category: 'Gothic', rarity: 370_000 },
  { name: 'Rye', googleFont: 'Rye', category: 'Display', rarity: 405_000 },
  { name: 'Ewert', googleFont: 'Ewert', category: 'Display', rarity: 440_000 },
  { name: 'Smokum', googleFont: 'Smokum', category: 'Display', rarity: 480_000 },
  { name: 'Vast Shadow', googleFont: 'Vast Shadow', category: 'Display', rarity: 520_000 },
  { name: 'Sancreek', googleFont: 'Sancreek', category: 'Display', rarity: 560_000 },
  { name: 'Bungee Inline', googleFont: 'Bungee Inline', category: 'Display', rarity: 600_000 },
  { name: 'Faster One', googleFont: 'Faster One', category: 'Display', rarity: 640_000 },
  { name: 'Rampart One', googleFont: 'Rampart One', category: 'Display', rarity: 685_000 },
  { name: 'Train One', googleFont: 'Train One', category: 'Display', rarity: 730_000 },
  { name: 'Tourney', googleFont: 'Tourney', category: 'Display', rarity: 775_000 },
  { name: 'Plaster', googleFont: 'Plaster', category: 'Display', rarity: 820_000 },
  { name: 'Megrim', googleFont: 'Megrim', category: 'Display', rarity: 865_000 },
  { name: 'Rubik Glitch', googleFont: 'Rubik Glitch', category: 'Display', rarity: 910_000 },
  { name: 'Rubik Moonrocks', googleFont: 'Rubik Moonrocks', category: 'Display', rarity: 950_000 },
  { name: 'Rubik Wet Paint', googleFont: 'Rubik Wet Paint', category: 'Display', rarity: 990_000 },

  // ===== MYTHIC (1 in 1,000,000 to 1 in 99,999,999) — 26 fonts =====
  { name: 'Rubik Vinyl', googleFont: 'Rubik Vinyl', category: 'Display', rarity: 1_000_000, accentColor: '#EF4444', secondaryColor: '#FDE047' },
  { name: 'Rubik Iso', googleFont: 'Rubik Iso', category: 'Display', rarity: 1_250_000 },
  { name: 'Rubik Burned', googleFont: 'Rubik Burned', category: 'Display', rarity: 1_600_000 },
  { name: 'Rubik Maze', googleFont: 'Rubik Maze', category: 'Display', rarity: 2_000_000 },
  { name: 'Rubik Microbe', googleFont: 'Rubik Microbe', category: 'Display', rarity: 2_500_000 },
  { name: 'Rubik Puddles', googleFont: 'Rubik Puddles', category: 'Display', rarity: 3_200_000 },
  { name: 'Rubik Pixels', googleFont: 'Rubik Pixels', category: 'Display', rarity: 4_000_000 },
  { name: 'Rubik Broken Fax', googleFont: 'Rubik Broken Fax', category: 'Display', rarity: 5_000_000 },
  { name: 'Nabla', googleFont: 'Nabla', category: 'Display', rarity: 6_500_000 },
  { name: 'Bungee Spice', googleFont: 'Bungee Spice', category: 'Display', rarity: 8_000_000 },
  { name: 'Foldit', googleFont: 'Foldit', category: 'Display', rarity: 10_000_000 },
  { name: 'Honk', googleFont: 'Honk', category: 'Display', rarity: 12_500_000 },
  { name: 'Kalnia Glaze', googleFont: 'Kalnia Glaze', category: 'Display', rarity: 16_000_000 },
  { name: 'Sixtyfour', googleFont: 'Sixtyfour', category: 'Mono', rarity: 20_000_000 },
  { name: 'Workbench', googleFont: 'Workbench', category: 'Mono', rarity: 25_000_000 },
  { name: 'Jacquard 12', googleFont: 'Jacquard 12', category: 'Gothic', rarity: 32_000_000 },
  { name: 'Jacquard 24', googleFont: 'Jacquard 24', category: 'Gothic', rarity: 40_000_000 },
  { name: 'Micro 5', googleFont: 'Micro 5', category: 'Mono', rarity: 50_000_000 },
  { name: 'Jersey 10', googleFont: 'Jersey 10', category: 'Display', rarity: 62_000_000 },
  { name: 'Coral Pixels', googleFont: 'Silkscreen', category: 'Display', rarity: 75_000_000, letterSpacing: '0.08em' },
  { name: 'Doto', googleFont: 'Doto', category: 'Mono', rarity: 88_000_000 },

  // ===== TRANSCENDENT (1 in 100,000,000 to 1 in 1,999,999,999) — 18 fonts =====
  { name: 'Obsidian Didot', googleFont: 'Bodoni Moda', category: 'Serif', rarity: 100_000_000, fontWeight: 700, letterSpacing: '0.06em', accentColor: '#F43F5E', secondaryColor: '#38BDF8' },
  { name: 'Astral Uncial', googleFont: 'Uncial Antiqua', category: 'Gothic', rarity: 135_000_000, letterSpacing: '0.05em' },
  { name: 'Solaris Monoton', googleFont: 'Monoton', category: 'Display', rarity: 175_000_000, letterSpacing: '0.08em' },
  { name: 'Chrono Orbitron', googleFont: 'Orbitron', category: 'Display', rarity: 225_000_000, fontWeight: 700, letterSpacing: '0.1em' },
  { name: 'Hyperion Cinzel', googleFont: 'Cinzel Decorative', category: 'Serif', rarity: 300_000_000, fontWeight: 700, letterSpacing: '0.08em' },
  { name: 'Eclipse Fraktur', googleFont: 'UnifrakturMaguntia', category: 'Gothic', rarity: 400_000_000, letterSpacing: '0.04em' },
  { name: 'Quantum Silkscreen', googleFont: 'Silkscreen', category: 'Mono', rarity: 525_000_000, letterSpacing: '0.06em' },
  { name: 'Aether Megrim', googleFont: 'Megrim', category: 'Display', rarity: 675_000_000, fontWeight: 700, letterSpacing: '0.1em' },
  { name: 'Vortex Syne', googleFont: 'Syne', category: 'Display', rarity: 850_000_000, fontWeight: 800, letterSpacing: '0.05em' },
  { name: 'Seraphim Cormorant', googleFont: 'Cormorant Garamond', category: 'Serif', rarity: 1_000_000_000, fontStyle: 'italic', fontWeight: 700, letterSpacing: '0.04em' },
  { name: 'Singularity JetBrains', googleFont: 'JetBrains Mono', category: 'Mono', rarity: 1_250_000_000, fontWeight: 700, letterSpacing: '0.09em' },
  { name: 'Celestial Garamond', googleFont: 'EB Garamond', category: 'Serif', rarity: 1_500_000_000, fontStyle: 'italic', fontWeight: 700, letterSpacing: '0.05em' },
  { name: 'Void Press Start', googleFont: 'Press Start 2P', category: 'Mono', rarity: 1_750_000_000, letterSpacing: '0.04em' },
  { name: 'Omnicron Glitch', googleFont: 'Rubik Glitch', category: 'Display', rarity: 2_000_000_000, letterSpacing: '0.06em' },

  // ===== ADDITIONAL HIGH-RARITY FOUNDRY SPECIMENS (1 in 10,000+) =====
  { name: 'Eater', googleFont: 'Eater', category: 'Gothic', rarity: 12_200 },
  { name: 'Flavors', googleFont: 'Flavors', category: 'Display', rarity: 15_200 },
  { name: 'Glass Antiqua', googleFont: 'Glass Antiqua', category: 'Serif', rarity: 17_200 },
  { name: 'Goblin One', googleFont: 'Goblin One', category: 'Display', rarity: 19_200 },
  { name: 'Gorditas', googleFont: 'Gorditas', category: 'Display', rarity: 21_200 },
  { name: 'Hanalei Fill', googleFont: 'Hanalei Fill', category: 'Display', rarity: 23_200 },
  { name: 'Kranky', googleFont: 'Kranky', category: 'Handwriting', rarity: 25_200 },
  { name: 'Macondo Swash Caps', googleFont: 'Macondo Swash Caps', category: 'Display', rarity: 27_200 },
  { name: 'Miltonian', googleFont: 'Miltonian', category: 'Display', rarity: 29_200 },
  { name: 'Nosifer Caps', googleFont: 'Nosifer', category: 'Gothic', rarity: 31_500, letterSpacing: '0.07em' },
  { name: 'Piedra', googleFont: 'Piedra', category: 'Display', rarity: 34_500 },
  { name: 'Ribeye Marrow', googleFont: 'Ribeye Marrow', category: 'Display', rarity: 37_500 },
  { name: 'Salsa', googleFont: 'Salsa', category: 'Display', rarity: 40_500 },
  { name: 'Sevillana', googleFont: 'Sevillana', category: 'Display', rarity: 43_500 },
  { name: 'Snowburst One', googleFont: 'Snowburst One', category: 'Display', rarity: 46_500 },
  { name: 'Spicy Rice', googleFont: 'Spicy Rice', category: 'Display', rarity: 50_000 },
  { name: 'Spirax', googleFont: 'Spirax', category: 'Display', rarity: 54_000 },
  { name: 'Supermercado One', googleFont: 'Supermercado One', category: 'Display', rarity: 58_000 },
  { name: 'Trade Winds', googleFont: 'Trade Winds', category: 'Display', rarity: 62_000 },
  { name: 'Underdog', googleFont: 'Underdog', category: 'Display', rarity: 66_000 },
  { name: 'Unlock', googleFont: 'Unlock', category: 'Display', rarity: 70_000 },
  { name: 'Warnes', googleFont: 'Warnes', category: 'Display', rarity: 74_000 },
  { name: 'Wellfleet', googleFont: 'Wellfleet', category: 'Serif', rarity: 78_000 },
  { name: 'ZCOOL KuaiLe', googleFont: 'ZCOOL KuaiLe', category: 'Display', rarity: 82_000 },
  { name: 'Bungee Tint', googleFont: 'Bungee', category: 'Display', rarity: 86_000, letterSpacing: '0.06em' },
  { name: 'Ceviche One', googleFont: 'Ceviche One', category: 'Display', rarity: 90_000 },
  { name: 'chicle', googleFont: 'Chicle', category: 'Display', rarity: 94_000 },
  { name: 'Diplomata SC', googleFont: 'Diplomata SC', category: 'Serif', rarity: 110_000 },
  { name: 'Dr Sugiyama', googleFont: 'Dr Sugiyama', category: 'Handwriting', rarity: 130_000 },
  { name: 'Emblema One', googleFont: 'Emblema One', category: 'Display', rarity: 150_000 },
  { name: 'Erica One', googleFont: 'Erica One', category: 'Display', rarity: 172_000 },
  { name: 'Fascinate Inline', googleFont: 'Fascinate Inline', category: 'Display', rarity: 198_000 },
  { name: 'Federant', googleFont: 'Federant', category: 'Display', rarity: 225_000 },
  { name: 'Fontdiner Swanky', googleFont: 'Fontdiner Swanky', category: 'Display', rarity: 255_000 },
  { name: 'GFS Neohellenic', googleFont: 'GFS Neohellenic', category: 'Sans', rarity: 285_000 },
  { name: 'Jacques Francois Shadow', googleFont: 'Jacques Francois Shadow', category: 'Serif', rarity: 318_000 },
  { name: 'Kenia', googleFont: 'Kenia', category: 'Display', rarity: 352_000 },
  { name: 'Kirang Haerang', googleFont: 'Kirang Haerang', category: 'Display', rarity: 388_000 },
  { name: 'Kumar One Outline', googleFont: 'Kumar One Outline', category: 'Display', rarity: 422_000 },
  { name: 'Londrina Shadow', googleFont: 'Londrina Shadow', category: 'Display', rarity: 460_000 },
  { name: 'Londrina Sketch', googleFont: 'Londrina Sketch', category: 'Display', rarity: 500_000 },
  { name: 'Miltonian Tattoo', googleFont: 'Miltonian Tattoo', category: 'Display', rarity: 540_000 },
  { name: 'Modern Antiqua', googleFont: 'Modern Antiqua', category: 'Serif', rarity: 580_000 },
  { name: 'Moo Lah Lah', googleFont: 'Moo Lah Lah', category: 'Display', rarity: 620_000 },
  { name: 'Passero One', googleFont: 'Passero One', category: 'Display', rarity: 662_000 },
  { name: 'Ribeye', googleFont: 'Ribeye', category: 'Display', rarity: 708_000 },
  { name: 'Sarpanch', googleFont: 'Sarpanch', category: 'Display', rarity: 752_000 },
  { name: 'Shojumaru', googleFont: 'Shojumaru', category: 'Display', rarity: 798_000 },
  { name: 'Stalinist One', googleFont: 'Stalinist One', category: 'Display', rarity: 842_000 },
  { name: 'Zeyada', googleFont: 'Zeyada', category: 'Handwriting', rarity: 888_000 },
  { name: 'Nova Cut', googleFont: 'Nova Cut', category: 'Display', rarity: 930_000 },
  { name: 'Joti One', googleFont: 'Joti One', category: 'Display', rarity: 970_000 },
  { name: 'Barrio', googleFont: 'Barrio', category: 'Display', rarity: 1_400_000 },
  { name: 'Barriecito', googleFont: 'Barriecito', category: 'Display', rarity: 1_800_000 },
  { name: 'Bungee Spice Prime', googleFont: 'Bungee Spice', category: 'Display', rarity: 2_800_000, letterSpacing: '0.07em' },
  { name: 'Monoton Chrome', googleFont: 'Monoton', category: 'Display', rarity: 4_500_000, letterSpacing: '0.09em' },
  { name: 'Rampart Prism', googleFont: 'Rampart One', category: 'Display', rarity: 7_200_000, letterSpacing: '0.06em' },
  { name: 'Train Astral', googleFont: 'Train One', category: 'Display', rarity: 11_000_000, letterSpacing: '0.05em' },
  { name: 'Diplomata Imperial', googleFont: 'Diplomata SC', category: 'Serif', rarity: 18_000_000, letterSpacing: '0.06em' },
  { name: 'Unifraktur Sovereign', googleFont: 'UnifrakturCook', category: 'Gothic', rarity: 28_000_000, letterSpacing: '0.05em' },
  { name: 'Sixtyfour Hyper', googleFont: 'Sixtyfour', category: 'Mono', rarity: 45_000_000, letterSpacing: '0.05em' },
  { name: 'Jacquard Relic', googleFont: 'Jacquard 24', category: 'Gothic', rarity: 68_000_000, letterSpacing: '0.05em' },
  { name: 'Nabla Sovereign', googleFont: 'Nabla', category: 'Display', rarity: 115_000_000, letterSpacing: '0.06em' },
  { name: 'Kalnia Apotheosis', googleFont: 'Kalnia Glaze', category: 'Display', rarity: 260_000_000, letterSpacing: '0.05em' },
  { name: 'Honk Singularity', googleFont: 'Honk', category: 'Display', rarity: 460_000_000, letterSpacing: '0.06em' },
  { name: 'Doto Quantum', googleFont: 'Doto', category: 'Mono', rarity: 760_000_000, fontWeight: 700, letterSpacing: '0.08em' },

  // ===== DAILY SHOP EXCLUSIVE FONTS (Not rollable via RNG) — 6 fonts =====
  { name: 'Knewave', googleFont: 'Knewave', category: 'Display', rarity: 25_000, accentColor: '#D97706', secondaryColor: '#FDE68A', shopExclusive: true },
  { name: 'Bungee Outline', googleFont: 'Bungee Outline', category: 'Display', rarity: 65_000, accentColor: '#9333EA', secondaryColor: '#E9D5FF', shopExclusive: true },
  { name: 'Black Han Sans', googleFont: 'Black Han Sans', category: 'Display', rarity: 150_000, accentColor: '#EA580C', secondaryColor: '#FED7AA', shopExclusive: true },
  { name: 'Frijole', googleFont: 'Frijole', category: 'Display', rarity: 380_000, accentColor: '#B45309', secondaryColor: '#FEF08A', shopExclusive: true },
  { name: 'Monofett', googleFont: 'Monofett', category: 'Display', rarity: 1_200_000, accentColor: '#DC2626', secondaryColor: '#FDE047', shopExclusive: true },
  { name: 'Codystar', googleFont: 'Codystar', category: 'Display', rarity: 4_500_000, accentColor: '#0284C7', secondaryColor: '#FACC15', shopExclusive: true },

  // ===== QUESTLINE EXCLUSIVE FONTS (Not rollable via RNG) — 3 fonts =====
  { name: 'Horacio Sovereign', googleFont: 'Cinzel Decorative', category: 'Serif', rarity: 500_000_000, fontWeight: 700, letterSpacing: '0.07em', accentColor: '#4F46E5', secondaryColor: '#A5B4FC', questExclusive: true },
  { name: 'Michael Elixir', googleFont: 'Almendra Display', category: 'Gothic', rarity: 650_000_000, letterSpacing: '0.05em', accentColor: '#059669', secondaryColor: '#6EE7B7', questExclusive: true },
  { name: 'Vincent Omnis', googleFont: 'UnifrakturMaguntia', category: 'Gothic', rarity: 1_000_000_000, letterSpacing: '0.05em', accentColor: '#E11D48', secondaryColor: '#FDE047', questExclusive: true },

  // ===== APEX (1 in 2,500,000,000) — THE RAREST FONT IN THE GAME =====
  {
    name: 'Wingdings',
    family: 'Wingdings, "Noto Sans Symbols 2", "Segoe UI Symbol", fantasy',
    googleFont: 'Noto Sans Symbols 2',
    category: 'Symbol',
    rarity: 2_500_000_000,
    accentColor: '#FACC15',
    secondaryColor: '#FFFFFF',
    letterSpacing: '0.1em',
    tagline: 'THE ULTIMATE GLYPH SINGULARITY · 1 IN 2,500,000,000',
    isSymbolFont: true,
  },
];

// Normalize names (e.g., capitalize 'Chicle') and build sorted FontDef catalog
const BUILT_FONTS: FontDef[] = RAW_FONTS.map((seed) => {
  const cleanName = seed.name === 'chicle' ? 'Chicle' : seed.name;
  const id = slugify(cleanName);
  const tier = getRarityTier(seed.rarity);
  const hash = hashString(id + ':' + seed.rarity);
  const paletteChoices = TIER_PALETTES[tier];
  const [fallbackAccent, fallbackSecondary] = paletteChoices[hash % paletteChoices.length];
  const tagChoices = TAGLINES[tier];
  const fallbackTagline = tagChoices[hash % tagChoices.length];

  const family =
    seed.family ??
    `"${seed.googleFont ?? cleanName}", ${
      seed.category === 'Serif'
        ? 'Georgia, serif'
        : seed.category === 'Mono'
        ? '"JetBrains Mono", monospace'
        : seed.category === 'Handwriting'
        ? 'cursive'
        : 'system-ui, sans-serif'
    }`;

  return {
    id,
    name: cleanName,
    family,
    googleFont: seed.googleFont,
    rarity: seed.rarity,
    tier,
    category: seed.category,
    accentColor: seed.accentColor ?? fallbackAccent,
    secondaryColor: seed.secondaryColor ?? fallbackSecondary,
    fontWeight: seed.fontWeight,
    fontStyle: seed.fontStyle,
    letterSpacing: seed.letterSpacing,
    tagline: seed.tagline ?? fallbackTagline,
    cutsceneSeed: hash,
    cutsceneArchetype: getCutsceneArchetype(seed.rarity),
    isSymbolFont: seed.isSymbolFont,
    shopExclusive: seed.shopExclusive,
    questExclusive: seed.questExclusive,
  };
}).sort((a, b) => a.rarity - b.rarity);

export const FONT_CATALOG: FontDef[] = BUILT_FONTS;

export const DAILY_SHOP_EXCLUSIVE_FONTS: FontDef[] = FONT_CATALOG.filter((f) => f.shopExclusive);
export const QUEST_EXCLUSIVE_FONTS: FontDef[] = FONT_CATALOG.filter((f) => f.questExclusive);

export const FONT_BY_ID: Record<string, FontDef> = Object.fromEntries(
  FONT_CATALOG.map((f) => [f.id, f])
);

export const DEFAULT_FONT_ID = 'system_sans';
export const WINGDINGS_FONT_ID = 'wingdings';

export function getFontById(id: string): FontDef {
  return FONT_BY_ID[id] ?? FONT_BY_ID[DEFAULT_FONT_ID] ?? FONT_CATALOG[0];
}

export function formatRarity(rarity: number): string {
  return `1 in ${Math.round(rarity).toLocaleString('en-US')}`;
}

/**
 * Translates plain Latin text into iconic Wingdings Unicode glyphs
 * for visual flavor when Wingdings is displayed or equipped.
 */
const WINGDINGS_MAP: Record<string, string> = {
  a: '♋︎', b: '♌︎', c: '♍︎', d: '♎︎', e: '♏︎', f: '♐︎', g: '♑︎', h: '♒︎', i: '♓︎',
  j: '🙰', k: '🙵', l: '●︎', m: '❍︎', n: '■︎', o: '□︎', p: '❖︎', q: '❏︎', r: '❐︎',
  s: '❑︎', t: '❒︎', u: '◆︎', v: '❖︎', w: '⧫︎', x: '⌧︎', y: '⍓︎', z: '⌘︎',
  A: '✌︎', B: '👌︎', C: '👍︎', D: '👎︎', E: '☜︎', F: '☞︎', G: '☝︎', H: '☟︎', I: '✋︎',
  J: '☺︎', K: '😐︎', L: '☹︎', M: '💣︎', N: '☠︎', O: '⚐︎', P: '✈︎', Q: '☀︎', R: '💧︎',
  S: '❄︎', T: '✝︎', U: '✞︎', V: '✟︎', W: '✠︎', X: '✡︎', Y: '☪︎', Z: '☯︎',
};

export function toWingdingsGlyphs(text: string): string {
  return Array.from(text)
    .map((ch) => WINGDINGS_MAP[ch] ?? ch)
    .join('');
}
