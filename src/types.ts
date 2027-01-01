export type ZoneType =
  | 'STOK_GLOWNY'
  | 'POLANA_MALUCHA'
  | 'DZIKI_LAS'
  | 'SNOWPARK'
  | 'LODOWIEC'
  | 'NOCNY_STOK';

export type Discipline = 'SKI' | 'SNOWBOARD';

export type GameMode = 'SOLO' | 'LESSON';

export type GamePhase = 'START' | 'PLAYING' | 'PAUSED' | 'WIPEOUT';

export type QualityLevel = 'HIGH' | 'LOW';

export type RiderState = 'GROUND' | 'AIR' | 'GRIND' | 'WIPEOUT';

export interface InstructorProfile {
  id: 'marysia' | 'karol' | 'damian' | 'artur';
  name: string;
  role: string;
  discipline: Discipline;
  tagline: string;
  accentHex: string;
  jacketPrimary: number;
  jacketSecondary: number;
  pantsColor: number;
  helmetColor: number;
  headwear: 'helmet' | 'headband' | 'beanie' | 'none';
  goggleStyle: 'violet' | 'none';
  hairStyle: 'longWavy' | 'shortMale';
  hairColor: number;
  hasBeard?: boolean;
  hasSlingBag?: boolean;
  slingColor?: number;
  hasBlueSielanaBib?: boolean;
  hasGradientTights?: boolean;
  isChessEasterEgg?: boolean;
  isFiretruckEasterEgg?: boolean;
  gearTheme: 'frostHeart' | 'sielanaBlue';
  speedBonus: number;
  teachBonus: number;
}

export interface InputState {
  steer: number;
  actionHeld: boolean;
  actionJustPressed: boolean;
  actionJustReleased: boolean;
  boostRequested: boolean;
}

export interface TrickCallout {
  id: number;
  text: string;
  subtext?: string;
  color: 'cyan' | 'amber' | 'violet' | 'emerald' | 'rose' | 'gold';
}

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  instructorId: InstructorProfile['id'];
  discipline: Discipline;
  score: number;
  comboPoints: number;
  comboMultiplier: number;
  comboTimerRatio: number;
  bestCombo: number;
  speedKmh: number;
  distanceM: number;
  zone: ZoneType;
  boostCharge: number;
  boostActive: boolean;
  boostRemainingRatio: number;
  riderState: RiderState;
  crouchCharge: number;
  grindBalance: number;
  wipeoutReason: string;
  studentLevel: number;
  studentTitle: string;
  studentBadgeHex: string;
  studentProgress: number;
}

export interface RunHistoryEntry {
  id: string;
  score: number;
  distance: number;
  bestCombo: number;
  instructorName: string;
  discipline: Discipline;
  mode: GameMode;
  studentLevel: number;
  createdAt: string;
}
