import type { InstructorProfile, ZoneType } from '../types';

export const WORLD = {
  SLOPE_ANGLE: 0.252,
  SLOPE_TAN: Math.tan(0.252),
  CHUNK_LENGTH: 60,
  CHUNK_WIDTH: 96,
  PLAYABLE_HALF_WIDTH: 25,
  CHUNKS_AHEAD: 7,
  CHUNKS_BEHIND: 2,
  ZONE_LENGTH: 420,
  ZONE_BLEND_LENGTH: 42,
} as const;

export const PHYSICS = {
  BASE_MIN_SPEED: 16,
  BASE_MAX_SPEED: 38,
  BOOST_SPEED_BONUS: 14.5,
  BOOST_DURATION: 3.6,
  GRAVITY: 32.0,
  LATERAL_ACCEL: 38.5,
  LATERAL_DAMPING: 4.1,
  MAX_LATERAL_SPEED: 20.5,
  CARVE_SPEED_SCRUB: 0.2,
  // Slope-relative vertical takeoff velocities (so quick tap = crisp ~1.0m hop onto boxes/rails!)
  OLLIE_MIN_REL_VY: 8.0, // ~1.0m height above downhill slope (snappy box/rail hop!)
  OLLIE_MAX_REL_VY: 11.8, // ~2.15m height when crouch-charged
  KICKER_BONUS_REL_VY: 6.4, // Big soaring launch off kickers
  PERFECT_POP_MULT: 1.18,
  BOOST_JUMP_MULT: 1.18,
  SPIN_RATE: 6.5,
  FLIP_RATE: 5.75,
  CORK_ROLL_RATE: 4.4,
  AUTO_LEVEL_RATE: 12.6,
  RAIL_MAGNET_X: 2.15,
  RAIL_MAGNET_Y: 2.1,
  STAR_COLLECT_RADIUS: 2.5,
  NEAR_MISS_RADIUS: 3.15,
  NEAR_MISS_MIN_SPEED: 19.5,
  COMBO_WINDOW: 3.6,
} as const;

export const ALL_ZONES: ZoneType[] = [
  'STOK_GLOWNY',
  'POLANA_MALUCHA',
  'DZIKI_LAS',
  'SNOWPARK',
  'LODOWIEC',
  'NOCNY_STOK',
];

export const ZONE_META: Record<
  ZoneType,
  {
    label: string;
    subtitle: string;
    accentHex: string;
    bannerColor: string;
    skyColor: number;
    fogColor: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    speedMult: number;
    gripMult: number;
    teachMult: number;
  }
> = {
  STOK_GLOWNY: {
    label: 'BŁĘKITNA TRASA',
    subtitle: 'SIELANA SLALOM • WYCIĄG & ARMATKI',
    accentHex: '#e04631',
    bannerColor: '#e04631',
    skyColor: 0x90ccf6,
    fogColor: 0xcbe5fc,
    fogDensity: 0.0048,
    sunColor: 0xfff8eb,
    sunIntensity: 1.82,
    hemiSky: 0xf1f8ff,
    hemiGround: 0x627ea3,
    hemiIntensity: 1.12,
    speedMult: 1.12,
    gripMult: 1.02,
    teachMult: 1.35,
  },
  POLANA_MALUCHA: {
    label: 'POLANA MALUCHA',
    subtitle: 'PRZEDSZKOLE SIELANA • 2× NAUKA',
    accentHex: '#22c55e',
    bannerColor: '#16a34a',
    skyColor: 0x9bd6ff,
    fogColor: 0xd5eeff,
    fogDensity: 0.0045,
    sunColor: 0xfffbe6,
    sunIntensity: 1.86,
    hemiSky: 0xf5fbff,
    hemiGround: 0x6b9bd1,
    hemiIntensity: 1.15,
    speedMult: 0.94,
    gripMult: 1.12,
    teachMult: 2.0,
  },
  DZIKI_LAS: {
    label: 'DZIKI LAS',
    subtitle: 'GŁĘBOKI PUCH • SKAŁKI & KLIFY',
    accentHex: '#10b981',
    bannerColor: '#059669',
    skyColor: 0x7cb6e0,
    fogColor: 0xb8daf2,
    fogDensity: 0.0058,
    sunColor: 0xfff6e5,
    sunIntensity: 1.68,
    hemiSky: 0xe0f2ff,
    hemiGround: 0x527eb0,
    hemiIntensity: 1.04,
    speedMult: 0.96,
    gripMult: 0.92,
    teachMult: 1.3,
  },
  SNOWPARK: {
    label: 'SIELANA PARK',
    subtitle: 'KICKERY • BOXY • RAILE & GWIAZDY',
    accentHex: '#9333ea',
    bannerColor: '#7e22ce',
    skyColor: 0x89bbf2,
    fogColor: 0xc7defa,
    fogDensity: 0.0047,
    sunColor: 0xfff8ee,
    sunIntensity: 1.8,
    hemiSky: 0xedf6ff,
    hemiGround: 0x5e83b8,
    hemiIntensity: 1.1,
    speedMult: 1.04,
    gripMult: 1.02,
    teachMult: 1.4,
  },
  LODOWIEC: {
    label: 'LODOWY KANION',
    subtitle: 'KRYSZTAŁY • SZYBKI CARVING',
    accentHex: '#06b6d4',
    bannerColor: '#0891b2',
    skyColor: 0x6dc7ea,
    fogColor: 0xace6f7,
    fogDensity: 0.0052,
    sunColor: 0xeafaff,
    sunIntensity: 1.92,
    hemiSky: 0xd8f7ff,
    hemiGround: 0x3b8ea5,
    hemiIntensity: 1.16,
    speedMult: 1.2,
    gripMult: 0.64,
    teachMult: 1.35,
  },
  NOCNY_STOK: {
    label: 'NOCNY ZJAZD',
    subtitle: 'STOK PRZY REFLEKTORACH',
    accentHex: '#f59e0b',
    bannerColor: '#d97706',
    skyColor: 0x0e1c38,
    fogColor: 0x1a2f57,
    fogDensity: 0.0055,
    sunColor: 0xffd591,
    sunIntensity: 1.5,
    hemiSky: 0x6684ba,
    hemiGround: 0x2b3f66,
    hemiIntensity: 0.96,
    speedMult: 1.1,
    gripMult: 0.98,
    teachMult: 1.45,
  },
};

export interface StudentTier {
  level: number;
  title: string;
  badgeHex: string;
  xpNeeded: number;
  rewardScore: number;
}

export const STUDENT_TIERS: StudentTier[] = [
  { level: 1, title: 'Mój Pierwszy Raz • Pług', badgeHex: '#eef1f5', xpNeeded: 95, rewardScore: 350 },
  { level: 2, title: 'Polana Malucha • Skręty', badgeHex: '#22c55e', xpNeeded: 135, rewardScore: 450 },
  { level: 3, title: 'Błękitna Trasa • Równolegle', badgeHex: '#38bdf8', xpNeeded: 175, rewardScore: 600 },
  { level: 4, title: 'Mistrz Slalomu • Carving', badgeHex: '#e04631', xpNeeded: 215, rewardScore: 750 },
  { level: 5, title: 'Sielana Park • Pierwsze Skoki', badgeHex: '#f59e0b', xpNeeded: 255, rewardScore: 950 },
  { level: 6, title: 'Dziki Puch • Freestyle', badgeHex: '#c2c5d4', xpNeeded: 310, rewardScore: 1200 },
  { level: 7, title: 'Jestem PRO! • Złota Sielana', badgeHex: '#facc15', xpNeeded: 380, rewardScore: 1650 },
];

/**
 * Exactly 2 Sielanaa Instructors requested by the user:
 * - Marysia (Snowboard)
 * - Karol (Narty)
 */
export const INSTRUCTORS: InstructorProfile[] = [
  {
    id: 'marysia',
    name: 'Marysia',
    role: 'Instruktorka Snowboardu',
    discipline: 'SNOWBOARD',
    tagline: 'Fioletowe gogle • Raglanowa bluza • Deska Frost Heart',
    accentHex: '#a855f7',
    jacketPrimary: 0x262930,
    jacketSecondary: 0xcfd4da,
    pantsColor: 0x15171e,
    helmetColor: 0x21242b,
    headwear: 'helmet',
    goggleStyle: 'violet',
    hairStyle: 'longWavy',
    hairColor: 0x3b241c,
    hasSlingBag: true,
    slingColor: 0x745e66,
    gearTheme: 'frostHeart',
    speedBonus: 1.02,
    teachBonus: 1.18,
  },
  {
    id: 'karol',
    name: 'Karol',
    role: 'Instruktor Narciarstwa',
    discipline: 'SKI',
    tagline: 'Niebieska koszulka SIELANA • Pikowana kurtka • Narty Pro',
    accentHex: '#1d63dc',
    jacketPrimary: 0x1654c4,
    jacketSecondary: 0x161c1d,
    pantsColor: 0x1644a8,
    helmetColor: 0x142222,
    headwear: 'headband',
    goggleStyle: 'none',
    hairStyle: 'shortMale',
    hairColor: 0x4b3324,
    hasBeard: true,
    hasBlueSielanaBib: true,
    hasGradientTights: true,
    gearTheme: 'sielanaBlue',
    speedBonus: 1.04,
    teachBonus: 1.18,
  },
  {
    id: 'damian',
    name: 'Damian',
    role: 'Instruktor SNB • Szachy',
    discipline: 'SNOWBOARD',
    tagline: 'Nie zjeżdża — siedzi przy stoliku i gra w szachy ♟️',
    accentHex: '#10b981',
    jacketPrimary: 0x1f4d3a,
    jacketSecondary: 0x262b33,
    pantsColor: 0x171920,
    helmetColor: 0x1f242d,
    headwear: 'beanie',
    goggleStyle: 'none',
    hairStyle: 'shortMale',
    hairColor: 0x38251a,
    hasBeard: true,
    isChessEasterEgg: true,
    gearTheme: 'frostHeart',
    speedBonus: 0,
    teachBonus: 0,
  },
  {
    id: 'artur',
    name: 'Artur',
    role: 'Strażak • Wóz Bojowy',
    discipline: 'SNOWBOARD',
    tagline: 'Jedzie na drabinie wozu strażackiego na sygnale! Taranuje wszystko • 0 pkt',
    accentHex: '#ef4444',
    jacketPrimary: 0x1b2436,
    jacketSecondary: 0xfacc15,
    pantsColor: 0x1b2436,
    helmetColor: 0xd1d5db,
    headwear: 'none',
    goggleStyle: 'none',
    hairStyle: 'shortMale',
    hairColor: 0xd1d5db,
    isFiretruckEasterEgg: true,
    gearTheme: 'frostHeart',
    speedBonus: 1.16,
    teachBonus: 0,
  },
];

export function getInstructorById(id: string): InstructorProfile {
  return INSTRUCTORS.find((i) => i.id === id) ?? INSTRUCTORS[0];
}
