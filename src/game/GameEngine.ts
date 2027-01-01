import * as THREE from 'three';
import type {
  GameMode,
  GamePhase,
  GameSnapshot,
  InstructorProfile,
  QualityLevel,
  RiderState,
  TrickCallout,
  ZoneType,
} from '../types';
import { AudioEngine } from '../audio/AudioEngine';
import { InputManager } from '../input/InputManager';
import { CameraRig } from './CameraRig';
import { ChessSpotRig } from './ChessEasterEgg';
import { FiretruckRig } from './FiretruckEasterEgg';
import { getInstructorById, PHYSICS, STUDENT_TIERS, WORLD, ZONE_META } from './constants';
import { ParticleSystem } from './ParticleSystem';
import { InstructorRig, StudentKidRig, TetherRope } from './RiderModels';
import { getDistanceAtZ, getTerrainHeight, getTerrainNormal, getZoneAtDistance } from './TerrainMath';
import { WorldGenerator, type RailObstacle } from './WorldGenerator';

export interface EngineListeners {
  onSnapshot: (snapshot: GameSnapshot) => void;
  onCallout: (callout: TrickCallout) => void;
  onZoneBanner: (zone: ZoneType) => void;
  onWipeoutReady: (snapshot: GameSnapshot) => void;
}

function wrapToPi(angle: number): number {
  let a = (angle + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly fog: THREE.FogExp2;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly cameraRig: CameraRig;
  private readonly world: WorldGenerator;
  private readonly rider: InstructorRig;
  private readonly studentKid: StudentKidRig;
  private readonly tetherRope: TetherRope;
  private readonly chessSpot: ChessSpotRig;
  private readonly firetruck: FiretruckRig;
  private readonly particles: ParticleSystem;
  private readonly input: InputManager;
  private readonly audio: AudioEngine;
  private readonly listeners: EngineListeners;

  private quality: QualityLevel = 'HIGH';
  private phase: GamePhase = 'START';
  private gameMode: GameMode = 'LESSON';
  private instructor: InstructorProfile;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private calloutSeq = 1;

  // Rider physics state
  private riderState: RiderState = 'GROUND';
  private x = 0;
  private y = 0;
  private z = 0;
  private vx = 0;
  private vy = 0;
  private speed = 20;
  private prevZ = 0;
  private prevGroundY = 0;

  // Kid follower state (LESSON mode)
  private kidX = -0.8;
  private kidY = 0;
  private kidZ = 2.6;
  private kidVy = 0;
  private kidCarve = 0;
  private kidCheerTimer = 0;
  private studentLevel = 1;
  private studentXp = 0;

  // Orientation & Tricks
  private carveVisual = 0;
  private crouchCharge = 0;
  private spinAngle = 0;
  private spinAccum = 0;
  private spinAwardedSteps = 0;
  private flipAngle = 0;
  private flipAccum = 0;
  private flipAwardedCount = 0;
  private corkRollAngle = 0;
  private didCorkInAir = false;
  private grabbing = false;
  private grabDuration = 0;
  private grabAwarded = false;
  private airActionHoldTime = 0;
  private quickGrabTimer = 0;
  private quickGrabType: 'none' | 'method' | 'spread' = 'none';
  private quickGrabAwarded = false;
  private launchedFromRail = false;
  private airTime = 0;
  private airTrickPoints = 0;
  private airTrickCount = 0;
  private activeSpinRate = 0;
  private justLaunchedFromKicker = false;
  private coyoteTimer = 0;

  // Rail grind state
  private activeRail: RailObstacle | null = null;
  private lastGrindRailId = -1;
  private grindBalance = 0;
  private grindDriftDir = 1;
  private grindDistance = 0;
  private grindIsBoardslide = false;
  private grindPointAcc = 0;

  // Score, Combo & Boost
  private score = 0;
  private comboPoints = 0;
  private comboMultiplier = 1;
  private comboTimer = 0;
  private bestCombo = 0;
  private boostCharge = 0.25;
  private boostActive = false;
  private boostTimer = 0;
  private currentZone: ZoneType = 'STOK_GLOWNY';
  private distanceM = 0;
  private slalomStreak = 0;

  // Wipeout handling
  private wipeoutReason = '';
  private wipeoutTimer = 0;
  private wipeoutNotified = false;

  // Reusable vectors & atmosphere colors
  private readonly surfaceNormal = new THREE.Vector3(0, 1, 0);
  private readonly kidNormal = new THREE.Vector3(0, 1, 0);
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private readonly alignQuat = new THREE.Quaternion();
  private readonly kidQuat = new THREE.Quaternion();
  private readonly currentSkyColor = new THREE.Color(ZONE_META.STOK_GLOWNY.skyColor);
  private readonly currentFogColor = new THREE.Color(ZONE_META.STOK_GLOWNY.fogColor);
  private readonly targetSkyColor = new THREE.Color(ZONE_META.STOK_GLOWNY.skyColor);
  private readonly targetFogColor = new THREE.Color(ZONE_META.STOK_GLOWNY.fogColor);
  private readonly targetSunColor = new THREE.Color(ZONE_META.STOK_GLOWNY.sunColor);
  private readonly targetHemiSky = new THREE.Color(ZONE_META.STOK_GLOWNY.hemiSky);
  private readonly targetHemiGround = new THREE.Color(ZONE_META.STOK_GLOWNY.hemiGround);

  private sprayCooldown = 0;
  private sparkCooldown = 0;
  private hudEmitTimer = 0;
  private chessQuipCooldown = 0;
  private chessQuipIdx = 0;
  private smashSoundCooldown = 0;
  private smashCalloutCooldown = 0;
  private readonly chessSpotX = 120;
  private readonly chessSpotZ = 8;
  private chessSpotY = 22;

  constructor(
    canvas: HTMLCanvasElement,
    input: InputManager,
    audio: AudioEngine,
    listeners: EngineListeners
  ) {
    this.input = input;
    this.audio = audio;
    this.listeners = listeners;

    this.instructor = getInstructorById(this.loadSavedString('sielana_instructor', 'marysia'));
    const savedMode = this.loadSavedString('sielana_mode', 'LESSON');
    this.gameMode = savedMode === 'SOLO' ? 'SOLO' : 'LESSON';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;

    this.scene = new THREE.Scene();
    this.scene.background = this.currentSkyColor;
    this.fog = new THREE.FogExp2(ZONE_META.STOK_GLOWNY.fogColor, ZONE_META.STOK_GLOWNY.fogDensity);
    this.scene.fog = this.fog;

    this.hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x5c8cc2, 1.08);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9ee, 1.78);
    this.sunLight.position.set(28, 48, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.camera.left = -36;
    this.sunLight.shadow.camera.right = 36;
    this.sunLight.shadow.camera.top = 36;
    this.sunLight.shadow.camera.bottom = -36;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.cameraRig = new CameraRig(window.innerWidth / Math.max(1, window.innerHeight));
    this.world = new WorldGenerator();
    this.rider = new InstructorRig(this.instructor);
    this.studentKid = new StudentKidRig(this.instructor.discipline);
    this.tetherRope = new TetherRope();
    this.chessSpot = new ChessSpotRig();
    this.firetruck = new FiretruckRig();
    this.particles = new ParticleSystem();

    this.chessSpotY = 22;
    this.chessSpot.root.position.set(this.chessSpotX, this.chessSpotY, this.chessSpotZ);

    this.scene.add(this.world.group);
    this.scene.add(this.rider.root);
    this.scene.add(this.studentKid.root);
    this.scene.add(this.tetherRope.mesh);
    this.scene.add(this.chessSpot.root);
    this.scene.add(this.firetruck.root);
    this.scene.add(this.particles.mesh);

    this.syncStudentVisibility();
    this.resetRunState();
    this.applyQuality(this.loadSavedQuality());
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
  }

  private loadSavedString(key: string, fallback: string): string {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  private loadSavedQuality(): QualityLevel {
    const saved = this.loadSavedString('alpine_flow_quality', 'HIGH');
    return saved === 'LOW' ? 'LOW' : 'HIGH';
  }

  public getQuality(): QualityLevel {
    return this.quality;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public getGameMode(): GameMode {
    return this.gameMode;
  }

  public getInstructorId(): InstructorProfile['id'] {
    return this.instructor.id;
  }

  private isChessMode(): boolean {
    return Boolean(this.instructor.isChessEasterEgg);
  }

  private isFiretruckMode(): boolean {
    return Boolean(this.instructor.isFiretruckEasterEgg);
  }

  public setInstructor(id: string): void {
    const next = getInstructorById(id);
    this.instructor = next;
    try {
      localStorage.setItem('sielana_instructor', next.id);
    } catch {
      // ignore
    }
    this.rider.rebuild(next);
    this.studentKid.rebuild(next.discipline);
    this.syncStudentVisibility();
    this.emitSnapshot(true);
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    try {
      localStorage.setItem('sielana_mode', mode);
    } catch {
      // ignore
    }
    this.syncStudentVisibility();
    this.emitSnapshot(true);
  }

  private syncStudentVisibility(): void {
    const chess = this.isChessMode();
    const truck = this.isFiretruckMode();
    const showKid = this.gameMode === 'LESSON';
    this.rider.root.visible = !chess && !truck;
    this.firetruck.root.visible = truck;
    this.studentKid.root.visible = showKid && !truck;
    this.tetherRope.mesh.visible = showKid && !chess && !truck;
    this.chessSpot.setShowKidOpponent(chess && showKid);
  }

  public applyQuality(quality: QualityLevel): void {
    this.quality = quality;
    try {
      localStorage.setItem('alpine_flow_quality', quality);
    } catch {
      // ignore
    }
    const shadows = quality === 'HIGH';
    this.renderer.shadowMap.enabled = shadows;
    this.sunLight.castShadow = shadows;
    this.world.setShadowsEnabled(shadows);
    this.particles.setQuality(quality);

    const maxDpr = quality === 'HIGH' ? 2 : 1.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.handleResize();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public startRun(): void {
    this.audio.unlock();
    this.resetRunState();
    this.phase = 'PLAYING';
    this.input.setEnabled(true);
    if (this.isChessMode()) {
      this.audio.setRunActive(false);
      this.emitCallout('♟️ DAMIAN GRA W SZACHY', 'DZISIAJ NIE ZJEŻDŻA • 0 KM/H', 'emerald');
    } else if (this.isFiretruckMode()) {
      this.audio.setRunActive(true);
      this.emitCallout('🚒 ARTUR NA SYGNALE!', 'TARANUJE WSZYSTKO • 0 PKT', 'rose');
      this.listeners.onZoneBanner(this.currentZone);
    } else {
      this.audio.setRunActive(true);
      this.listeners.onZoneBanner(this.currentZone);
    }
    this.emitSnapshot(true);
  }

  public pause(): void {
    if (this.phase !== 'PLAYING') return;
    this.phase = 'PAUSED';
    this.input.setEnabled(false);
    this.audio.setRunActive(false);
    this.emitSnapshot(true);
  }

  public resume(): void {
    if (this.phase !== 'PAUSED') return;
    this.phase = 'PLAYING';
    this.input.setEnabled(true);
    this.audio.setRunActive(!this.isChessMode());
    this.lastTimestamp = performance.now();
    this.emitSnapshot(true);
  }

  public returnToMenu(): void {
    this.resetRunState();
    this.phase = 'START';
    this.input.setEnabled(false);
    this.audio.setRunActive(false);
    this.emitSnapshot(true);
  }

  public resetRunState(): void {
    this.world.reset(this.gameMode);
    this.chessSpotY = 22;
    this.chessSpot.root.position.set(this.chessSpotX, this.chessSpotY, this.chessSpotZ);
    this.chessQuipCooldown = 0;

    this.riderState = 'GROUND';
    if (this.isChessMode()) {
      this.x = this.chessSpotX;
      this.z = this.chessSpotZ;
      this.prevZ = this.chessSpotZ;
      this.y = this.chessSpotY;
      this.prevGroundY = this.chessSpotY;
      this.vx = 0;
      this.vy = 0;
      this.speed = 0;
    } else {
      this.x = 0;
      this.z = 0;
      this.prevZ = 0;
      this.y = getTerrainHeight(0, 0);
      this.prevGroundY = this.y;
      this.vx = 0;
      this.vy = 0;
      this.speed = 19;
    }

    this.kidX = -0.85;
    this.kidZ = 2.65;
    this.kidY = getTerrainHeight(this.kidX, this.kidZ);
    this.kidVy = 0;
    this.kidCarve = 0;
    this.kidCheerTimer = 0;
    this.studentLevel = 1;
    this.studentXp = 0;

    this.carveVisual = 0;
    this.crouchCharge = 0;
    this.spinAngle = 0;
    this.spinAccum = 0;
    this.spinAwardedSteps = 0;
    this.flipAngle = 0;
    this.flipAccum = 0;
    this.flipAwardedCount = 0;
    this.corkRollAngle = 0;
    this.didCorkInAir = false;
    this.grabbing = false;
    this.grabDuration = 0;
    this.grabAwarded = false;
    this.airActionHoldTime = 0;
    this.quickGrabTimer = 0;
    this.quickGrabType = 'none';
    this.quickGrabAwarded = false;
    this.launchedFromRail = false;
    this.airTime = 0;
    this.airTrickPoints = 0;
    this.airTrickCount = 0;
    this.activeSpinRate = 0;
    this.justLaunchedFromKicker = false;
    this.coyoteTimer = 0;

    this.activeRail = null;
    this.lastGrindRailId = -1;
    this.grindBalance = 0;
    this.grindDriftDir = 1;
    this.grindDistance = 0;
    this.grindIsBoardslide = false;
    this.grindPointAcc = 0;

    this.score = 0;
    this.comboPoints = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.boostCharge = 0.25;
    this.boostActive = false;
    this.boostTimer = 0;
    this.distanceM = 0;
    this.currentZone = getZoneAtDistance(0);
    this.slalomStreak = 0;
    this.wipeoutReason = '';
    this.wipeoutTimer = 0;
    this.wipeoutNotified = false;

    this.particles.reset();
    this.input.resetInputState();
    this.syncStudentVisibility();

    // Immediately match atmosphere to opening zone
    const openMeta = ZONE_META[this.currentZone];
    this.currentSkyColor.setHex(openMeta.skyColor);
    this.currentFogColor.setHex(openMeta.fogColor);
    this.fog.color.copy(this.currentFogColor);
    this.fog.density = openMeta.fogDensity;

    this.rider.root.position.set(this.x, this.y, this.z);
    this.rider.spinGroup.rotation.set(0, 0, 0);
    this.rider.flipGroup.rotation.set(0, 0, 0);
    this.firetruck.root.position.set(this.x, this.y, this.z);
    this.firetruck.bodyGroup.rotation.set(0, 0, 0);
    this.smashSoundCooldown = 0;
    this.smashCalloutCooldown = 0;

    this.studentKid.root.position.set(this.kidX, this.kidY, this.kidZ);
    this.tetherRope.update(this.x, this.y + 0.85, this.z + 0.15, this.kidX, this.kidY + 0.55, this.kidZ - 0.15);

    if (this.isChessMode()) {
      this.cameraRig.camera.position.set(
        this.chessSpotX + 1.4,
        this.chessSpotY + 2.25,
        this.chessSpotZ + 4.15
      );
      this.cameraRig.camera.lookAt(this.chessSpotX, this.chessSpotY + 0.95, this.chessSpotZ - 0.15);
    } else {
      this.cameraRig.snapTo({
        x: this.x,
        y: this.y,
        z: this.z,
        speed: this.speed,
        carveAmount: 0,
        heightAboveGround: 0,
        boostActive: false,
        wipeout: false,
        firetruck: this.isFiretruckMode(),
      });
    }
  }

  private getViewportSize(): { width: number; height: number } {
    const vv = window.visualViewport;
    return {
      width: Math.max(1, Math.round(vv ? vv.width : window.innerWidth)),
      height: Math.max(1, Math.round(vv ? vv.height : window.innerHeight)),
    };
  }

  private handleResize = (): void => {
    const { width, height } = this.getViewportSize();
    this.cameraRig.resize(width, height);
    const maxDpr = this.quality === 'HIGH' ? 2 : 1.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(width, height, false);
  };

  private loop = (timestamp: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase === 'START') {
      this.elapsedTime += dt;
      this.updateStartAttract(dt);
      this.world.animateProps(this.elapsedTime, this.z);
      this.renderer.render(this.scene, this.cameraRig.camera);
      return;
    }

    if (this.phase === 'PAUSED') {
      this.renderer.render(this.scene, this.cameraRig.camera);
      return;
    }

    this.elapsedTime += dt;
    this.stepSimulation(dt);
    this.world.animateProps(this.elapsedTime, this.z);
    this.particles.update(dt);
    this.updateLightingAndAtmosphere(dt);
    this.renderer.render(this.scene, this.cameraRig.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitSnapshot(false);
    }
  };

  private updateStartAttract(dt: number): void {
    this.chessSpot.update(dt, this.elapsedTime);

    if (this.isChessMode()) {
      this.x = this.chessSpotX;
      this.y = this.chessSpotY;
      this.z = this.chessSpotZ;

      if (this.gameMode === 'LESSON') {
        const kx = this.chessSpotX - 0.92;
        const kz = this.chessSpotZ + 0.88;
        this.studentKid.root.position.set(kx, this.chessSpotY, kz);
        this.studentKid.root.rotation.set(0, Math.PI - 0.55, 0);
        this.studentKid.updatePose({
          dt,
          time: this.elapsedTime,
          speed: 0,
          carveAmount: 0,
          inAir: false,
          skillLevel: 1,
          cheerTimer: Math.sin(this.elapsedTime * 0.6) > 0.8 ? 0.4 : 0,
        });
      }

      // Frame Damian's snowy chess clearing neatly in the left-center Start Screen window!
      this.cameraRig.camera.position.set(
        this.chessSpotX + 1.55 + Math.sin(this.elapsedTime * 0.35) * 0.28,
        this.chessSpotY + 2.1,
        this.chessSpotZ + 4.35
      );
      this.cameraRig.camera.lookAt(this.chessSpotX + 0.95, this.chessSpotY + 0.92, this.chessSpotZ - 0.18);
      this.updateLightingAndAtmosphere(dt);
      return;
    }

    if (this.isFiretruckMode()) {
      const groundY = getTerrainHeight(0, 0);
      this.x = 0;
      this.y = groundY;
      this.z = 0;
      this.firetruck.root.position.set(0, groundY, 0);
      getTerrainNormal(0, 0, this.surfaceNormal);
      this.alignQuat.setFromUnitVectors(this.upAxis, this.surfaceNormal);
      this.firetruck.root.quaternion.slerp(this.alignQuat, 1 - Math.exp(-8 * dt));
      this.firetruck.bodyGroup.rotation.y = Math.PI + 0.56 + Math.sin(this.elapsedTime * 0.45) * 0.22;
      this.firetruck.update({
        dt,
        time: this.elapsedTime,
        speed: 0,
        steer: 0,
        inAir: false,
      });

      // Heroic 3/4 view showing full red firetruck, flashing lights, silver ladder & gray-haired Artur cleanly between UI panels!
      this.cameraRig.camera.position.set(1.95, groundY + 3.1, 8.35);
      this.cameraRig.camera.lookAt(1.1, groundY + 2.15, -0.2);
      this.updateLightingAndAtmosphere(dt);
      return;
    }

    const sway = Math.sin(this.elapsedTime * 1.1) * 0.24;
    const groundY = getTerrainHeight(0, 0);
    this.x = 0;
    this.y = groundY;
    this.z = 0;
    this.rider.root.position.set(0, groundY, 0);
    getTerrainNormal(0, 0, this.surfaceNormal);
    this.alignQuat.setFromUnitVectors(this.upAxis, this.surfaceNormal);
    this.rider.root.quaternion.slerp(this.alignQuat, 1 - Math.exp(-8 * dt));

    // Keep Marysia & Karol nicely front-angled toward camera on Start Screen so face, goggles, hair, sling bag & board shine!
    const baseYaw = this.instructor.discipline === 'SNOWBOARD' ? Math.PI + 0.42 : Math.PI;
    const showcaseYaw = baseYaw + Math.sin(this.elapsedTime * 0.55) * 0.34;
    this.rider.spinGroup.rotation.set(0, showcaseYaw, -sway * 0.1);
    this.rider.flipGroup.rotation.set(0, 0, 0);

    this.rider.updatePose({
      dt,
      time: this.elapsedTime,
      speed: 14,
      carveAmount: sway,
      crouch: 0.06 + Math.sin(this.elapsedTime * 1.8) * 0.04,
      inAir: false,
      grabbing: false,
      quickGrabType: 'none',
      grinding: false,
      grindBalance: 0,
      wipeout: false,
      wipeoutTime: 0,
    });

    // Showcase the attached kid standing playfully beside the instructor in LESSON mode!
    if (this.gameMode === 'LESSON') {
      const kx = -0.95;
      const kz = 0.55;
      const ky = getTerrainHeight(kx, kz);
      this.studentKid.root.position.set(kx, ky, kz);
      this.studentKid.root.rotation.set(0, Math.PI - 0.25 + Math.sin(this.elapsedTime * 0.8) * 0.2, 0);
      this.studentKid.updatePose({
        dt,
        time: this.elapsedTime,
        speed: 8,
        carveAmount: sway * 0.7,
        inAir: false,
        skillLevel: 1,
        cheerTimer: Math.sin(this.elapsedTime * 0.7) > 0.75 ? 0.5 : 0,
      });
      this.tetherRope.update(-0.1, groundY + 0.88, 0.08, kx + 0.08, ky + 0.55, kz - 0.05);
    }

    // Frame both Instructor & Kid nicely in the open left-center showcase window!
    this.cameraRig.camera.position.set(0.85, groundY + 1.5, 4.15);
    this.cameraRig.camera.lookAt(0.65, groundY + 0.88, 0.1);
    this.updateLightingAndAtmosphere(dt);
  }

  private stepSimulation(dt: number): void {
    const input = this.input.poll(dt);

    if (this.isChessMode()) {
      this.stepChessEasterEgg(dt, input);
      return;
    }

    if (this.isFiretruckMode()) {
      this.stepFiretruckRun(dt, input);
      return;
    }

    if (this.phase === 'WIPEOUT') {
      this.wipeoutTimer += dt;
      this.speed = Math.max(0, this.speed - 24 * dt);
      this.z -= this.speed * dt;
      this.x += this.vx * dt;
      this.vx *= Math.exp(-5 * dt);
      const groundY = getTerrainHeight(this.x, this.z);
      this.y = Math.max(groundY, this.y + this.vy * dt);
      if (this.y > groundY) this.vy -= PHYSICS.GRAVITY * dt;
      else this.vy = 0;

      this.rider.root.position.set(this.x, this.y, this.z);
      this.rider.updatePose({
        dt,
        time: this.elapsedTime,
        speed: this.speed,
        carveAmount: 0,
        crouch: 0,
        inAir: false,
        grabbing: false,
        quickGrabType: 'none',
        grinding: false,
        grindBalance: 0,
        wipeout: true,
        wipeoutTime: this.wipeoutTimer,
      });

      if (this.gameMode === 'LESSON') {
        this.updateStudentFollower(dt, true);
      }

      this.cameraRig.update(
        dt,
        {
          x: this.x,
          y: this.y,
          z: this.z,
          speed: this.speed,
          carveAmount: 0,
          heightAboveGround: 0,
          boostActive: false,
          wipeout: true,
        },
        this.elapsedTime
      );
      this.audio.updateContinuous({
        speed: 0,
        carveAbs: 0,
        onGround: false,
        inAir: false,
        grinding: false,
        isPowder: false,
        boostActive: false,
      });

      if (!this.wipeoutNotified && this.wipeoutTimer >= 0.85) {
        this.wipeoutNotified = true;
        this.listeners.onWipeoutReady(this.buildSnapshot());
      }
      return;
    }

    // Boost activation
    if (input.boostRequested && !this.boostActive && this.boostCharge >= 0.999) {
      this.boostActive = true;
      this.boostTimer = PHYSICS.BOOST_DURATION;
      this.boostCharge = 0;
      this.audio.playBoost();
      this.cameraRig.triggerShake(0.16);
      this.emitCallout('FLOW BOOST!', 'PEŁEN OGIEŃ!', 'cyan');
    }

    if (this.boostActive) {
      this.boostTimer -= dt;
      if (this.boostTimer <= 0) {
        this.boostActive = false;
        this.boostTimer = 0;
      }
    }

    // Zone progression across all 6 randomized segments!
    this.distanceM = getDistanceAtZ(this.z);
    const newZone = getZoneAtDistance(this.distanceM);
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      this.listeners.onZoneBanner(newZone);
      this.addBoost(0.18);
      if (this.gameMode === 'LESSON') {
        this.addStudentXp(16);
      }
    }

    const zoneMeta = ZONE_META[this.currentZone];
    const modeSpeedFactor = this.gameMode === 'LESSON' ? 0.95 : 1.0;
    const distanceScaling = Math.min(8.0, this.distanceM * 0.0022);
    const maxSpeed =
      (PHYSICS.BASE_MAX_SPEED + distanceScaling) *
        zoneMeta.speedMult *
        this.instructor.speedBonus *
        modeSpeedFactor +
      (this.boostActive ? PHYSICS.BOOST_SPEED_BONUS : 0);

    const carveAbs = Math.abs(input.steer);
    const carveDrag = this.riderState === 'GROUND' ? carveAbs * carveAbs * PHYSICS.CARVE_SPEED_SCRUB * 18 : 0;
    const slopeAccel = this.boostActive ? 19 : 7.8;

    this.speed += (slopeAccel - carveDrag) * dt;
    const minSpeed = PHYSICS.BASE_MIN_SPEED * zoneMeta.speedMult * modeSpeedFactor + (this.boostActive ? 10 : 0);
    this.speed = THREE.MathUtils.clamp(this.speed, minSpeed, maxSpeed);

    this.prevZ = this.z;
    this.z -= this.speed * dt;
    this.score += Math.round(this.speed * dt * (this.boostActive ? 1.8 : 1.0));

    this.world.updateAroundPlayer(this.z);

    if (this.riderState === 'GROUND') {
      this.stepGround(dt, input, zoneMeta.gripMult);
    } else if (this.riderState === 'AIR') {
      this.stepAir(dt, input);
    } else if (this.riderState === 'GRIND') {
      this.stepGrind(dt, input);
    }

    this.checkSlalomAndObstacles();

    if (this.riderState === 'GROUND' && this.comboPoints > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.bankCombo();
      }
    }

    this.updateRiderVisuals(dt, input);

    if (this.gameMode === 'LESSON') {
      this.updateStudentFollower(dt, false);
    }

    const groundAtPlayer = getTerrainHeight(this.x, this.z);
    this.cameraRig.update(
      dt,
      {
        x: this.x,
        y: this.y,
        z: this.z,
        speed: this.speed,
        carveAmount: this.carveVisual,
        heightAboveGround: Math.max(0, this.y - groundAtPlayer),
        boostActive: this.boostActive,
        wipeout: false,
      },
      this.elapsedTime
    );

    this.audio.updateContinuous({
      speed: this.speed,
      carveAbs: Math.abs(this.carveVisual),
      onGround: this.riderState === 'GROUND',
      inAir: this.riderState === 'AIR',
      grinding: this.riderState === 'GRIND',
      isPowder: this.currentZone === 'DZIKI_LAS',
      boostActive: this.boostActive,
    });
  }

  private stepChessEasterEgg(dt: number, input: ReturnType<InputManager['poll']>): void {
    this.x = this.chessSpotX;
    this.y = this.chessSpotY;
    this.z = this.chessSpotZ;
    this.speed = 0;
    this.distanceM = 0;
    this.score = 0;
    this.comboPoints = 0;
    this.boostCharge = 0;
    this.boostActive = false;

    this.chessSpot.update(dt, this.elapsedTime);

    if (this.gameMode === 'LESSON') {
      const kx = this.chessSpotX - 0.92;
      const kz = this.chessSpotZ + 0.88;
      this.studentKid.root.position.set(kx, this.chessSpotY, kz);
      this.studentKid.root.rotation.set(0, Math.PI - 0.55, 0);
      this.studentKid.updatePose({
        dt,
        time: this.elapsedTime,
        speed: 0,
        carveAmount: 0,
        inAir: false,
        skillLevel: 1,
        cheerTimer: Math.sin(this.elapsedTime * 0.5) > 0.82 ? 0.4 : 0,
      });
    }

    // Gentle peaceful camera orbit around Damian's snowy chess table
    const orbitAngle = Math.sin(this.elapsedTime * 0.22) * 0.58;
    const radius = 4.35;
    const camX = this.chessSpotX + Math.sin(orbitAngle) * radius;
    const camZ = this.chessSpotZ + Math.cos(orbitAngle) * radius;
    const camY = this.chessSpotY + 2.25 + Math.sin(this.elapsedTime * 0.35) * 0.12;
    const camAlpha = 1 - Math.exp(-3.5 * dt);
    this.cameraRig.camera.position.x = THREE.MathUtils.lerp(this.cameraRig.camera.position.x, camX, camAlpha);
    this.cameraRig.camera.position.y = THREE.MathUtils.lerp(this.cameraRig.camera.position.y, camY, camAlpha);
    this.cameraRig.camera.position.z = THREE.MathUtils.lerp(this.cameraRig.camera.position.z, camZ, camAlpha);
    this.cameraRig.camera.lookAt(this.chessSpotX, this.chessSpotY + 0.95, this.chessSpotZ - 0.15);

    this.chessQuipCooldown = Math.max(0, this.chessQuipCooldown - dt);
    const triedToMove =
      input.actionJustReleased ||
      input.boostRequested ||
      Math.abs(input.steer) > 0.65;
    if (triedToMove && this.chessQuipCooldown <= 0) {
      const quips: Array<[string, string]> = [
        ['♟️ DAMIAN: „Spokojnie, najpierw roszada...”', '0 KM/H • KĄCIK SZACHOWY'],
        ['♟️ DAMIAN: „Szach! Deska poczeka.”', 'NIE ZJEŻDŻA • PARTIA W TOKU'],
        ['☕ DAMIAN: „Zaraz zjadę... po tej partii.”', 'HERBATKA I SZACHY'],
        ['♟️ DAMIAN: „E4 → E5. Zero pośpiechu.”', 'DESKA WBITA W ŚNIEG'],
        ['♟️ DAMIAN: „Tu jest idealny warun do gry.”', 'TYLKO SZACHY, NIC WIĘCEJ'],
      ];
      const [main, sub] = quips[this.chessQuipIdx % quips.length];
      this.chessQuipIdx++;
      this.chessQuipCooldown = 2.1;
      this.audio.playOllie(false);
      this.emitCallout(main, sub, 'emerald');
    }

    this.audio.updateContinuous({
      speed: 0,
      carveAbs: 0,
      onGround: false,
      inAir: false,
      grinding: false,
      isPowder: false,
      boostActive: false,
      fireSirenActive: false,
    });
  }

  private stepFiretruckRun(dt: number, input: ReturnType<InputManager['poll']>): void {
    // Strictly zero-point Easter egg: Artur drives on the fire truck ladder with siren blazing, ramming ALL obstacles!
    this.score = 0;
    this.comboPoints = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.smashSoundCooldown = Math.max(0, this.smashSoundCooldown - dt);
    this.smashCalloutCooldown = Math.max(0, this.smashCalloutCooldown - dt);

    if (input.boostRequested && !this.boostActive && this.boostCharge >= 0.999) {
      this.boostActive = true;
      this.boostTimer = PHYSICS.BOOST_DURATION;
      this.boostCharge = 0;
      this.audio.playBoost();
      this.cameraRig.triggerShake(0.2);
      this.emitCallout('🚨 PEŁNA SYRENA!', 'ZERO HAMULCÓW • 0 PKT', 'rose');
    }
    if (this.boostActive) {
      this.boostTimer -= dt;
      if (this.boostTimer <= 0) {
        this.boostActive = false;
        this.boostTimer = 0;
      }
    }

    this.distanceM = getDistanceAtZ(this.z);
    const newZone = getZoneAtDistance(this.distanceM);
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      this.listeners.onZoneBanner(newZone);
      this.addBoost(0.2);
    }

    const zoneMeta = ZONE_META[this.currentZone];
    const maxSpeed =
      (PHYSICS.BASE_MAX_SPEED + 4.5 + Math.min(7, this.distanceM * 0.002)) * zoneMeta.speedMult +
      (this.boostActive ? PHYSICS.BOOST_SPEED_BONUS : 0);
    const accel = this.boostActive ? 22 : 11.5;
    this.speed = THREE.MathUtils.clamp(this.speed + accel * dt, 22, maxSpeed);

    this.prevZ = this.z;
    this.z -= this.speed * dt;
    this.world.updateAroundPlayer(this.z);

    // Responsive heavy arcade firetruck steering
    this.vx += input.steer * (PHYSICS.LATERAL_ACCEL * 0.92) * dt;
    this.vx *= Math.exp(-3.9 * dt);
    this.vx = THREE.MathUtils.clamp(this.vx, -PHYSICS.MAX_LATERAL_SPEED, PHYSICS.MAX_LATERAL_SPEED);
    const maxPlayX = WORLD.PLAYABLE_HALF_WIDTH - 1.4;
    this.x = THREE.MathUtils.clamp(this.x + this.vx * dt, -maxPlayX, maxPlayX);

    const terrainY = getTerrainHeight(this.x, this.z);
    const kickerSample = this.world.sampleKickerAt(this.x, this.z);
    const surfaceY = kickerSample ? Math.max(terrainY, kickerSample.y) : terrainY;
    const slopeDropVel = this.speed * WORLD.SLOPE_TAN;

    if (this.riderState === 'GROUND') {
      if (input.actionJustReleased) {
        const onKicker = Boolean(kickerSample && kickerSample.progress > 0.35);
        const relVy = onKicker ? 12.2 : 7.6;
        this.riderState = 'AIR';
        this.vy = -slopeDropVel + relVy;
        this.audio.playOllie(onKicker);
        this.particles.emitBurst(this.x, surfaceY, this.z, 14, false);
        if (onKicker) kickerSample!.kicker.launched = true;
      } else if (kickerSample && kickerSample.progress >= 0.86 && !kickerSample.kicker.launched) {
        kickerSample.kicker.launched = true;
        this.riderState = 'AIR';
        this.vy = -slopeDropVel + 12.4;
        this.audio.playOllie(true);
        this.particles.emitBurst(this.x, surfaceY, this.z, 16, false);
        this.emitCallout('🚒 LATAJĄCY WÓZ!', 'BEZPUNKTOWY • 0 PKT', 'amber');
      } else {
        this.y = surfaceY;
        this.vy = -slopeDropVel;
      }
    } else {
      this.vy -= PHYSICS.GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= surfaceY) {
        this.y = surfaceY;
        this.vy = -slopeDropVel;
        this.riderState = 'GROUND';
        this.cameraRig.triggerShake(0.16);
        this.particles.emitBurst(this.x, this.y, this.z, 20, false);
      }
    }

    // Plow straight through EVERY obstacle on the piste (zero blocking, zero wipeout, zero points!)
    this.checkFiretruckRamming();

    // Update firetruck 3D visuals
    this.carveVisual = THREE.MathUtils.lerp(this.carveVisual, input.steer, 1 - Math.exp(-9 * dt));
    this.firetruck.root.position.set(this.x, this.y, this.z);
    if (this.riderState === 'GROUND') {
      getTerrainNormal(this.x, this.z, this.surfaceNormal);
      this.alignQuat.setFromUnitVectors(this.upAxis, this.surfaceNormal);
      this.firetruck.root.quaternion.slerp(this.alignQuat, 1 - Math.exp(-10 * dt));
    }
    this.firetruck.bodyGroup.rotation.y = -this.carveVisual * 0.28;
    this.firetruck.update({
      dt,
      time: this.elapsedTime,
      speed: this.speed,
      steer: this.carveVisual,
      inAir: this.riderState === 'AIR',
    });

    // Heavy tire snow spray
    this.sprayCooldown -= dt;
    if (this.riderState === 'GROUND' && this.sprayCooldown <= 0) {
      this.sprayCooldown = 0.03;
      this.particles.emitCarveSpray(this.x - 0.9, this.y, this.z + 1.35, input.steer, 0.95, true, this.boostActive);
      this.particles.emitCarveSpray(this.x + 0.9, this.y, this.z + 1.35, input.steer, 0.95, true, this.boostActive);
    }

    this.cameraRig.update(
      dt,
      {
        x: this.x,
        y: this.y,
        z: this.z,
        speed: this.speed,
        carveAmount: this.carveVisual,
        heightAboveGround: Math.max(0, this.y - terrainY),
        boostActive: this.boostActive,
        wipeout: false,
        firetruck: true,
      },
      this.elapsedTime
    );

    this.audio.updateContinuous({
      speed: this.speed,
      carveAbs: Math.abs(this.carveVisual),
      onGround: this.riderState === 'GROUND',
      inAir: this.riderState === 'AIR',
      grinding: false,
      isPowder: true,
      boostActive: this.boostActive,
      fireSirenActive: true,
    });
  }

  private checkFiretruckRamming(): void {
    let anySmashed = false;
    const hitHalfW = 1.48;

    const onSmash = (wx: number, wy: number, wz: number, headline: string, sparks: boolean) => {
      anySmashed = true;
      this.particles.emitBurst(wx, wy + 0.6, wz, 18, true);
      if (sparks) this.particles.emitRailSparks(wx, wy + 0.7, wz, this.speed);
      this.cameraRig.triggerShake(0.2);
      this.addBoost(0.11);
      if (this.smashSoundCooldown <= 0) {
        this.smashSoundCooldown = 0.13;
        this.audio.playTruckSmash();
      }
      if (this.smashCalloutCooldown <= 0) {
        this.smashCalloutCooldown = 0.55;
        this.emitCallout(headline, 'BEZPUNKTOWY • 0 PKT', 'rose');
      }
    };

    for (const chunk of this.world.chunks) {
      if (this.z > chunk.zStart + 5 || this.z < chunk.zEnd - 5) continue;

      for (const obs of chunk.obstacles) {
        if (obs.smashed) continue;
        const dz = Math.abs(this.z - obs.z);
        if (dz > 3.6) continue;
        if (Math.abs(this.x - obs.x) < obs.radius + hitHalfW) {
          obs.smashed = true;
          const label =
            obs.kind === 'tree'
              ? '🌲 ŚWIERK ZMIECIONY!'
              : obs.kind === 'iceSpire'
                ? '🧊 KRYSZTAŁ ROZBITY!'
                : '🪨 SKAŁA ROZTRZASKANA!';
          onSmash(obs.x, obs.y, obs.z, label, obs.kind !== 'tree');
        }
      }

      for (const cannon of chunk.cannons) {
        if (cannon.smashed) continue;
        if (Math.abs(this.z - cannon.z) < 3.4 && Math.abs(this.x - cannon.x) < 1.15 + hitHalfW) {
          cannon.smashed = true;
          onSmash(cannon.x, cannon.y, cannon.z, '❄️ ARMATKA ROZJECHANA!', true);
        }
      }

      for (const lamp of chunk.lamps) {
        if (lamp.smashed) continue;
        if (Math.abs(this.z - lamp.z) < 3.2 && Math.abs(this.x - lamp.x) < 0.85 + hitHalfW) {
          lamp.smashed = true;
          onSmash(lamp.x, lamp.y, lamp.z, '💡 LATARNIA SKASOWANA!', true);
        }
      }

      for (const tower of chunk.liftTowers) {
        if (tower.smashed) continue;
        if (Math.abs(this.z - tower.z) < 3.6 && Math.abs(this.x - tower.x) < 1.1 + hitHalfW) {
          tower.smashed = true;
          onSmash(tower.x, tower.y, tower.z, '🎿 SŁUP WYCIĄGU ZMIECIONY!', true);
        }
      }

      for (const pole of chunk.slalomPoles) {
        if (pole.smashed) continue;
        if (Math.abs(this.z - pole.z) < 2.8 && Math.abs(this.x - pole.x) < 0.65 + hitHalfW) {
          pole.smashed = true;
          pole.resolved = true;
          onSmash(pole.x, pole.y, pole.z, '🚩 TYCZKA ROZJECHANA!', false);
        }
      }

      for (const rail of chunk.rails) {
        if (rail.smashed) continue;
        if (this.z <= rail.zStart + 1.5 && this.z >= rail.zEnd - 1.5 && Math.abs(this.x - rail.x) < rail.halfWidth + hitHalfW) {
          rail.smashed = true;
          onSmash(rail.x, rail.yStart, (rail.zStart + rail.zEnd) * 0.5, '🚧 PRZESZKODA SKASOWANA!', true);
        }
      }

      for (const star of chunk.stars) {
        if (star.collected) continue;
        const d3 = Math.hypot(this.x - star.x, this.y + 2.4 - star.y, this.z - star.z);
        if (d3 <= 3.4) {
          star.collected = true;
          this.particles.emitRailSparks(star.x, star.y, star.z, this.speed);
          this.addBoost(0.2);
          if (this.smashCalloutCooldown <= 0) {
            this.smashCalloutCooldown = 0.55;
            this.emitCallout('🚒 GWIAZDA ROZTRZASKANA!', 'BEZPUNKTOWY • 0 PKT', 'amber');
          }
        }
      }
    }

    if (anySmashed) {
      this.world.refreshInstances();
    }
  }

  private addStudentXp(baseAmount: number): void {
    if (this.gameMode !== 'LESSON') return;
    const zoneMult = ZONE_META[this.currentZone].teachMult;
    const amount = baseAmount * zoneMult * this.instructor.teachBonus;
    this.studentXp += amount;

    const currentTier = STUDENT_TIERS[Math.min(STUDENT_TIERS.length - 1, this.studentLevel - 1)];
    if (this.studentXp >= currentTier.xpNeeded) {
      this.studentXp -= currentTier.xpNeeded;
      if (this.studentLevel < STUDENT_TIERS.length) {
        this.studentLevel++;
      }
      const reachedTier = STUDENT_TIERS[Math.min(STUDENT_TIERS.length - 1, this.studentLevel - 1)];
      const reward = reachedTier.rewardScore;
      this.comboPoints += reward;
      this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
      this.comboTimer = PHYSICS.COMBO_WINDOW;
      this.addBoost(0.28);
      this.kidCheerTimer = 1.85;
      this.audio.playComboChord(this.comboMultiplier + 2);

      this.emitCallout(
        `🏅 ${reachedTier.title.toUpperCase()}!`,
        `UCZEŃ AWANSOWAŁ • +${reward}`,
        'gold'
      );
    }
  }

  private updateStudentFollower(dt: number, stopped: boolean): void {
    if (this.kidCheerTimer > 0) {
      this.kidCheerTimer = Math.max(0, this.kidCheerTimer - dt);
    }

    // Target position trails ~2.55m behind the instructor on the tether with slight lateral offset
    const lateralOffset = Math.sin(this.elapsedTime * 1.4) * 0.35 - this.carveVisual * 0.65;
    const targetX = this.x + lateralOffset;
    const targetZ = this.z + (this.riderState === 'AIR' ? 2.15 : 2.55);

    const followStiffness = this.studentLevel >= 3 ? 6.8 : 4.8; // Higher skill kid tracks tighter!
    const alpha = 1 - Math.exp(-followStiffness * dt);
    const prevKidX = this.kidX;
    this.kidX = THREE.MathUtils.lerp(this.kidX, targetX, stopped ? alpha * 0.35 : alpha);
    this.kidZ = THREE.MathUtils.lerp(this.kidZ, targetZ, 1 - Math.exp(-12 * dt));

    const kidGroundY = getTerrainHeight(this.kidX, this.kidZ);
    // Kid hops joyfully when instructor is airborne!
    const instructorAirHeight = Math.max(0, this.y - getTerrainHeight(this.x, this.z));
    if (instructorAirHeight > 0.65 && this.kidY <= kidGroundY + 0.08 && !stopped) {
      this.kidVy = Math.min(10.5, 5.2 + instructorAirHeight * 1.45);
    }

    this.kidVy -= PHYSICS.GRAVITY * dt;
    this.kidY += this.kidVy * dt;
    if (this.kidY <= kidGroundY) {
      this.kidY = kidGroundY;
      this.kidVy = 0;
    }

    const kidVx = (this.kidX - prevKidX) / Math.max(0.001, dt);
    this.kidCarve = THREE.MathUtils.lerp(this.kidCarve, THREE.MathUtils.clamp(kidVx / 10, -1, 1), 1 - Math.exp(-10 * dt));

    this.studentKid.root.position.set(this.kidX, this.kidY, this.kidZ);
    getTerrainNormal(this.kidX, this.kidZ, this.kidNormal);
    this.kidQuat.setFromUnitVectors(this.upAxis, this.kidNormal);
    this.studentKid.root.quaternion.slerp(this.kidQuat, 1 - Math.exp(-10 * dt));

    this.studentKid.updatePose({
      dt,
      time: this.elapsedTime,
      speed: this.speed,
      carveAmount: this.kidCarve,
      inAir: this.kidY > kidGroundY + 0.25,
      skillLevel: this.studentLevel,
      cheerTimer: this.kidCheerTimer,
    });

    // Update curved red ski-school training harness leash!
    this.tetherRope.update(
      this.x,
      this.y + 0.88,
      this.z + 0.14,
      this.kidX,
      this.kidY + 0.56,
      this.kidZ - 0.16
    );
  }

  private stepGround(dt: number, input: ReturnType<InputManager['poll']>, gripMult: number): void {
    // Glacier ice has slicker lateral slide (`gripMult = 0.62`), Training Meadow has high crisp grip!
    const targetAccel = input.steer * PHYSICS.LATERAL_ACCEL * (0.78 + gripMult * 0.25);
    this.vx += targetAccel * dt;
    this.vx *= Math.exp(-PHYSICS.LATERAL_DAMPING * gripMult * dt);
    this.vx = THREE.MathUtils.clamp(this.vx, -PHYSICS.MAX_LATERAL_SPEED, PHYSICS.MAX_LATERAL_SPEED);
    this.x += this.vx * dt;

    const maxPlayX = WORLD.PLAYABLE_HALF_WIDTH - 1.2;
    if (Math.abs(this.x) > maxPlayX) {
      this.x = Math.sign(this.x) * maxPlayX;
      this.vx *= -0.35;
    }

    // Carving charges Flow boost & teaches the kid steady turns!
    if (Math.abs(input.steer) > 0.4 && this.speed > 18) {
      this.addBoost(Math.abs(input.steer) * dt * 0.042);
      if (this.gameMode === 'LESSON') {
        this.addStudentXp(Math.abs(input.steer) * dt * 11);
      }
    }

    const terrainY = getTerrainHeight(this.x, this.z);
    const kickerSample = this.world.sampleKickerAt(this.x, this.z);
    const surfaceY = kickerSample ? Math.max(terrainY, kickerSample.y) : terrainY;

    const groundDropRate = (this.prevGroundY - surfaceY) / Math.max(0.001, dt);
    const slopeNaturalDrop = this.speed * WORLD.SLOPE_TAN;

    if (input.actionHeld) {
      this.crouchCharge = Math.min(1, this.crouchCharge + dt * 2.2);
    }

    if (input.actionJustReleased || (this.coyoteTimer > 0 && input.actionJustReleased)) {
      const onKickerLip = Boolean(kickerSample && kickerSample.progress > 0.36);
      const isPerfectPop = Boolean(kickerSample && kickerSample.progress >= 0.54 && kickerSample.progress <= 0.97);
      const kickerHeightFactor = kickerSample ? kickerSample.kicker.height / 2.2 : 0;

      // Compute slope-relative vertical speed so a quick tap is a crisp, controlled ~1.0m box/rail hop!
      const baseRelVy = THREE.MathUtils.lerp(
        PHYSICS.OLLIE_MIN_REL_VY,
        PHYSICS.OLLIE_MAX_REL_VY,
        this.crouchCharge
      );
      let relVy = baseRelVy + (onKickerLip ? PHYSICS.KICKER_BONUS_REL_VY * kickerHeightFactor : 0);
      if (isPerfectPop) relVy *= PHYSICS.PERFECT_POP_MULT;
      if (this.boostActive) relVy *= PHYSICS.BOOST_JUMP_MULT;

      // Convert slope-relative impulse into world Y velocity
      const launchVy = -slopeNaturalDrop + relVy;

      if (kickerSample) kickerSample.kicker.launched = true;

      this.enterAir(launchVy, onKickerLip, false);
      this.audio.playOllie(onKickerLip);
      this.particles.emitBurst(this.x, surfaceY, this.z, isPerfectPop ? 20 : 10, false);
      if (isPerfectPop) {
        this.addBoost(0.12);
        this.airTrickPoints += 180;
        this.airTrickCount++;
        this.emitCallout('PERFECT POP!', '+180 • SUPER WYBICIE', 'gold');
      } else if (onKickerLip) {
        this.emitCallout('KICKER POP!', 'DUŻE WYBICIE', 'violet');
      }
      this.crouchCharge = 0;
      return;
    }

    if (kickerSample && kickerSample.progress >= 0.88 && !kickerSample.kicker.launched) {
      kickerSample.kicker.launched = true;
      const heightFactor = kickerSample.kicker.height / 2.1;
      let relVy = (8.4 + PHYSICS.KICKER_BONUS_REL_VY * heightFactor) * (0.94 + this.crouchCharge * 0.25);
      if (this.boostActive) relVy *= PHYSICS.BOOST_JUMP_MULT;
      const launchVy = -slopeNaturalDrop + relVy;
      this.enterAir(launchVy, true, false);
      this.audio.playOllie(true);
      this.particles.emitBurst(this.x, surfaceY, this.z, 14, false);
      this.emitCallout('BIG AIR!', undefined, 'violet');
      this.crouchCharge = 0;
      return;
    }

    // Ride-on box entry: in Snowpark, riding cleanly into the front lip of a wide box lets you smoothly slide onto it!
    const rideOnBox = this.findRideOnBox();
    if (rideOnBox) {
      this.enterGrind(rideOnBox);
      return;
    }

    if (!kickerSample && groundDropRate - slopeNaturalDrop > 7.2 && this.speed > 19) {
      this.enterAir(-slopeNaturalDrop + 6.2, false, false);
      this.addComboEvent(180, 'CLIFF DROP!', 'emerald');
      this.addStudentXp(22);
      this.prevGroundY = surfaceY;
      return;
    }

    this.y = surfaceY;
    this.vy = -slopeNaturalDrop;
    this.prevGroundY = surfaceY;
    this.coyoteTimer = 0.08;

    this.spinAngle = THREE.MathUtils.lerp(this.spinAngle, 0, 1 - Math.exp(-10 * dt));
    this.flipAngle = THREE.MathUtils.lerp(this.flipAngle, 0, 1 - Math.exp(-12 * dt));
    this.corkRollAngle = THREE.MathUtils.lerp(this.corkRollAngle, 0, 1 - Math.exp(-12 * dt));

    this.sprayCooldown -= dt;
    const isPowder = this.currentZone === 'DZIKI_LAS';
    const isIce = this.currentZone === 'LODOWIEC';
    const sprayIntensity = Math.min(1.4, Math.abs(input.steer) * 1.15 + (isPowder ? 0.55 : 0.12));
    if (this.sprayCooldown <= 0 && (sprayIntensity > 0.24 || this.boostActive)) {
      this.sprayCooldown = isPowder ? 0.025 : 0.035;
      this.particles.emitCarveSpray(
        this.x,
        this.y,
        this.z,
        input.steer,
        sprayIntensity,
        isPowder,
        this.boostActive || isIce
      );
    }
  }

  private enterAir(launchVy: number, fromKicker: boolean, fromRail: boolean): void {
    this.riderState = 'AIR';
    this.vy = launchVy;
    this.airTime = 0;
    this.spinAccum = 0;
    this.spinAwardedSteps = 0;
    this.flipAccum = 0;
    this.flipAwardedCount = 0;
    this.corkRollAngle = 0;
    this.didCorkInAir = false;
    this.grabbing = false;
    this.grabDuration = 0;
    this.grabAwarded = false;
    this.airActionHoldTime = 0;
    this.quickGrabTimer = 0;
    this.quickGrabType = 'none';
    this.quickGrabAwarded = false;
    this.launchedFromRail = fromRail;
    this.airTrickPoints = 0;
    this.airTrickCount = 0;
    this.justLaunchedFromKicker = fromKicker;
    this.activeRail = null;
  }

  private stepAir(dt: number, input: ReturnType<InputManager['poll']>): void {
    this.airTime += dt;
    this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.quickGrabTimer > 0) {
      this.quickGrabTimer = Math.max(0, this.quickGrabTimer - dt);
      if (this.quickGrabTimer === 0) this.quickGrabType = 'none';
    }

    this.vx += input.steer * 6.5 * dt;
    this.vx *= Math.exp(-0.9 * dt);
    this.x = THREE.MathUtils.clamp(
      this.x + this.vx * dt,
      -(WORLD.PLAYABLE_HALF_WIDTH - 1.2),
      WORLD.PLAYABLE_HALF_WIDTH - 1.2
    );

    this.vy -= PHYSICS.GRAVITY * dt;
    this.y += this.vy * dt;

    // 1. Spins (Left/Right stick in air)
    if (Math.abs(input.steer) > 0.12) {
      const dSpin = -input.steer * PHYSICS.SPIN_RATE * dt;
      this.activeSpinRate = dSpin / dt;
      this.spinAngle += dSpin;
      this.spinAccum += Math.abs(dSpin);

      const stepDeg = 180;
      const completedSteps = Math.floor((THREE.MathUtils.radToDeg(this.spinAccum) + 28) / stepDeg);
      if (completedSteps > this.spinAwardedSteps) {
        this.spinAwardedSteps = completedSteps;
        const deg = completedSteps * stepDeg;
        const pts = deg === 180 ? 150 : deg === 360 ? 350 : 280 + completedSteps * 135;
        this.airTrickPoints += pts;
        this.airTrickCount++;
        const suffix = this.instructor.discipline === 'SKI' ? 'SKI SPIN!' : 'SPIN!';
        this.emitCallout(`${deg}° ${suffix}`, `+${pts}`, 'cyan');
      }
    } else {
      this.activeSpinRate *= Math.exp(-8 * dt);
      const nearestHalfTurn = Math.round(this.spinAngle / Math.PI) * Math.PI;
      this.spinAngle = THREE.MathUtils.lerp(this.spinAngle, nearestHalfTurn, 1 - Math.exp(-6.5 * dt));
    }

    // 2. Quick Tap Grab (<0.22s safe stylish grab on small hits!) vs Hold Backflip / Off-Axis Cork Rodeo!
    if (input.actionJustReleased && this.airActionHoldTime > 0 && this.airActionHoldTime < 0.24 && !this.quickGrabAwarded && this.flipAwardedCount === 0) {
      this.quickGrabAwarded = true;
      this.quickGrabTimer = 0.48;
      this.quickGrabType = this.instructor.discipline === 'SKI' ? 'spread' : 'method';
      const label = this.instructor.discipline === 'SKI' ? 'SPREAD EAGLE!' : 'METHOD GRAB!';
      this.airTrickPoints += 240;
      this.airTrickCount++;
      this.emitCallout(label, '+240 • STYLOWY GRAB', 'cyan');
    }

    if (input.actionHeld && this.airTime > 0.08) {
      this.airActionHoldTime += dt;
      this.grabbing = true;
      this.grabDuration += dt;
      const dFlip = PHYSICS.FLIP_RATE * dt;
      this.flipAngle += dFlip;
      this.flipAccum += dFlip;

      // Combining Steer + Hold Action performs a stylish diagonal off-axis CORK / RODEO flip!
      if (Math.abs(input.steer) > 0.32) {
        this.didCorkInAir = true;
        this.corkRollAngle += -Math.sign(input.steer) * PHYSICS.CORK_ROLL_RATE * dt;
      } else {
        this.corkRollAngle = THREE.MathUtils.lerp(this.corkRollAngle, 0, 1 - Math.exp(-6 * dt));
      }

      if (!this.grabAwarded && this.grabDuration >= 0.25) {
        this.grabAwarded = true;
        this.airTrickPoints += 220;
        this.airTrickCount++;
        const grabName = this.instructor.discipline === 'SKI' ? 'SAFETY GRAB!' : 'INDY GRAB!';
        this.emitCallout(grabName, '+220', 'violet');
      }

      const flipsDone = Math.floor((this.flipAccum + 0.85) / (Math.PI * 2));
      if (flipsDone > this.flipAwardedCount) {
        this.flipAwardedCount = flipsDone;
        let label = flipsDone === 1 ? 'BACKFLIP!' : `${flipsDone}× BACKFLIP!`;
        let pts = flipsDone === 1 ? 550 : 760;
        if (this.didCorkInAir) {
          label =
            this.instructor.discipline === 'SKI'
              ? flipsDone === 1
                ? 'CORK 540!'
                : 'DOUBLE CORK!'
              : flipsDone === 1
                ? 'RODEO FLIP!'
                : 'MISTY 720!';
          pts = flipsDone === 1 ? 720 : 980;
        }
        this.airTrickPoints += pts;
        this.airTrickCount++;
        this.emitCallout(label, `+${pts}`, 'violet');
      }
    } else {
      this.grabbing = false;
      this.airActionHoldTime = 0;
      const nearestFlat = Math.round(this.flipAngle / (Math.PI * 2)) * Math.PI * 2;
      const diff = nearestFlat - this.flipAngle;
      const maxStep = PHYSICS.AUTO_LEVEL_RATE * dt;
      this.flipAngle = Math.abs(diff) <= maxStep ? nearestFlat : this.flipAngle + Math.sign(diff) * maxStep;
      this.corkRollAngle = THREE.MathUtils.lerp(this.corkRollAngle, 0, 1 - Math.exp(-10 * dt));
    }

    // 3. Magnetic Rail / Box Snap (uses slope-relative vertical speed so hopping onto boxes & rails feels effortless!)
    const relVy = this.vy + this.speed * WORLD.SLOPE_TAN;
    if (relVy < 7.8 && this.airTime > 0.04) {
      const snapped = this.findMagneticRail();
      if (snapped) {
        this.enterGrind(snapped);
        return;
      }
    }

    // 4. Landing check
    const terrainY = getTerrainHeight(this.x, this.z);
    const kickerSample = this.world.sampleKickerAt(this.x, this.z);
    const groundY = kickerSample && !kickerSample.kicker.launched ? Math.max(terrainY, kickerSample.y) : terrainY;

    if (this.y <= groundY) {
      this.y = groundY;
      this.prevGroundY = groundY;
      this.handleLanding();
    }
  }

  private findRideOnBox(): RailObstacle | null {
    for (const chunk of this.world.chunks) {
      if (this.z > chunk.zStart + 2 || this.z < chunk.zEnd - 2) continue;
      for (const rail of chunk.rails) {
        if (!rail.isBox || rail.id === this.lastGrindRailId) continue;
        // Smooth ride-on entry window at the front 2.4m of wide snowpark boxes
        if (this.z <= rail.zStart + 0.5 && this.z >= rail.zStart - 2.4) {
          if (Math.abs(this.x - rail.x) <= rail.halfWidth + 0.55) {
            return rail;
          }
        }
      }
    }
    return null;
  }

  private findMagneticRail(): RailObstacle | null {
    for (const chunk of this.world.chunks) {
      if (this.z > chunk.zStart + 2 || this.z < chunk.zEnd - 2) continue;
      for (const rail of chunk.rails) {
        if (rail.id === this.lastGrindRailId) continue;
        if (this.z <= rail.zStart + 1.0 && this.z >= rail.zEnd + 1.0) {
          const dx = Math.abs(this.x - rail.x);
          if (dx <= PHYSICS.RAIL_MAGNET_X + rail.halfWidth) {
            const t = THREE.MathUtils.clamp((rail.zStart - this.z) / Math.max(0.1, rail.zStart - rail.zEnd), 0, 1);
            const railY = THREE.MathUtils.lerp(rail.yStart, rail.yEnd, t);
            const dy = this.y - railY;
            if (dy >= -0.85 && dy <= PHYSICS.RAIL_MAGNET_Y) return rail;
          }
        }
      }
    }
    return null;
  }

  private enterGrind(rail: RailObstacle): void {
    const flipErr = Math.abs(wrapToPi(this.flipAngle));
    if (flipErr > 1.35) {
      this.triggerWipeout('Nieudane lądowanie na poręczy!');
      return;
    }
    if (this.airTrickPoints > 0) this.commitAirTricksToCombo(true);

    this.riderState = 'GRIND';
    this.activeRail = rail;
    this.lastGrindRailId = rail.id;
    this.x = rail.x;
    this.vx = 0;
    this.vy = 0;
    this.flipAngle = 0;
    this.grabbing = false;
    this.grindBalance = (Math.random() - 0.5) * 0.16;
    this.grindDriftDir = Math.random() > 0.5 ? 1 : -1;
    this.grindDistance = 0;
    this.grindPointAcc = 0;

    const yawMod = Math.abs(wrapToPi(this.spinAngle));
    this.grindIsBoardslide = yawMod > 0.58 && yawMod < 2.55;
    this.spinAngle = this.grindIsBoardslide ? Math.PI * 0.5 : 0;

    const slideName = this.instructor.discipline === 'SKI' ? 'SKI SLIDE!' : 'BOARDSLIDE!';
    const label = rail.isBox
      ? this.grindIsBoardslide
        ? `BOX ${slideName}`
        : 'BOX 50-50!'
      : this.grindIsBoardslide
        ? slideName
        : '50-50 GRIND!';
    this.addComboEvent(160, label, 'amber');
    this.addStudentXp(24);
    this.cameraRig.triggerShake(0.08);
  }

  private stepGrind(dt: number, input: ReturnType<InputManager['poll']>): void {
    const rail = this.activeRail;
    if (!rail) {
      this.riderState = 'AIR';
      return;
    }

    const t = THREE.MathUtils.clamp((rail.zStart - this.z) / Math.max(0.1, rail.zStart - rail.zEnd), 0, 1);
    const railY = THREE.MathUtils.lerp(rail.yStart, rail.yEnd, t) + (rail.isBox ? 0.19 : 0.11);
    this.x = THREE.MathUtils.lerp(this.x, rail.x, 1 - Math.exp(-20 * dt));
    this.y = railY;
    this.vy = 0;

    const difficultyScale = rail.isBox ? 0.55 : 0.95;
    const driftStrength = (0.48 + Math.min(0.65, this.grindDistance * 0.025)) * difficultyScale;
    if (Math.abs(this.grindBalance) < 0.08 && Math.random() < dt * 1.4) {
      this.grindDriftDir = Math.random() > 0.5 ? 1 : -1;
    } else if (Math.abs(this.grindBalance) > 0.12) {
      this.grindDriftDir = Math.sign(this.grindBalance);
    }

    this.grindBalance += (this.grindDriftDir * driftStrength + input.steer * 1.85) * dt;

    const dDist = this.speed * dt;
    this.grindDistance += dDist;
    this.grindPointAcc += dDist * (this.grindIsBoardslide ? 38 : 28);
    if (this.grindPointAcc >= 25) {
      const award = Math.floor(this.grindPointAcc);
      this.grindPointAcc -= award;
      this.comboPoints += award;
      this.comboTimer = PHYSICS.COMBO_WINDOW;
      this.addBoost(0.015);
      this.addStudentXp(4);
    }

    this.sparkCooldown -= dt;
    if (this.sparkCooldown <= 0) {
      this.sparkCooldown = 0.03;
      this.particles.emitRailSparks(this.x, this.y - 0.05, this.z, this.speed);
    }

    const slopeDropVel = this.speed * WORLD.SLOPE_TAN;

    if (input.actionJustReleased) {
      this.audio.playOllie(false);
      const popRelVy = 8.4 * (this.boostActive ? 1.15 : 1);
      this.enterAir(-slopeDropVel + popRelVy, false, true);
      return;
    }

    if (Math.abs(this.grindBalance) >= 1.0) {
      this.vx = Math.sign(this.grindBalance) * 6.5;
      this.emitCallout('ZESKOK Z PORĘCZY', undefined, 'amber');
      this.enterAir(-slopeDropVel + 4.8, false, false);
      return;
    }

    if (this.z <= rail.zEnd) {
      const finishBonus = Math.round(this.grindDistance * 12);
      if (finishBonus > 60) {
        this.addComboEvent(finishBonus, `CLEAN GRIND ${Math.round(this.grindDistance)}m!`, 'amber');
        this.addStudentXp(20);
      }
      this.enterAir(-slopeDropVel + 6.4, false, true);
    }
  }

  private handleLanding(): void {
    const flipErr = Math.abs(wrapToPi(this.flipAngle));
    if (flipErr > 1.22) {
      this.triggerWipeout('Lądowanie na plecach!');
      return;
    }

    const halfTurnErr = Math.abs(wrapToPi(this.spinAngle * 2)) * 0.5;
    if (this.airTime > 0.35 && halfTurnErr > 0.96 && Math.abs(this.activeSpinRate) > 3.8) {
      this.triggerWipeout('Złapana krawędź przy lądowaniu!');
      return;
    }

    const isStomped = this.airTrickPoints > 0 && flipErr < 0.28 && halfTurnErr < 0.28;
    const isSketchy = flipErr >= 0.78;

    this.riderState = 'GROUND';
    this.grabbing = false;
    this.quickGrabType = 'none';
    this.spinAngle = 0;
    this.flipAngle = 0;
    this.corkRollAngle = 0;
    this.lastGrindRailId = -1;

    if (this.airTime > 0.35) {
      this.particles.emitBurst(this.x, this.y, this.z, isStomped ? 22 : 16, false);
      this.cameraRig.triggerShake(Math.min(0.2, this.airTime * (isSketchy ? 0.14 : 0.08)));
    }

    if (this.airTrickPoints > 0) {
      if (this.launchedFromRail) {
        this.airTrickPoints += 260;
        this.airTrickCount++;
      }
      if (isStomped) {
        this.airTrickPoints = Math.round(this.airTrickPoints * 1.5);
      } else if (isSketchy) {
        this.airTrickPoints = Math.round(this.airTrickPoints * 0.55);
      }
      this.commitAirTricksToCombo(false, isStomped ? 'stomped' : isSketchy ? 'sketchy' : 'clean');
    } else if (this.justLaunchedFromKicker && this.airTime > 0.65) {
      this.addComboEvent(120, 'CLEAN AIR', 'cyan');
      this.addStudentXp(20);
    }
    this.launchedFromRail = false;
  }

  private commitAirTricksToCombo(ontoRail: boolean, grade: 'stomped' | 'clean' | 'sketchy' = 'clean'): void {
    const multBoost = Math.max(1, this.airTrickCount);
    this.comboPoints += this.airTrickPoints;
    this.comboMultiplier = Math.min(12, this.comboMultiplier + multBoost);
    this.comboTimer = PHYSICS.COMBO_WINDOW;
    this.addBoost(Math.min(0.36, (grade === 'stomped' ? 0.16 : 0.1) + this.airTrickCount * 0.08));
    this.addStudentXp((grade === 'stomped' ? 34 : 22) + this.airTrickCount * 16);
    this.audio.playComboChord(this.comboMultiplier);

    if (!ontoRail) {
      const headline =
        grade === 'stomped'
          ? 'STOMPED! ×1.5'
          : grade === 'sketchy'
            ? 'SKETCHY SAVE!'
            : this.launchedFromRail
              ? 'RAIL TRANSFER!'
              : 'CLEAN LANDING!';
      const sub =
        this.gameMode === 'LESSON'
          ? `+${this.airTrickPoints} • ×${this.comboMultiplier} • BRAWO!`
          : `+${this.airTrickPoints} • ×${this.comboMultiplier}`;
      this.emitCallout(headline, sub, grade === 'stomped' ? 'gold' : grade === 'sketchy' ? 'amber' : 'emerald');
    }
    this.airTrickPoints = 0;
    this.airTrickCount = 0;
  }

  private addComboEvent(points: number, label: string, color: TrickCallout['color']): void {
    this.comboPoints += points;
    this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
    this.comboTimer = PHYSICS.COMBO_WINDOW;
    this.addBoost(0.12);
    this.audio.playComboChord(this.comboMultiplier);
    this.emitCallout(label, `+${points} • ×${this.comboMultiplier}`, color);
  }

  private bankCombo(): void {
    if (this.comboPoints <= 0) return;
    const total = Math.round(this.comboPoints * this.comboMultiplier);
    this.score += total;
    if (total > this.bestCombo) this.bestCombo = total;
    this.comboPoints = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
  }

  private addBoost(amount: number): void {
    if (this.boostActive) return;
    this.boostCharge = Math.min(1, this.boostCharge + amount);
  }

  private checkSlalomAndObstacles(): void {
    for (const chunk of this.world.chunks) {
      if (this.z > chunk.zStart + 4 || this.z < chunk.zEnd - 4) continue;

      // 0. Floating Golden Aerial Stars (bonus targets suspended above kickers & drops!)
      for (const star of chunk.stars) {
        if (star.collected) continue;
        const d3 = Math.hypot(this.x - star.x, this.y + 0.9 - star.y, this.z - star.z);
        if (d3 <= PHYSICS.STAR_COLLECT_RADIUS) {
          star.collected = true;
          this.audio.playComboChord(this.comboMultiplier + 2);
          this.particles.emitRailSparks(star.x, star.y, star.z, this.speed);
          this.addBoost(0.25);
          this.addStudentXp(38);
          this.comboPoints += 400;
          this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
          this.comboTimer = PHYSICS.COMBO_WINDOW;
          this.emitCallout('★ ZŁOTA GWIAZDA!', `+400 • ×${this.comboMultiplier}`, 'gold');
        }
      }

      // 1. Single Alpine Slalom Poles & Ski School Training Cones
      for (const pole of chunk.slalomPoles) {
        if (!pole.resolved && this.prevZ >= pole.z && this.z <= pole.z) {
          pole.resolved = true;
          const signedOffset = (this.x - pole.x) * pole.passSide;

          if (Math.abs(this.x - pole.x) < 0.55) {
            this.slalomStreak = 0;
            this.cameraRig.triggerShake(0.1);
            this.particles.emitBurst(pole.x, pole.y + 0.4, pole.z, 8, false);
            this.emitCallout(
              pole.isTrainingCone ? 'ZAHACZONY PACHOŁEK' : 'ZAHACZONA TYCZKA',
              'OMIJAJ PO STRONIE LINII',
              'rose'
            );
          } else if (signedOffset > 0 && signedOffset <= 7.8) {
            this.slalomStreak++;
            const isTight = signedOffset <= 3.1;
            const streakBonus = Math.min(220, (this.slalomStreak - 1) * 40);
            const pts = (isTight ? 320 : 200) + streakBonus;

            this.audio.playGatePass();
            this.addBoost(isTight ? 0.2 : 0.14);
            this.addStudentXp(pole.isTrainingCone ? 32 : isTight ? 34 : 24);
            this.comboPoints += pts;
            this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
            this.comboTimer = PHYSICS.COMBO_WINDOW;

            const title =
              this.slalomStreak >= 3
                ? `SLALOM ×${this.slalomStreak}!`
                : pole.isTrainingCone
                  ? 'SUPER SKRĘT!'
                  : isTight
                    ? 'SLALOM PRO!'
                    : 'SLALOM!';
            this.emitCallout(title, `+${pts} • ×${this.comboMultiplier}`, pole.isOrange ? 'amber' : 'cyan');
          } else {
            this.slalomStreak = 0;
          }
        }
      }

      // 2. Solid Trees, Rocks & Glacial Ice Spires + Near-Miss
      for (const obs of chunk.obstacles) {
        const dz = Math.abs(this.z - obs.z);
        if (dz > 3.6) continue;
        const dx = Math.abs(this.x - obs.x);
        const dist2D = Math.hypot(dx, dz);

        const obstacleTop = obs.kind === 'rock' ? obs.y + 1.05 * obs.scale : obs.y + 5.6 * obs.scale;
        const hitRadius = obs.radius * 0.78 + 0.28;

        if (dist2D < hitRadius && this.y < obstacleTop) {
          const msg =
            obs.kind === 'tree'
              ? 'Zderzenie ze świerkiem!'
              : obs.kind === 'iceSpire'
                ? 'Uderzenie w lodowy kryształ!'
                : 'Uderzenie w skałę!';
          this.triggerWipeout(msg);
          return;
        }

        if (
          !obs.nearMissed &&
          this.z < obs.z - 0.15 &&
          dist2D < PHYSICS.NEAR_MISS_RADIUS + obs.radius * 0.5 &&
          this.speed >= PHYSICS.NEAR_MISS_MIN_SPEED &&
          this.y < obstacleTop + 1.5
        ) {
          obs.nearMissed = true;
          this.audio.playNearMiss();
          this.addBoost(0.14);
          this.addStudentXp(20);
          this.comboPoints += 250;
          this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
          this.comboTimer = PHYSICS.COMBO_WINDOW;
          this.emitCallout('NEAR MISS!', `+250 • ×${this.comboMultiplier}`, 'rose');
        }
      }

      // 3. Solid Snow Cannons (Armatki śnieżne — collision + Near-Miss!)
      for (const cannon of chunk.cannons) {
        const dz = Math.abs(this.z - cannon.z);
        if (dz > 3.6) continue;
        const dist2D = Math.hypot(this.x - cannon.x, dz);
        const topY = cannon.y + 2.35;
        if (dist2D < 1.1 && this.y < topY) {
          this.triggerWipeout('Zderzenie z armatką śnieżną!');
          return;
        }
        if (
          !cannon.nearMissed &&
          this.z < cannon.z - 0.15 &&
          dist2D < PHYSICS.NEAR_MISS_RADIUS + 0.45 &&
          this.speed >= PHYSICS.NEAR_MISS_MIN_SPEED &&
          this.y < topY + 1.5
        ) {
          cannon.nearMissed = true;
          this.audio.playNearMiss();
          this.addBoost(0.14);
          this.addStudentXp(20);
          this.comboPoints += 250;
          this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
          this.comboTimer = PHYSICS.COMBO_WINDOW;
          this.emitCallout('NEAR MISS!', `+250 • ×${this.comboMultiplier}`, 'rose');
        }
      }

      // 4. Solid Floodlight Lamp Posts (Latarnie stokowe — collision + Near-Miss!)
      for (const lamp of chunk.lamps) {
        const dz = Math.abs(this.z - lamp.z);
        if (dz > 3.4) continue;
        const dist2D = Math.hypot(this.x - lamp.x, dz);
        const topY = lamp.y + 8.8;
        if (dist2D < 0.78 && this.y < topY) {
          this.triggerWipeout('Zderzenie z latarnią!');
          return;
        }
        if (
          !lamp.nearMissed &&
          this.z < lamp.z - 0.15 &&
          dist2D < PHYSICS.NEAR_MISS_RADIUS &&
          this.speed >= PHYSICS.NEAR_MISS_MIN_SPEED &&
          this.y < topY
        ) {
          lamp.nearMissed = true;
          this.audio.playNearMiss();
          this.addBoost(0.14);
          this.addStudentXp(20);
          this.comboPoints += 250;
          this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
          this.comboTimer = PHYSICS.COMBO_WINDOW;
          this.emitCallout('NEAR MISS!', `+250 • ×${this.comboMultiplier}`, 'rose');
        }
      }

      // 5. Solid Chairlift Towers (Słupy wyciągu krzesełkowego — collision + Near-Miss!)
      for (const tower of chunk.liftTowers) {
        const dz = Math.abs(this.z - tower.z);
        if (dz > 3.8) continue;
        const dist2D = Math.hypot(this.x - tower.x, dz);
        const topY = tower.y + 12.2;
        if (dist2D < 0.96 && this.y < topY) {
          this.triggerWipeout('Zderzenie ze słupem wyciągu!');
          return;
        }
        if (
          !tower.nearMissed &&
          this.z < tower.z - 0.15 &&
          dist2D < PHYSICS.NEAR_MISS_RADIUS + 0.4 &&
          this.speed >= PHYSICS.NEAR_MISS_MIN_SPEED &&
          this.y < topY
        ) {
          tower.nearMissed = true;
          this.audio.playNearMiss();
          this.addBoost(0.14);
          this.addStudentXp(20);
          this.comboPoints += 250;
          this.comboMultiplier = Math.min(12, this.comboMultiplier + 1);
          this.comboTimer = PHYSICS.COMBO_WINDOW;
          this.emitCallout('NEAR MISS!', `+250 • ×${this.comboMultiplier}`, 'rose');
        }
      }
    }
  }

  private triggerWipeout(reason: string): void {
    if (this.phase === 'WIPEOUT') return;
    this.bankCombo();
    this.airTrickPoints = 0;

    this.phase = 'WIPEOUT';
    this.riderState = 'WIPEOUT';
    this.wipeoutReason = reason;
    this.wipeoutTimer = 0;
    this.wipeoutNotified = false;
    this.boostActive = false;
    this.input.setEnabled(false);

    this.audio.playWipeout();
    this.audio.setRunActive(false);
    this.cameraRig.triggerShake(0.45);
    this.particles.emitBurst(this.x, this.y + 0.3, this.z, 34, true);
    this.emitCallout('GLEBA!', reason, 'rose');
    this.emitSnapshot(true);
  }

  private updateRiderVisuals(dt: number, input: ReturnType<InputManager['poll']>): void {
    this.rider.root.position.set(this.x, this.y, this.z);

    if (this.riderState === 'GROUND') {
      getTerrainNormal(this.x, this.z, this.surfaceNormal);
      this.alignQuat.setFromUnitVectors(this.upAxis, this.surfaceNormal);
      this.rider.root.quaternion.slerp(this.alignQuat, 1 - Math.exp(-12 * dt));
    } else if (this.riderState === 'GRIND' && this.activeRail) {
      const slopeAngle = Math.atan2(
        this.activeRail.yStart - this.activeRail.yEnd,
        Math.max(0.1, this.activeRail.zStart - this.activeRail.zEnd)
      );
      this.alignQuat.setFromEuler(new THREE.Euler(-slopeAngle, 0, 0));
      this.rider.root.quaternion.slerp(this.alignQuat, 1 - Math.exp(-16 * dt));
    } else {
      this.alignQuat.identity();
      this.rider.root.quaternion.slerp(this.alignQuat, 1 - Math.exp(-4.5 * dt));
    }

    const targetCarve =
      this.riderState === 'GROUND' ? input.steer : this.riderState === 'GRIND' ? this.grindBalance * 0.5 : 0;
    this.carveVisual = THREE.MathUtils.lerp(this.carveVisual, targetCarve, 1 - Math.exp(-11 * dt));

    const carveYaw = this.riderState === 'GROUND' ? -this.carveVisual * 0.42 : 0;
    const carveEdgeRoll = this.riderState === 'GROUND' ? -this.carveVisual * 0.34 : 0;
    const grindRoll = this.riderState === 'GRIND' ? this.grindBalance * 0.28 : 0;

    this.rider.spinGroup.rotation.set(0, this.spinAngle + carveYaw, carveEdgeRoll + grindRoll);
    this.rider.flipGroup.rotation.set(this.flipAngle, 0, this.corkRollAngle);

    this.rider.updatePose({
      dt,
      time: this.elapsedTime,
      speed: this.speed,
      carveAmount: this.carveVisual,
      crouch: this.crouchCharge,
      inAir: this.riderState === 'AIR',
      grabbing: this.grabbing,
      quickGrabType: this.quickGrabType,
      grinding: this.riderState === 'GRIND',
      grindBalance: this.grindBalance,
      wipeout: false,
      wipeoutTime: 0,
    });
  }

  private updateLightingAndAtmosphere(dt: number): void {
    this.sunLight.position.set(this.x + 28, this.y + 44, this.z + 18);
    this.sunLight.target.position.set(this.x, this.y, this.z - 16);
    this.sunLight.target.updateMatrixWorld();

    const meta = ZONE_META[this.currentZone];
    this.targetSkyColor.setHex(meta.skyColor);
    this.targetFogColor.setHex(meta.fogColor);
    this.targetSunColor.setHex(meta.sunColor);
    this.targetHemiSky.setHex(meta.hemiSky);
    this.targetHemiGround.setHex(meta.hemiGround);

    const blend = 1 - Math.exp(-2.2 * dt);
    this.currentSkyColor.lerp(this.targetSkyColor, blend);
    this.currentFogColor.lerp(this.targetFogColor, blend);
    this.fog.color.copy(this.currentFogColor);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, meta.fogDensity, blend);

    this.sunLight.color.lerp(this.targetSunColor, blend);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, meta.sunIntensity, blend);
    this.hemiLight.color.lerp(this.targetHemiSky, blend);
    this.hemiLight.groundColor.lerp(this.targetHemiGround, blend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, meta.hemiIntensity, blend);
  }

  private emitCallout(text: string, subtext: string | undefined, color: TrickCallout['color']): void {
    this.listeners.onCallout({
      id: this.calloutSeq++,
      text,
      subtext,
      color,
    });
  }

  private buildSnapshot(): GameSnapshot {
    const tier = STUDENT_TIERS[Math.min(STUDENT_TIERS.length - 1, this.studentLevel - 1)];
    return {
      phase: this.phase,
      mode: this.gameMode,
      instructorId: this.instructor.id,
      discipline: this.instructor.discipline,
      score: Math.round(this.score),
      comboPoints: Math.round(this.comboPoints + this.airTrickPoints),
      comboMultiplier: this.comboMultiplier,
      comboTimerRatio: this.comboPoints > 0 ? Math.max(0, Math.min(1, this.comboTimer / PHYSICS.COMBO_WINDOW)) : 0,
      bestCombo: Math.round(this.bestCombo),
      speedKmh: Math.round(this.speed * 3.6),
      distanceM: Math.round(this.distanceM),
      zone: this.currentZone,
      boostCharge: this.boostCharge,
      boostActive: this.boostActive,
      boostRemainingRatio: this.boostActive ? Math.max(0, this.boostTimer / PHYSICS.BOOST_DURATION) : 0,
      riderState: this.riderState,
      crouchCharge: this.crouchCharge,
      grindBalance: this.grindBalance,
      wipeoutReason: this.wipeoutReason,
      studentLevel: this.studentLevel,
      studentTitle: tier.title,
      studentBadgeHex: tier.badgeHex,
      studentProgress: Math.max(0, Math.min(1, this.studentXp / tier.xpNeeded)),
    };
  }

  private emitSnapshot(_force: boolean): void {
    this.listeners.onSnapshot(this.buildSnapshot());
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.world.dispose();
    this.rider.dispose();
    this.studentKid.dispose();
    this.tetherRope.dispose();
    this.chessSpot.dispose();
    this.firetruck.dispose();
    this.particles.dispose();
    this.renderer.dispose();
  }
}
