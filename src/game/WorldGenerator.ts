import * as THREE from 'three';
import type { GameMode, ZoneType } from '../types';
import { WORLD, ZONE_META } from './constants';
import {
  getActiveZoneSequence,
  getDistanceAtZ,
  getTerrainHeight,
  getZoneAtDistance,
  setTerrainSeed,
} from './TerrainMath';

export interface SolidObstacle {
  kind: 'tree' | 'rock' | 'iceSpire';
  x: number;
  y: number;
  z: number;
  radius: number;
  scale: number;
  rotY: number;
  nearMissed: boolean;
  smashed?: boolean;
}

export interface SlalomPole {
  x: number;
  y: number;
  z: number;
  passSide: -1 | 1;
  isOrange: boolean;
  isTrainingCone: boolean;
  resolved: boolean;
  smashed?: boolean;
}

export interface KickerObstacle {
  x: number;
  zStart: number;
  zEnd: number;
  halfWidth: number;
  height: number;
  length: number;
  yBaseStart: number;
  yBaseEnd: number;
  launched: boolean;
}

export interface RailObstacle {
  id: number;
  x: number;
  zStart: number;
  zEnd: number;
  yStart: number;
  yEnd: number;
  halfWidth: number;
  isBox: boolean;
  colorIndex: number;
  smashed?: boolean;
}

export interface AerialStar {
  x: number;
  y: number;
  z: number;
  collected: boolean;
  instanceIdx: number;
}

export interface LampProp {
  x: number;
  y: number;
  z: number;
  side: -1 | 1;
  nearMissed: boolean;
  smashed?: boolean;
}

export interface LiftTowerProp {
  x: number;
  y: number;
  z: number;
  nearMissed: boolean;
  smashed?: boolean;
}

export interface SnowCannonProp {
  x: number;
  y: number;
  z: number;
  rotY: number;
  nearMissed: boolean;
  smashed?: boolean;
}

export interface ChunkData {
  chunkIndex: number;
  zStart: number;
  zEnd: number;
  zone: ZoneType;
  mesh: THREE.Mesh;
  obstacles: SolidObstacle[];
  slalomPoles: SlalomPole[];
  kickers: KickerObstacle[];
  rails: RailObstacle[];
  stars: AerialStar[];
  lamps: LampProp[];
  liftTowers: LiftTowerProp[];
  cannons: SnowCannonProp[];
  hasZoneArch: boolean;
  zoneArchType: ZoneType | null;
  zoneArchZ: number;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEG_X = 28;
const SEG_Z = 20;

const MAX_TREES = 680;
const MAX_ROCKS = 240;
const MAX_ICE_SPIRES = 260;
const MAX_SLALOM_POLES = 140;
const MAX_TRAINING_CONES = 120;
const MAX_KICKERS = 75;
const MAX_RAILS = 70;
const MAX_RAIL_POSTS = 210;
const MAX_LAMPS = 90;
const MAX_STARS = 70;
const MAX_LIFT_TOWERS = 24;
const MAX_LIFT_CHAIRS = 20;
const MAX_CANNONS = 28;
const LIFT_X = 19.8;

export class WorldGenerator {
  public readonly group = new THREE.Group();
  public readonly chunks: ChunkData[] = [];

  private readonly terrainMat: THREE.MeshStandardMaterial;
  private readonly treeTrunkMesh: THREE.InstancedMesh;
  private readonly treeLowerMesh: THREE.InstancedMesh;
  private readonly treeUpperMesh: THREE.InstancedMesh;
  private readonly rockMesh: THREE.InstancedMesh;
  private readonly iceSpireMesh: THREE.InstancedMesh;
  private readonly slalomPoleMesh: THREE.InstancedMesh;
  private readonly slalomFlagMesh: THREE.InstancedMesh;
  private readonly slalomDyeMesh: THREE.InstancedMesh;
  private readonly trainingConeMesh: THREE.InstancedMesh;
  private readonly kickerMesh: THREE.InstancedMesh;
  private readonly kickerLipMesh: THREE.InstancedMesh;
  private readonly railBarMesh: THREE.InstancedMesh;
  private readonly railPostMesh: THREE.InstancedMesh;
  private readonly lampPostMesh: THREE.InstancedMesh;
  private readonly lampHeadMesh: THREE.InstancedMesh;

  // Piste infrastructure & aerial trick synergy props
  private readonly starMesh: THREE.InstancedMesh;
  private readonly liftPylonMesh: THREE.InstancedMesh;
  private readonly liftCrossbarMesh: THREE.InstancedMesh;
  private readonly liftChairMesh: THREE.InstancedMesh;
  private readonly cannonBaseMesh: THREE.InstancedMesh;
  private readonly cannonBarrelMesh: THREE.InstancedMesh;
  private readonly liftCableLine: THREE.Line;
  private readonly liftCablePos: Float32Array;

  private readonly zoneArches: Array<{
    group: THREE.Group;
    bannerMat: THREE.MeshStandardMaterial;
    bannerTex: THREE.CanvasTexture;
    pillarMat: THREE.MeshStandardMaterial;
    inUse: boolean;
  }> = [];

  private readonly horizonMountains = new THREE.Group();
  private readonly dummy = new THREE.Object3D();
  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly tempColor = new THREE.Color();
  private railIdCounter = 1;
  private currentLeadingChunk = -9999;
  private runSeed = 2027;
  private activeStarRefs: AerialStar[] = [];

  constructor() {
    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true,
    });

    // 1. Mountain spruce trees
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 1.8, 5);
    trunkGeo.translate(0, 0.9, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9, flatShading: true });
    this.treeTrunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_TREES);
    this.treeTrunkMesh.castShadow = true;
    this.treeTrunkMesh.receiveShadow = true;
    this.treeTrunkMesh.frustumCulled = false;

    const lowerGeo = new THREE.ConeGeometry(1.75, 3.8, 6);
    lowerGeo.translate(0, 3.1, 0);
    const lowerMat = new THREE.MeshStandardMaterial({ color: 0x154f37, roughness: 0.82, flatShading: true });
    this.treeLowerMesh = new THREE.InstancedMesh(lowerGeo, lowerMat, MAX_TREES);
    this.treeLowerMesh.castShadow = true;
    this.treeLowerMesh.receiveShadow = true;
    this.treeLowerMesh.frustumCulled = false;

    const upperGeo = new THREE.ConeGeometry(1.25, 3.2, 6);
    upperGeo.translate(0, 5.1, 0);
    const upperMat = new THREE.MeshStandardMaterial({ color: 0x1e6b4a, roughness: 0.78, flatShading: true });
    this.treeUpperMesh = new THREE.InstancedMesh(upperGeo, upperMat, MAX_TREES);
    this.treeUpperMesh.castShadow = true;
    this.treeUpperMesh.receiveShadow = true;
    this.treeUpperMesh.frustumCulled = false;

    // 2. Alpine Granite Rocks
    const rockGeo = new THREE.DodecahedronGeometry(1.18, 0);
    rockGeo.translate(0, 0.56, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f7c8f, roughness: 0.9, flatShading: true });
    this.rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, MAX_ROCKS);
    this.rockMesh.castShadow = true;
    this.rockMesh.receiveShadow = true;
    this.rockMesh.frustumCulled = false;

    // 3. Glacial Ice Spires (Śnieżne Kotły)
    const iceGeo = new THREE.ConeGeometry(1.25, 4.8, 5);
    iceGeo.translate(0, 2.25, 0);
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      roughness: 0.16,
      metalness: 0.22,
      emissive: 0x0e7490,
      emissiveIntensity: 0.25,
      flatShading: true,
    });
    this.iceSpireMesh = new THREE.InstancedMesh(iceGeo, iceMat, MAX_ICE_SPIRES);
    this.iceSpireMesh.castShadow = true;
    this.iceSpireMesh.receiveShadow = true;
    this.iceSpireMesh.frustumCulled = false;

    // 4. Single Alpine Slalom Poles + Flags + Snow Dye Carve Stripes
    const poleGeo = new THREE.CylinderGeometry(0.068, 0.082, 2.75, 6);
    poleGeo.translate(0, 1.35, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, flatShading: true });
    this.slalomPoleMesh = new THREE.InstancedMesh(poleGeo, poleMat, MAX_SLALOM_POLES);
    this.slalomPoleMesh.castShadow = true;
    this.slalomPoleMesh.frustumCulled = false;

    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0);
    flagShape.lineTo(0.95, 0.22);
    flagShape.lineTo(0, 0.58);
    flagShape.closePath();
    const flagGeo = new THREE.ExtrudeGeometry(flagShape, { depth: 0.04, bevelEnabled: false });
    flagGeo.translate(0.04, 2.02, -0.02);
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, flatShading: true });
    this.slalomFlagMesh = new THREE.InstancedMesh(flagGeo, flagMat, MAX_SLALOM_POLES);
    this.slalomFlagMesh.frustumCulled = false;

    const dyeGeo = new THREE.BoxGeometry(5.8, 0.05, 0.55);
    dyeGeo.translate(3.15, 0.03, 0);
    const dyeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      transparent: true,
      opacity: 0.62,
      flatShading: true,
    });
    this.slalomDyeMesh = new THREE.InstancedMesh(dyeGeo, dyeMat, MAX_SLALOM_POLES);
    this.slalomDyeMesh.frustumCulled = false;

    // 5. Ski School Training Cones
    const coneGeo = new THREE.ConeGeometry(0.55, 1.45, 7);
    coneGeo.translate(0, 0.72, 0);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, flatShading: true });
    this.trainingConeMesh = new THREE.InstancedMesh(coneGeo, coneMat, MAX_TRAINING_CONES);
    this.trainingConeMesh.castShadow = true;
    this.trainingConeMesh.frustumCulled = false;

    // 6. Kickers & Coral-Red Lip Trim (Sielanaa accent!)
    const kickerGeo = this.createKickerGeometry();
    const kickerMat = new THREE.MeshStandardMaterial({ color: 0xe6f2ff, roughness: 0.72, flatShading: true });
    this.kickerMesh = new THREE.InstancedMesh(kickerGeo, kickerMat, MAX_KICKERS);
    this.kickerMesh.castShadow = true;
    this.kickerMesh.receiveShadow = true;
    this.kickerMesh.frustumCulled = false;

    const lipGeo = new THREE.BoxGeometry(1.02, 0.14, 0.18);
    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xe04631,
      roughness: 0.32,
      emissive: 0x7c1d12,
      emissiveIntensity: 0.42,
      flatShading: true,
    });
    this.kickerLipMesh = new THREE.InstancedMesh(lipGeo, lipMat, MAX_KICKERS);
    this.kickerLipMesh.frustumCulled = false;

    // 7. Snowpark Rails & Boxes
    const railGeo = new THREE.BoxGeometry(1, 1, 1);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.55,
      flatShading: true,
    });
    this.railBarMesh = new THREE.InstancedMesh(railGeo, railMat, MAX_RAILS);
    this.railBarMesh.castShadow = true;
    this.railBarMesh.receiveShadow = true;
    this.railBarMesh.frustumCulled = false;

    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1, 5);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x262e3d,
      roughness: 0.55,
      metalness: 0.45,
      flatShading: true,
    });
    this.railPostMesh = new THREE.InstancedMesh(postGeo, postMat, MAX_RAIL_POSTS);
    this.railPostMesh.castShadow = true;
    this.railPostMesh.frustumCulled = false;

    // 8. Night Piste Floodlight Lamps
    const lampPostGeo = new THREE.CylinderGeometry(0.14, 0.2, 8.6, 6);
    lampPostGeo.translate(0, 4.3, 0);
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.5, flatShading: true });
    this.lampPostMesh = new THREE.InstancedMesh(lampPostGeo, lampPostMat, MAX_LAMPS);
    this.lampPostMesh.frustumCulled = false;

    const lampHeadGeo = new THREE.BoxGeometry(1.4, 0.48, 0.72);
    lampHeadGeo.translate(0.55, 8.5, 0);
    const lampHeadMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });
    this.lampHeadMesh = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, MAX_LAMPS);
    this.lampHeadMesh.frustumCulled = false;

    // 9. Floating Golden Aerial Stars (trick targets suspended over kickers & drops!)
    const starGeo = new THREE.OctahedronGeometry(0.88, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.45,
      flatShading: true,
    });
    this.starMesh = new THREE.InstancedMesh(starGeo, starMat, MAX_STARS);
    this.starMesh.frustumCulled = false;

    // 10. Ski Chairlift (Steel Pylons + Overhead Cable + Moving Chairs)
    const pylonGeo = new THREE.CylinderGeometry(0.32, 0.48, 12.2, 6);
    pylonGeo.translate(0, 6.1, 0);
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x62687f, roughness: 0.48, metalness: 0.55, flatShading: true });
    this.liftPylonMesh = new THREE.InstancedMesh(pylonGeo, pylonMat, MAX_LIFT_TOWERS);
    this.liftPylonMesh.castShadow = true;
    this.liftPylonMesh.frustumCulled = false;

    const crossbarGeo = new THREE.BoxGeometry(5.4, 0.42, 0.48);
    crossbarGeo.translate(0, 11.8, 0);
    this.liftCrossbarMesh = new THREE.InstancedMesh(crossbarGeo, pylonMat, MAX_LIFT_TOWERS);
    this.liftCrossbarMesh.frustumCulled = false;

    // Stylized 4/6-person ski-lift bench with coral-red wind bubble accent!
    const chairGeo = new THREE.BoxGeometry(2.3, 1.15, 0.9);
    const chairMat = new THREE.MeshStandardMaterial({ color: 0xe04631, roughness: 0.35, metalness: 0.2, flatShading: true });
    this.liftChairMesh = new THREE.InstancedMesh(chairGeo, chairMat, MAX_LIFT_CHAIRS);
    this.liftChairMesh.frustumCulled = false;

    this.liftCablePos = new Float32Array(22 * 3);
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.BufferAttribute(this.liftCablePos, 3));
    this.liftCableLine = new THREE.Line(
      cableGeo,
      new THREE.LineBasicMaterial({ color: 0x1e293b })
    );
    this.liftCableLine.frustumCulled = false;

    // 11. Snow Cannons (Armatki śnieżne na Puchatku!)
    const cannonBaseGeo = new THREE.CylinderGeometry(0.42, 0.6, 1.35, 6);
    cannonBaseGeo.translate(0, 0.65, 0);
    const cannonBaseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.5, flatShading: true });
    this.cannonBaseMesh = new THREE.InstancedMesh(cannonBaseGeo, cannonBaseMat, MAX_CANNONS);
    this.cannonBaseMesh.frustumCulled = false;

    const cannonBarrelGeo = new THREE.CylinderGeometry(0.58, 0.34, 1.65, 8);
    cannonBarrelGeo.rotateZ(Math.PI * 0.36);
    cannonBarrelGeo.translate(0.25, 1.65, 0);
    const cannonBarrelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, flatShading: true });
    this.cannonBarrelMesh = new THREE.InstancedMesh(cannonBarrelGeo, cannonBarrelMat, MAX_CANNONS);
    this.cannonBarrelMesh.castShadow = true;
    this.cannonBarrelMesh.frustumCulled = false;

    this.group.add(
      this.treeTrunkMesh,
      this.treeLowerMesh,
      this.treeUpperMesh,
      this.rockMesh,
      this.iceSpireMesh,
      this.slalomPoleMesh,
      this.slalomFlagMesh,
      this.slalomDyeMesh,
      this.trainingConeMesh,
      this.kickerMesh,
      this.kickerLipMesh,
      this.railBarMesh,
      this.railPostMesh,
      this.lampPostMesh,
      this.lampHeadMesh,
      this.starMesh,
      this.liftPylonMesh,
      this.liftCrossbarMesh,
      this.liftChairMesh,
      this.liftCableLine,
      this.cannonBaseMesh,
      this.cannonBarrelMesh
    );

    const totalChunks = WORLD.CHUNKS_AHEAD + WORLD.CHUNKS_BEHIND + 1;
    for (let i = 0; i < totalChunks; i++) {
      const geo = new THREE.PlaneGeometry(WORLD.CHUNK_WIDTH, WORLD.CHUNK_LENGTH, SEG_X, SEG_Z);
      geo.rotateX(-Math.PI / 2);
      const count = geo.attributes.position.count;
      const colors = new Float32Array(count * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mesh = new THREE.Mesh(geo, this.terrainMat);
      mesh.receiveShadow = true;
      this.group.add(mesh);

      this.chunks.push({
        chunkIndex: -999 - i,
        zStart: 0,
        zEnd: -WORLD.CHUNK_LENGTH,
        zone: 'STOK_GLOWNY',
        mesh,
        obstacles: [],
        slalomPoles: [],
        kickers: [],
        rails: [],
        stars: [],
        lamps: [],
        liftTowers: [],
        cannons: [],
        hasZoneArch: false,
        zoneArchType: null,
        zoneArchZ: 0,
      });
    }

    for (let i = 0; i < 2; i++) {
      const arch = this.createZoneArch();
      arch.group.visible = false;
      this.group.add(arch.group);
      this.zoneArches.push(arch);
    }

    this.buildHorizonMountains();
    this.group.add(this.horizonMountains);
  }

  private createKickerGeometry(): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0);
    shape.quadraticCurveTo(0.05, 0.25, 0.5, 1.0);
    shape.lineTo(0.56, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 });
    geo.translate(0, 0, -0.5);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  private createZoneArch() {
    const group = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe04631, roughness: 0.4, flatShading: true });
    const pillarGeo = new THREE.BoxGeometry(0.95, 9.5, 0.95);

    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-12.5, 4.4, 0);
    leftPillar.castShadow = true;

    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(12.5, 4.4, 0);
    rightPillar.castShadow = true;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const bannerTex = new THREE.CanvasTexture(canvas);
    bannerTex.colorSpace = THREE.SRGBColorSpace;

    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.35,
      emissive: 0x111827,
      emissiveIntensity: 0.25,
      flatShading: true,
    });

    const bannerMesh = new THREE.Mesh(new THREE.BoxGeometry(26.2, 2.7, 0.55), bannerMat);
    bannerMesh.position.set(0, 8.6, 0);
    bannerMesh.castShadow = true;

    group.add(leftPillar, rightPillar, bannerMesh);
    return { group, bannerMat, bannerTex, pillarMat, inUse: false };
  }

  private paintZoneBanner(tex: THREE.CanvasTexture, zone: ZoneType): void {
    const canvas = tex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    const meta = ZONE_META[zone];

    // Sielanaa slate-navy + snowy white + coral accent banner
    ctx.fillStyle = '#474d61';
    ctx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = meta.bannerColor;
    ctx.fillRect(0, 0, 26, 128);
    ctx.fillRect(486, 0, 26, 128);
    ctx.fillStyle = '#eef1f5';
    ctx.fillRect(0, 0, 512, 8);
    ctx.fillRect(0, 120, 512, 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 42px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.label, 256, 52);

    ctx.fillStyle = '#eef1f5';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(`SIELANA  •  ${meta.subtitle}`, 256, 94);

    tex.needsUpdate = true;
  }

  private buildHorizonMountains(): void {
    const peakMat = new THREE.MeshStandardMaterial({ color: 0xe3effa, roughness: 0.9, flatShading: true });
    const darkPeakMat = new THREE.MeshStandardMaterial({ color: 0xa2bedb, roughness: 0.92, flatShading: true });

    const specs = [
      { x: -120, y: -32, z: -260, r: 78, h: 120, dark: false },
      { x: -42, y: -36, z: -290, r: 92, h: 145, dark: true },
      { x: 52, y: -34, z: -280, r: 85, h: 138, dark: false },
      { x: 132, y: -30, z: -255, r: 76, h: 118, dark: true },
      { x: -185, y: -25, z: -200, r: 65, h: 98, dark: true },
      { x: 188, y: -26, z: -205, r: 68, h: 102, dark: false },
    ];

    for (const s of specs) {
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 5), s.dark ? darkPeakMat : peakMat);
      mesh.position.set(s.x, s.y + s.h * 0.35, s.z);
      mesh.rotation.y = s.x * 0.03;
      this.horizonMountains.add(mesh);
    }
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.treeTrunkMesh.castShadow = enabled;
    this.treeLowerMesh.castShadow = enabled;
    this.treeUpperMesh.castShadow = enabled;
    this.rockMesh.castShadow = enabled;
    this.iceSpireMesh.castShadow = enabled;
    this.slalomPoleMesh.castShadow = enabled;
    this.trainingConeMesh.castShadow = enabled;
    this.kickerMesh.castShadow = enabled;
    this.railBarMesh.castShadow = enabled;
    this.railPostMesh.castShadow = enabled;
    this.liftPylonMesh.castShadow = enabled;
    this.cannonBarrelMesh.castShadow = enabled;
  }

  public reset(mode: GameMode, newSeed?: number): void {
    this.runSeed =
      newSeed !== undefined
        ? newSeed >>> 0
        : ((Math.random() * 0xffffffff) ^ Date.now()) >>> 0;
    setTerrainSeed(this.runSeed, mode);

    this.currentLeadingChunk = -9999;
    this.railIdCounter = 1;
    for (let i = 0; i < this.chunks.length; i++) {
      this.chunks[i].chunkIndex = -999 - i;
    }
    this.updateAroundPlayer(0);
  }

  public updateAroundPlayer(playerZ: number): void {
    const baseY = playerZ * WORLD.SLOPE_TAN;
    this.horizonMountains.position.set(0, baseY - 12, playerZ);

    const playerChunk = Math.floor(-playerZ / WORLD.CHUNK_LENGTH);
    if (playerChunk === this.currentLeadingChunk) return;
    this.currentLeadingChunk = playerChunk;

    const minChunk = playerChunk - WORLD.CHUNKS_BEHIND;
    const maxChunk = playerChunk + WORLD.CHUNKS_AHEAD;

    const existing = new Set<number>();
    const recyclable: ChunkData[] = [];

    for (const chunk of this.chunks) {
      if (chunk.chunkIndex >= minChunk && chunk.chunkIndex <= maxChunk) {
        existing.add(chunk.chunkIndex);
      } else {
        recyclable.push(chunk);
      }
    }

    let rebuiltAny = false;
    for (let idx = minChunk; idx <= maxChunk; idx++) {
      if (!existing.has(idx) && recyclable.length > 0) {
        const chunk = recyclable.pop()!;
        this.populateChunk(chunk, idx);
        rebuiltAny = true;
      }
    }

    if (rebuiltAny) {
      this.rebuildInstances();
    }
  }

  /**
   * Animates floating golden aerial stars and the moving chairlift benches along the piste.
   */
  public animateProps(time: number, playerZ: number): void {
    // 1. Spin & gently bob floating aerial stars
    for (let i = 0; i < this.activeStarRefs.length; i++) {
      const s = this.activeStarRefs[i];
      if (s.collected) {
        this.starMesh.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      const bob = Math.sin(time * 4.2 + i * 1.1) * 0.28;
      this.dummy.position.set(s.x, s.y + bob, s.z);
      this.dummy.rotation.set(time * 1.1, time * 2.6, 0);
      this.dummy.scale.setScalar(1.0);
      this.dummy.updateMatrix();
      this.starMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (this.activeStarRefs.length > 0) {
      this.starMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Animate moving chairlift benches & overhead cable when lift chunks are visible
    const hasLift = this.liftPylonMesh.count > 0;
    this.liftCableLine.visible = hasLift;
    if (!hasLift) {
      this.liftChairMesh.count = 0;
      return;
    }

    // Cable spans around playerZ
    const zNear = playerZ + 80;
    const zFar = playerZ - 360;
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      const cz = THREE.MathUtils.lerp(zNear, zFar, t);
      const cy = getTerrainHeight(LIFT_X, cz) + 11.45;
      this.liftCablePos[i * 3] = LIFT_X - 2.1;
      this.liftCablePos[i * 3 + 1] = cy;
      this.liftCablePos[i * 3 + 2] = cz;
    }
    (this.liftCableLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Moving 3D chairlift benches gliding smoothly uphill (+Z) along the right flank!
    const spacing = 22;
    const liftSpeed = 4.6; // steady real chairlift speed uphill
    const offset = (time * liftSpeed) % spacing;
    let chairCount = 0;
    const baseChairZ = Math.floor(zNear / spacing) * spacing + offset;

    for (let k = 0; k < MAX_LIFT_CHAIRS; k++) {
      const cz = baseChairZ - k * spacing;
      if (cz < zFar) break;
      const zoneAtChair = getZoneAtDistance(getDistanceAtZ(cz));
      if (zoneAtChair !== 'STOK_GLOWNY' && zoneAtChair !== 'NOCNY_STOK') continue;
      const cy = getTerrainHeight(LIFT_X, cz) + 9.4;
      this.dummy.position.set(LIFT_X - 2.1, cy, cz);
      this.dummy.rotation.set(0, 0, Math.sin(time * 2.2 + k) * 0.04);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.liftChairMesh.setMatrixAt(chairCount, this.dummy.matrix);
      chairCount++;
    }
    this.liftChairMesh.count = chairCount;
    this.liftChairMesh.instanceMatrix.needsUpdate = true;
  }

  private populateChunk(chunk: ChunkData, chunkIndex: number): void {
    chunk.chunkIndex = chunkIndex;
    chunk.zStart = -chunkIndex * WORLD.CHUNK_LENGTH;
    chunk.zEnd = chunk.zStart - WORLD.CHUNK_LENGTH;
    chunk.obstacles.length = 0;
    chunk.slalomPoles.length = 0;
    chunk.kickers.length = 0;
    chunk.rails.length = 0;
    chunk.stars.length = 0;
    chunk.lamps.length = 0;
    chunk.liftTowers.length = 0;
    chunk.cannons.length = 0;
    chunk.hasZoneArch = false;
    chunk.zoneArchType = null;

    const midDist = getDistanceAtZ((chunk.zStart + chunk.zEnd) * 0.5);
    chunk.zone = getZoneAtDistance(midDist);

    const distStart = getDistanceAtZ(chunk.zStart);
    const distEnd = getDistanceAtZ(chunk.zEnd);
    const nextBoundary = Math.ceil(Math.max(1, distStart) / WORLD.ZONE_LENGTH) * WORLD.ZONE_LENGTH;
    if (nextBoundary > 0 && nextBoundary >= distStart && nextBoundary < distEnd) {
      chunk.hasZoneArch = true;
      chunk.zoneArchZ = -nextBoundary;
      const seq = getActiveZoneSequence();
      const enteringIdx = Math.round(nextBoundary / WORLD.ZONE_LENGTH) % seq.length;
      chunk.zoneArchType = seq[enteringIdx];
    }

    // Update terrain mesh vertices & colors
    const geo = chunk.mesh.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    const zCenter = (chunk.zStart + chunk.zEnd) * 0.5;
    chunk.mesh.position.set(0, 0, zCenter);

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wz = zCenter + lz;
      const wy = getTerrainHeight(lx, wz);
      pos.setY(i, wy);

      const absX = Math.abs(lx);
      if (absX > WORLD.PLAYABLE_HALF_WIDTH + 3) {
        const t = Math.min(1, (absX - WORLD.PLAYABLE_HALF_WIDTH - 3) / 18);
        if (chunk.zone === 'LODOWIEC') {
          this.tempColor.setRGB(0.62 - t * 0.14, 0.88 - t * 0.08, 0.98);
        } else if (chunk.zone === 'NOCNY_STOK') {
          this.tempColor.setRGB(0.55 - t * 0.12, 0.64 - t * 0.12, 0.82 - t * 0.1);
        } else {
          this.tempColor.setRGB(0.89 - t * 0.14, 0.94 - t * 0.08, 1.0 - t * 0.02);
        }
      } else if (chunk.zone === 'LODOWIEC') {
        const glint = Math.sin(lx * 0.65 + wz * 0.25) * 0.04;
        this.tempColor.setRGB(0.75 + glint, 0.94 + glint * 0.5, 1.0);
      } else if (chunk.zone === 'NOCNY_STOK') {
        const centerWarm = Math.max(0, 1 - absX / 20) * 0.09;
        this.tempColor.setRGB(0.75 + centerWarm, 0.81 + centerWarm * 0.7, 0.94);
      } else if (chunk.zone === 'POLANA_MALUCHA') {
        const stripe = Math.sin(lx * 0.85) * 0.012;
        this.tempColor.setRGB(0.97 + stripe, 0.98 + stripe, 1.0);
      } else if (chunk.zone === 'DZIKI_LAS') {
        const puff = Math.sin(lx * 0.35 + wz * 0.18) * 0.025;
        this.tempColor.setRGB(0.91 + puff, 0.96 + puff, 1.0);
      } else {
        const stripe = Math.sin(lx * 1.15) * 0.015;
        this.tempColor.setRGB(0.95 + stripe, 0.97 + stripe, 1.0);
      }
      col.setXYZ(i, this.tempColor.r, this.tempColor.g, this.tempColor.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    if (chunkIndex < 0) return;

    const chunkSeed = (this.runSeed ^ Math.imul(chunkIndex + 31, 0x27d4eb2d)) >>> 0;
    const rng = createRng(chunkSeed);

    // Canyon rim spruce forest (or ice spires on Śnieżne Kotły)
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (WORLD.PLAYABLE_HALF_WIDTH + 2.2 + rng() * 14);
      const z = chunk.zStart - rng() * WORLD.CHUNK_LENGTH;
      const y = getTerrainHeight(x, z);
      chunk.obstacles.push({
        kind: chunk.zone === 'LODOWIEC' ? 'iceSpire' : 'tree',
        x,
        y,
        z,
        radius: 1.15,
        scale: 0.95 + rng() * 0.8,
        rotY: rng() * Math.PI * 2,
        nearMissed: false,
      });
    }

    const safeStartZ = -40;
    const startFlip = this.runSeed & 1;

    const addKickerWithStar = (
      x: number,
      zMid: number,
      length: number,
      height: number,
      halfWidth: number,
      spawnStar = true
    ) => {
      if (zMid > safeStartZ) return;
      if (chunk.hasZoneArch && Math.abs(zMid - chunk.zoneArchZ) < 14) return;
      const zStart = zMid + length * 0.5;
      const zEnd = zMid - length * 0.5;
      const yBaseStart = getTerrainHeight(x, zStart);
      const yBaseEnd = getTerrainHeight(x, zEnd);
      chunk.kickers.push({
        x,
        zStart,
        zEnd,
        halfWidth,
        height,
        length,
        yBaseStart,
        yBaseEnd,
        launched: false,
      });

      // Float a golden Aerial Star right along the sweet-spot slope-relative jump arc past the lip!
      if (spawnStar) {
        const starZ = zEnd - (7.0 + height * 2.0);
        const starY = getTerrainHeight(x, starZ) + height * 1.12 + 1.85;
        chunk.stars.push({ x, y: starY, z: starZ, collected: false, instanceIdx: -1 });
      }
    };

    if (chunk.zone === 'STOK_GLOWNY') {
      // === BŁĘKITNA TRASA SIELANA ===
      const tz = chunk.zStart - 30;
      chunk.liftTowers.push({ x: LIFT_X, y: getTerrainHeight(LIFT_X, tz), z: tz, nearMissed: false });

      if (chunkIndex % 2 === 0) {
        const cz = chunk.zStart - (18 + rng() * 20);
        const cx = -18.5;
        chunk.cannons.push({ x: cx, y: getTerrainHeight(cx, cz), z: cz, rotY: -0.35 + rng() * 0.3, nearMissed: false });
      }

      const jitterZ = rng() * 4;
      for (let i = 0; i < 2; i++) {
        const pz = chunk.zStart - (14 + jitterZ + i * (26 + rng() * 4));
        if (pz > safeStartZ || pz < chunk.zEnd + 4) continue;
        if (chunk.hasZoneArch && Math.abs(pz - chunk.zoneArchZ) < 12) continue;
        const isOrange = (chunkIndex * 2 + i + startFlip) % 2 === 0;
        const passSide: -1 | 1 = isOrange ? -1 : 1;
        const px = passSide * (2.6 + rng() * 4.2);
        chunk.slalomPoles.push({
          x: px,
          y: getTerrainHeight(px, pz),
          z: pz,
          passSide,
          isOrange,
          isTrainingCone: false,
          resolved: false,
        });
      }

      if (chunkIndex % 2 === 1) {
        addKickerWithStar(-11.2 + rng() * 2.4, chunk.zStart - 32, 8.2, 1.75, 2.5, true);
      }
    } else if (chunk.zone === 'POLANA_MALUCHA') {
      // === PRZEDSZKOLE SIELANA • POLANA MALUCHA ===
      for (let i = 0; i < 3; i++) {
        const pz = chunk.zStart - (11 + i * 19 + rng() * 3);
        if (pz > safeStartZ || pz < chunk.zEnd + 4) continue;
        if (chunk.hasZoneArch && Math.abs(pz - chunk.zoneArchZ) < 12) continue;
        const isOrange = (chunkIndex * 3 + i + startFlip) % 2 === 0;
        const passSide: -1 | 1 = isOrange ? -1 : 1;
        const px = passSide * (2.0 + rng() * 3.8);
        chunk.slalomPoles.push({
          x: px,
          y: getTerrainHeight(px, pz),
          z: pz,
          passSide,
          isOrange,
          isTrainingCone: true,
          resolved: false,
        });
      }
      addKickerWithStar((rng() > 0.5 ? 1 : -1) * (9.5 + rng() * 2.5), chunk.zStart - 28, 7.6, 1.5, 2.8, true);
    } else if (chunk.zone === 'DZIKI_LAS') {
      // === DZIKI LAS / FREERIDE ===
      const treeCount = 13 + Math.floor(rng() * 5);
      const rockCount = 6 + Math.floor(rng() * 4);
      const corridorPhase = (this.runSeed % 1000) * 0.01;
      const corridorX = Math.sin(chunkIndex * 0.92 + corridorPhase) * (8 + rng() * 4);

      for (let i = 0; i < treeCount; i++) {
        const z = chunk.zStart - 4 - rng() * (WORLD.CHUNK_LENGTH - 8);
        if (z > safeStartZ) continue;
        if (chunk.hasZoneArch && Math.abs(z - chunk.zoneArchZ) < 11) continue;
        let x = (rng() - 0.5) * (WORLD.PLAYABLE_HALF_WIDTH * 1.9);
        if (Math.abs(x - corridorX) < 3.6) x += x >= corridorX ? 4.0 : -4.0;
        if (chunk.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 3.5)) continue;
        chunk.obstacles.push({
          kind: 'tree',
          x,
          y: getTerrainHeight(x, z),
          z,
          radius: 1.05,
          scale: 0.88 + rng() * 0.78,
          rotY: rng() * Math.PI * 2,
          nearMissed: false,
        });
      }

      // Alpine granite rock clusters
      for (let i = 0; i < rockCount; i++) {
        const z = chunk.zStart - 5 - rng() * (WORLD.CHUNK_LENGTH - 10);
        if (z > safeStartZ) continue;
        if (chunk.hasZoneArch && Math.abs(z - chunk.zoneArchZ) < 11) continue;
        const x = (rng() - 0.5) * (WORLD.PLAYABLE_HALF_WIDTH * 1.75);
        if (Math.abs(x - corridorX) < 3.0) continue;
        if (chunk.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 3.4)) continue;
        const scale = 0.95 + rng() * 0.9;
        chunk.obstacles.push({
          kind: 'rock',
          x,
          y: getTerrainHeight(x, z),
          z,
          radius: 0.95 * scale,
          scale,
          rotY: rng() * Math.PI * 2,
          nearMissed: false,
        });
      }

      // Natural backcountry powder kicker with floating Aerial Star!
      if (chunkIndex % 2 === 0) {
        addKickerWithStar(corridorX * 0.65, chunk.zStart - 30, 8.5, 1.85, 2.7, true);
      }
    } else if (chunk.zone === 'SNOWPARK') {
      // === SIELANA PARK ===
      const lanes = [
        -9.0 + (rng() - 0.5) * 2.4,
        (rng() - 0.5) * 2.8,
        9.0 + (rng() - 0.5) * 2.4,
      ];
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      }

      const addRail = (x: number, zMid: number, length: number, isBox: boolean, colorIndex: number) => {
        if (zMid > safeStartZ) return;
        if (chunk.hasZoneArch && Math.abs(zMid - chunk.zoneArchZ) < 16) return;
        const zStart = zMid + length * 0.5;
        const zEnd = zMid - length * 0.5;
        const lift = isBox ? 0.62 : 0.92;
        chunk.rails.push({
          id: this.railIdCounter++,
          x,
          zStart,
          zEnd,
          yStart: getTerrainHeight(x, zStart) + lift,
          yEnd: getTerrainHeight(x, zEnd) + lift,
          halfWidth: isBox ? 0.72 : 0.28,
          isBox,
          colorIndex,
        });
      };

      const pattern = Math.floor(rng() * 4);
      const c0 = Math.floor(rng() * 3);
      const c1 = (c0 + 1) % 3;

      if (pattern === 0) {
        addKickerWithStar(lanes[0], chunk.zStart - (24 + rng() * 10), 9.8 + rng() * 2.2, 2.45 + rng() * 0.55, 2.9, true);
        addRail(lanes[1], chunk.zStart - (26 + rng() * 8), 16 + rng() * 5, false, c0);
        addRail(lanes[2], chunk.zStart - (30 + rng() * 8), 14 + rng() * 4, true, c1);
      } else if (pattern === 1) {
        addKickerWithStar(lanes[0], chunk.zStart - (18 + rng() * 8), 8.2 + rng() * 1.8, 1.85 + rng() * 0.45, 2.7, true);
        addKickerWithStar(lanes[1], chunk.zStart - (32 + rng() * 8), 11 + rng() * 2, 2.8 + rng() * 0.45, 3.0, true);
        addRail(lanes[2], chunk.zStart - (28 + rng() * 6), 19 + rng() * 4, rng() > 0.5, c0);
      } else if (pattern === 2) {
        addKickerWithStar(lanes[0], chunk.zStart - 15, 7.2, 1.35, 2.5, false);
        addRail(lanes[0], chunk.zStart - 39, 16, rng() > 0.35, c0);
        addKickerWithStar(lanes[1], chunk.zStart - (28 + rng() * 8), 10.4, 2.55 + rng() * 0.35, 2.9, true);
        addRail(lanes[2], chunk.zStart - (24 + rng() * 10), 17, false, c1);
      } else {
        addKickerWithStar(lanes[0], chunk.zStart - 30, 12.0, 3.1, 3.2, true);
        addRail(lanes[1], chunk.zStart - 22, 18, false, c0);
        addRail(lanes[2], chunk.zStart - 38, 18, true, c1);
      }
    } else if (chunk.zone === 'LODOWIEC') {
      // === ŚNIEŻNE KOTŁY • LODOWY KANION ===
      const corridorX = Math.sin(chunkIndex * 0.8 + (this.runSeed % 500) * 0.02) * 8.5;
      const spireCount = 11 + Math.floor(rng() * 4);
      for (let i = 0; i < spireCount; i++) {
        const z = chunk.zStart - 5 - rng() * (WORLD.CHUNK_LENGTH - 10);
        if (z > safeStartZ) continue;
        if (chunk.hasZoneArch && Math.abs(z - chunk.zoneArchZ) < 11) continue;
        let x = (rng() - 0.5) * (WORLD.PLAYABLE_HALF_WIDTH * 1.85);
        if (Math.abs(x - corridorX) < 4.2) x += x >= corridorX ? 4.6 : -4.6;
        if (chunk.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 3.8)) continue;
        const scale = 0.85 + rng() * 0.85;
        chunk.obstacles.push({
          kind: 'iceSpire',
          x,
          y: getTerrainHeight(x, z),
          z,
          radius: 1.0 * scale,
          scale,
          rotY: rng() * Math.PI * 2,
          nearMissed: false,
        });
      }
      addKickerWithStar(corridorX * 0.55, chunk.zStart - (26 + rng() * 14), 10.5, 2.45, 3.1, true);
    } else {
      // === NOCNY ZJAZD PRZY REFLEKTORACH ===
      const tz = chunk.zStart - 30;
      chunk.liftTowers.push({ x: LIFT_X, y: getTerrainHeight(LIFT_X, tz), z: tz, nearMissed: false });

      if (chunkIndex % 2 === 1) {
        const cz = chunk.zStart - 24;
        chunk.cannons.push({ x: -18.2, y: getTerrainHeight(-18.2, cz), z: cz, rotY: -0.25, nearMissed: false });
      }

      for (let i = 0; i < 3; i++) {
        const lz = chunk.zStart - (10 + i * 20);
        for (const side of [-1, 1] as const) {
          const lx = side * 19.2;
          chunk.lamps.push({ x: lx, y: getTerrainHeight(lx, lz), z: lz, side, nearMissed: false });
        }
      }

      for (let i = 0; i < 2; i++) {
        const pz = chunk.zStart - (15 + i * 28 + rng() * 4);
        if (pz > safeStartZ || pz < chunk.zEnd + 4) continue;
        if (chunk.hasZoneArch && Math.abs(pz - chunk.zoneArchZ) < 12) continue;
        const isOrange = (chunkIndex * 2 + i + startFlip) % 2 === 0;
        const passSide: -1 | 1 = isOrange ? -1 : 1;
        const px = passSide * (3.0 + rng() * 4.0);
        chunk.slalomPoles.push({
          x: px,
          y: getTerrainHeight(px, pz),
          z: pz,
          passSide,
          isOrange,
          isTrainingCone: false,
          resolved: false,
        });
      }

      if (rng() > 0.35) {
        addKickerWithStar((rng() > 0.5 ? 1 : -1) * 9.0, chunk.zStart - 30, 9.0, 2.1, 2.7, true);
      }
    }
  }

  public refreshInstances(): void {
    this.rebuildInstances();
  }

  private rebuildInstances(): void {
    let treeCount = 0;
    let rockCount = 0;
    let iceCount = 0;
    let poleCount = 0;
    let coneCount = 0;
    let kickerCount = 0;
    let railCount = 0;
    let postCount = 0;
    let lampCount = 0;
    let towerCount = 0;
    let cannonCount = 0;

    this.activeStarRefs.length = 0;

    for (const arch of this.zoneArches) {
      arch.inUse = false;
      arch.group.visible = false;
    }

    const coralCol = new THREE.Color(0xe04631);
    const blueCol = new THREE.Color(0x0ea5e9);
    const coneGreen = new THREE.Color(0x22c55e);
    const coneGold = new THREE.Color(0xfacc15);
    const railPalette = [
      new THREE.Color(0xfacc15),
      new THREE.Color(0x22d3ee),
      new THREE.Color(0xe04631),
    ];

    for (const chunk of this.chunks) {
      if (chunk.hasZoneArch && chunk.zoneArchType) {
        const arch = this.zoneArches.find((a) => !a.inUse);
        if (arch) {
          arch.inUse = true;
          arch.group.visible = true;
          const y = getTerrainHeight(0, chunk.zoneArchZ);
          arch.group.position.set(0, y, chunk.zoneArchZ);
          arch.pillarMat.color.set(ZONE_META[chunk.zoneArchType].bannerColor);
          this.paintZoneBanner(arch.bannerTex, chunk.zoneArchType);
        }
      }

      for (const obs of chunk.obstacles) {
        if (obs.smashed) continue;
        if (obs.kind === 'tree' && treeCount < MAX_TREES) {
          this.dummy.position.set(obs.x, obs.y - 0.15, obs.z);
          this.dummy.rotation.set(0, obs.rotY, 0);
          this.dummy.scale.setScalar(obs.scale);
          this.dummy.updateMatrix();
          this.treeTrunkMesh.setMatrixAt(treeCount, this.dummy.matrix);
          this.treeLowerMesh.setMatrixAt(treeCount, this.dummy.matrix);
          this.treeUpperMesh.setMatrixAt(treeCount, this.dummy.matrix);
          treeCount++;
        } else if (obs.kind === 'rock' && rockCount < MAX_ROCKS) {
          this.dummy.position.set(obs.x, obs.y - 0.15, obs.z);
          this.dummy.rotation.set(obs.rotY * 0.3, obs.rotY, obs.rotY * 0.2);
          this.dummy.scale.set(obs.scale * 1.2, obs.scale * 0.85, obs.scale);
          this.dummy.updateMatrix();
          this.rockMesh.setMatrixAt(rockCount, this.dummy.matrix);
          rockCount++;
        } else if (obs.kind === 'iceSpire' && iceCount < MAX_ICE_SPIRES) {
          this.dummy.position.set(obs.x, obs.y - 0.2, obs.z);
          this.dummy.rotation.set((obs.rotY % 0.3) - 0.15, obs.rotY, ((obs.rotY * 2) % 0.3) - 0.15);
          this.dummy.scale.set(obs.scale * 0.9, obs.scale * 1.2, obs.scale * 0.9);
          this.dummy.updateMatrix();
          this.iceSpireMesh.setMatrixAt(iceCount, this.dummy.matrix);
          iceCount++;
        }
      }

      for (const pole of chunk.slalomPoles) {
        if (pole.smashed) continue;
        if (poleCount >= MAX_SLALOM_POLES) break;
        const py = getTerrainHeight(pole.x, pole.z);
        const dirYaw = pole.passSide < 0 ? Math.PI : 0;

        if (pole.isTrainingCone && coneCount < MAX_TRAINING_CONES) {
          const col = pole.isOrange ? coneGold : coneGreen;
          this.dummy.position.set(pole.x, py - 0.04, pole.z);
          this.dummy.rotation.set(0, dirYaw, 0);
          this.dummy.scale.setScalar(1);
          this.dummy.updateMatrix();
          this.trainingConeMesh.setMatrixAt(coneCount, this.dummy.matrix);
          this.trainingConeMesh.setColorAt(coneCount, col);
          coneCount++;

          const sideY = getTerrainHeight(pole.x + pole.passSide * 5.8, pole.z);
          const lateralTilt = Math.atan2(sideY - py, 5.8);
          this.dummy.position.set(pole.x, py + 0.04, pole.z);
          this.dummy.rotation.set(-WORLD.SLOPE_ANGLE, dirYaw, lateralTilt);
          this.dummy.scale.setScalar(1);
          this.dummy.updateMatrix();
          this.slalomDyeMesh.setMatrixAt(poleCount, this.dummy.matrix);
          this.slalomDyeMesh.setColorAt(poleCount, col);
          this.dummy.scale.setScalar(0);
          this.dummy.updateMatrix();
          this.slalomPoleMesh.setMatrixAt(poleCount, this.dummy.matrix);
          this.slalomFlagMesh.setMatrixAt(poleCount, this.dummy.matrix);
          poleCount++;
        } else {
          const col = pole.isOrange ? coralCol : blueCol;
          this.dummy.position.set(pole.x, py - 0.06, pole.z);
          this.dummy.rotation.set(0, dirYaw, 0);
          this.dummy.scale.setScalar(1);
          this.dummy.updateMatrix();
          this.slalomPoleMesh.setMatrixAt(poleCount, this.dummy.matrix);
          this.slalomPoleMesh.setColorAt(poleCount, col);
          this.slalomFlagMesh.setMatrixAt(poleCount, this.dummy.matrix);
          this.slalomFlagMesh.setColorAt(poleCount, col);

          const sideY = getTerrainHeight(pole.x + pole.passSide * 5.8, pole.z);
          const lateralTilt = Math.atan2(sideY - py, 5.8);
          this.dummy.position.set(pole.x, py + 0.04, pole.z);
          this.dummy.rotation.set(-WORLD.SLOPE_ANGLE, dirYaw, lateralTilt);
          this.dummy.scale.setScalar(1);
          this.dummy.updateMatrix();
          this.slalomDyeMesh.setMatrixAt(poleCount, this.dummy.matrix);
          this.slalomDyeMesh.setColorAt(poleCount, col);
          poleCount++;
        }
      }

      for (const k of chunk.kickers) {
        if (kickerCount >= MAX_KICKERS) break;
        const zMid = (k.zStart + k.zEnd) * 0.5;
        const yMid = (k.yBaseStart + k.yBaseEnd) * 0.5;
        const slopePitch = Math.atan2(k.yBaseStart - k.yBaseEnd, k.length);

        this.dummy.position.set(k.x, yMid - 0.18, zMid);
        this.dummy.rotation.set(-slopePitch, 0, 0);
        this.dummy.scale.set(k.halfWidth * 2, k.height, k.length);
        this.dummy.updateMatrix();
        this.kickerMesh.setMatrixAt(kickerCount, this.dummy.matrix);

        this.dummy.position.set(k.x, k.yBaseEnd + k.height - 0.12, k.zEnd + 0.05);
        this.dummy.rotation.set(-slopePitch, 0, 0);
        this.dummy.scale.set(k.halfWidth * 2, 1, 1);
        this.dummy.updateMatrix();
        this.kickerLipMesh.setMatrixAt(kickerCount, this.dummy.matrix);
        kickerCount++;
      }

      for (const r of chunk.rails) {
        if (r.smashed) continue;
        if (railCount >= MAX_RAILS) break;
        const length = Math.abs(r.zStart - r.zEnd);
        const zMid = (r.zStart + r.zEnd) * 0.5;
        const yMid = (r.yStart + r.yEnd) * 0.5;
        const pitch = Math.atan2(r.yStart - r.yEnd, length);
        const barW = r.isBox ? r.halfWidth * 2 : 0.22;
        const barH = r.isBox ? 0.34 : 0.16;

        this.dummy.position.set(r.x, yMid, zMid);
        this.dummy.rotation.set(-pitch, 0, 0);
        this.dummy.scale.set(barW, barH, length);
        this.dummy.updateMatrix();
        this.railBarMesh.setMatrixAt(railCount, this.dummy.matrix);
        this.railBarMesh.setColorAt(railCount, railPalette[r.colorIndex % railPalette.length]);
        railCount++;

        for (const t of [0.1, 0.5, 0.9]) {
          if (postCount >= MAX_RAIL_POSTS) break;
          const pz = THREE.MathUtils.lerp(r.zStart, r.zEnd, t);
          const pyTop = THREE.MathUtils.lerp(r.yStart, r.yEnd, t) - barH * 0.5;
          const pyGround = getTerrainHeight(r.x, pz) - 0.2;
          const h = Math.max(0.3, pyTop - pyGround);
          this.dummy.position.set(r.x, pyGround + h * 0.5, pz);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.set(r.isBox ? 2.4 : 1, h, r.isBox ? 1.8 : 1);
          this.dummy.updateMatrix();
          this.railPostMesh.setMatrixAt(postCount, this.dummy.matrix);
          postCount++;
        }
      }

      for (const lamp of chunk.lamps) {
        if (lamp.smashed) continue;
        if (lampCount >= MAX_LAMPS) break;
        this.dummy.position.set(lamp.x, lamp.y - 0.2, lamp.z);
        this.dummy.rotation.set(0, lamp.side > 0 ? Math.PI : 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.lampPostMesh.setMatrixAt(lampCount, this.dummy.matrix);
        this.lampHeadMesh.setMatrixAt(lampCount, this.dummy.matrix);
        lampCount++;
      }

      for (const tower of chunk.liftTowers) {
        if (tower.smashed) continue;
        if (towerCount >= MAX_LIFT_TOWERS) break;
        this.dummy.position.set(tower.x, tower.y - 0.4, tower.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.liftPylonMesh.setMatrixAt(towerCount, this.dummy.matrix);
        this.liftCrossbarMesh.setMatrixAt(towerCount, this.dummy.matrix);
        towerCount++;
      }

      for (const c of chunk.cannons) {
        if (c.smashed) continue;
        if (cannonCount >= MAX_CANNONS) break;
        this.dummy.position.set(c.x, c.y - 0.1, c.z);
        this.dummy.rotation.set(0, c.rotY, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.cannonBaseMesh.setMatrixAt(cannonCount, this.dummy.matrix);
        this.cannonBarrelMesh.setMatrixAt(cannonCount, this.dummy.matrix);
        cannonCount++;
      }

      for (const star of chunk.stars) {
        if (this.activeStarRefs.length >= MAX_STARS) break;
        star.instanceIdx = this.activeStarRefs.length;
        this.activeStarRefs.push(star);
      }
    }

    this.treeTrunkMesh.count = treeCount;
    this.treeLowerMesh.count = treeCount;
    this.treeUpperMesh.count = treeCount;
    this.rockMesh.count = rockCount;
    this.iceSpireMesh.count = iceCount;
    this.slalomPoleMesh.count = poleCount;
    this.slalomFlagMesh.count = poleCount;
    this.slalomDyeMesh.count = poleCount;
    this.trainingConeMesh.count = coneCount;
    this.kickerMesh.count = kickerCount;
    this.kickerLipMesh.count = kickerCount;
    this.railBarMesh.count = railCount;
    this.railPostMesh.count = postCount;
    this.lampPostMesh.count = lampCount;
    this.lampHeadMesh.count = lampCount;
    this.liftPylonMesh.count = towerCount;
    this.liftCrossbarMesh.count = towerCount;
    this.cannonBaseMesh.count = cannonCount;
    this.cannonBarrelMesh.count = cannonCount;
    this.starMesh.count = this.activeStarRefs.length;

    const meshes = [
      this.treeTrunkMesh,
      this.treeLowerMesh,
      this.treeUpperMesh,
      this.rockMesh,
      this.iceSpireMesh,
      this.slalomPoleMesh,
      this.slalomFlagMesh,
      this.slalomDyeMesh,
      this.trainingConeMesh,
      this.kickerMesh,
      this.kickerLipMesh,
      this.railBarMesh,
      this.railPostMesh,
      this.lampPostMesh,
      this.lampHeadMesh,
      this.liftPylonMesh,
      this.liftCrossbarMesh,
      this.cannonBaseMesh,
      this.cannonBarrelMesh,
    ];
    for (const m of meshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  public sampleKickerAt(x: number, z: number): { y: number; progress: number; kicker: KickerObstacle } | null {
    for (const chunk of this.chunks) {
      if (z > chunk.zStart + 2 || z < chunk.zEnd - 2) continue;
      for (const k of chunk.kickers) {
        if (Math.abs(x - k.x) <= k.halfWidth + 0.25 && z <= k.zStart && z >= k.zEnd - 0.5) {
          const t = THREE.MathUtils.clamp((k.zStart - z) / k.length, 0, 1);
          const baseY = THREE.MathUtils.lerp(k.yBaseStart, k.yBaseEnd, t);
          const lift = k.height * (t * t * 0.72 + t * 0.28);
          return { y: baseY + lift, progress: t, kicker: k };
        }
      }
    }
    return null;
  }

  public dispose(): void {
    this.terrainMat.dispose();
    for (const chunk of this.chunks) chunk.mesh.geometry.dispose();
    for (const arch of this.zoneArches) {
      arch.bannerTex.dispose();
      arch.bannerMat.dispose();
      arch.pillarMat.dispose();
    }
  }
}
