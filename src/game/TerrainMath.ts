import * as THREE from 'three';
import type { GameMode, ZoneType } from '../types';
import { ALL_ZONES, WORLD } from './constants';

export interface ZoneWeights {
  primary: ZoneType;
  weights: Record<ZoneType, number>;
}

interface TerrainRandomConfig {
  phaseA: number;
  phaseB: number;
  phaseC: number;
  mogulFreq: number;
  powderAmp: number;
  drop1Pos: number;
  drop2Pos: number;
  zoneSequence: ZoneType[];
}

let terrainCfg: TerrainRandomConfig = {
  phaseA: 0,
  phaseB: 0,
  phaseC: 0,
  mogulFreq: 0.062,
  powderAmp: 0.78,
  drop1Pos: 150,
  drop2Pos: 295,
  zoneSequence: [...ALL_ZONES],
};

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Randomizes terrain shapes, cliff drops, and shuffles all 6 Sielana Snow segments!
 */
export function setTerrainSeed(seed: number, mode: GameMode = 'LESSON'): void {
  const rng = seededRand(seed ^ 0x9e3779b9);

  const pool: ZoneType[] = [...ALL_ZONES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const openingCandidates: ZoneType[] =
    mode === 'LESSON'
      ? ['STOK_GLOWNY', 'POLANA_MALUCHA', 'NOCNY_STOK']
      : ['STOK_GLOWNY', 'SNOWPARK', 'LODOWIEC', 'NOCNY_STOK', 'POLANA_MALUCHA'];
  const chosenStart = openingCandidates[Math.floor(rng() * openingCandidates.length)];
  const rest = pool.filter((z) => z !== chosenStart);

  terrainCfg = {
    phaseA: rng() * Math.PI * 2,
    phaseB: rng() * Math.PI * 2,
    phaseC: rng() * Math.PI * 2,
    mogulFreq: 0.052 + rng() * 0.026,
    powderAmp: 0.68 + rng() * 0.28,
    drop1Pos: 110 + rng() * 75,
    drop2Pos: 245 + rng() * 80,
    zoneSequence: [chosenStart, ...rest],
  };
}

export function getActiveZoneSequence(): ZoneType[] {
  return terrainCfg.zoneSequence;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getDistanceAtZ(z: number): number {
  return Math.max(0, -z);
}

export function getZoneAtDistance(distance: number): ZoneType {
  const seq = terrainCfg.zoneSequence;
  const idx = Math.floor(Math.max(0, distance) / WORLD.ZONE_LENGTH) % seq.length;
  return seq[idx];
}

export function getZoneWeightsAtZ(z: number): ZoneWeights {
  const seq = terrainCfg.zoneSequence;
  const dist = getDistanceAtZ(z);
  const segIndex = Math.floor(dist / WORLD.ZONE_LENGTH);
  const localDist = dist - segIndex * WORLD.ZONE_LENGTH;
  const currentZone = seq[segIndex % seq.length];
  const prevZone = seq[(segIndex - 1 + seq.length) % seq.length];

  const weights: Record<ZoneType, number> = {
    STOK_GLOWNY: 0,
    POLANA_MALUCHA: 0,
    DZIKI_LAS: 0,
    SNOWPARK: 0,
    LODOWIEC: 0,
    NOCNY_STOK: 0,
  };

  if (segIndex > 0 && localDist < WORLD.ZONE_BLEND_LENGTH) {
    const t = smoothstep(0, WORLD.ZONE_BLEND_LENGTH, localDist);
    weights[currentZone] += t;
    weights[prevZone] += 1 - t;
  } else {
    weights[currentZone] = 1;
  }

  return { primary: currentZone, weights };
}

function getBackcountryCliffOffset(dist: number): number {
  const inZone = dist % WORLD.ZONE_LENGTH;
  const d1 = terrainCfg.drop1Pos;
  const d2 = terrainCfg.drop2Pos;
  const drop1 = smoothstep(d1, d1 + 9, inZone) * 2.85;
  const drop2 = smoothstep(d2, d2 + 9, inZone) * 3.0;
  const recover = smoothstep(WORLD.ZONE_LENGTH - 44, WORLD.ZONE_LENGTH - 2, inZone) * 5.85;
  return -(drop1 + drop2) + recover;
}

export function getTerrainHeight(x: number, z: number): number {
  const dist = getDistanceAtZ(z);
  const baseSlopeY = z * WORLD.SLOPE_TAN;
  const { weights } = getZoneWeightsAtZ(z);

  const valleyDish = x * x * 0.0042;

  const absX = Math.abs(x);
  let wallHeight = 0;
  if (absX > WORLD.PLAYABLE_HALF_WIDTH) {
    const excess = absX - WORLD.PLAYABLE_HALF_WIDTH;
    wallHeight = Math.pow(excess, 1.48) * 0.44;
    wallHeight += Math.sin(z * 0.075 + x * 0.14 + terrainCfg.phaseA) * Math.min(2.6, excess * 0.16);
  }

  // Main blue run: wide friendly slope with fun gentle rollers & slight natural side-bank berms
  const mainRunWave =
    Math.sin(z * terrainCfg.mogulFreq + terrainCfg.phaseA) * 0.36 +
    Math.cos(x * 0.16 + z * 0.038 + terrainCfg.phaseB) * 0.22;

  const meadowWave = Math.sin(z * 0.035 + terrainCfg.phaseA) * 0.2;

  const forestWave =
    Math.sin(x * 0.13 + z * 0.055 + terrainCfg.phaseB) * terrainCfg.powderAmp +
    Math.cos(x * 0.22 - z * 0.09 + terrainCfg.phaseC) * 0.44 +
    getBackcountryCliffOffset(dist);

  const snowparkWave = Math.sin(z * 0.032 + terrainCfg.phaseC) * 0.22 + Math.min(1.6, x * x * 0.0025);

  const glacierWave =
    Math.sin(x * 0.16 + z * 0.048 + terrainCfg.phaseC) * 0.36 +
    Math.cos(z * 0.085 + terrainCfg.phaseA) * 0.26;

  const nightWave =
    Math.sin(z * 0.055 + terrainCfg.phaseB) * 0.35 +
    Math.cos(x * 0.15 + z * 0.035) * 0.2;

  const zoneDetail =
    mainRunWave * weights.STOK_GLOWNY +
    meadowWave * weights.POLANA_MALUCHA +
    forestWave * weights.DZIKI_LAS +
    snowparkWave * weights.SNOWPARK +
    glacierWave * weights.LODOWIEC +
    nightWave * weights.NOCNY_STOK;

  const startFlatten = smoothstep(5, 38, dist);
  return baseSlopeY + valleyDish + wallHeight + zoneDetail * startFlatten;
}

const _normalOut = new THREE.Vector3();

export function getTerrainNormal(x: number, z: number, target = _normalOut): THREE.Vector3 {
  const eps = 0.65;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  target.set(hL - hR, 2 * eps, hD - hU).normalize();
  return target;
}
