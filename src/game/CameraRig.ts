import * as THREE from 'three';

export interface CameraTargetState {
  x: number;
  y: number;
  z: number;
  speed: number;
  carveAmount: number;
  heightAboveGround: number;
  boostActive: boolean;
  wipeout: boolean;
  firetruck?: boolean;
}

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;

  private readonly currentPos = new THREE.Vector3(0, 5.2, 8.5);
  private readonly currentLookAt = new THREE.Vector3(0, 1.0, -12);
  private currentRoll = 0;
  private currentFov = 62;
  private shakeIntensity = 0;

  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLookAt = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.25, 380);
    this.camera.position.copy(this.currentPos);
  }

  public resize(width: number, height: number): void {
    const aspect = Math.max(0.5, width / Math.max(1, height));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public triggerShake(amount: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, amount);
  }

  public snapTo(state: CameraTargetState): void {
    const truckBack = state.firetruck ? 3.5 : 0;
    const truckUp = state.firetruck ? 2.1 : 0;
    this.currentPos.set(state.x, state.y + 4.3 + truckUp, state.z + 7.8 + truckBack);
    this.currentLookAt.set(state.x, state.y + (state.firetruck ? 1.7 : 0.6), state.z - 12);
    this.currentRoll = 0;
    this.currentFov = 62;
    this.shakeIntensity = 0;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  public update(dt: number, state: CameraTargetState, time: number): void {
    const airPullBack = Math.min(3.6, state.heightAboveGround * 0.42);
    const boostPull = state.boostActive ? 1.15 : 0;
    const speedRatio = THREE.MathUtils.clamp((state.speed - 14) / 36, 0, 1.2);
    const truckBack = state.firetruck ? 3.5 : 0;
    const truckUp = state.firetruck ? 2.1 : 0;

    const camBack = 7.4 + truckBack + airPullBack + boostPull;
    const camHeight = 3.9 + truckUp + airPullBack * 0.42 + (state.wipeout ? 1.4 : 0);
    const lateralLead = state.carveAmount * 1.15;

    this.desiredPos.set(state.x + lateralLead * 0.65, state.y + camHeight, state.z + camBack);
    this.desiredLookAt.set(
      state.x + lateralLead * 1.35,
      state.y + (state.firetruck ? 1.65 : 0.65) - state.heightAboveGround * 0.14,
      state.z - 13.5
    );

    const posDamp = 1 - Math.exp(-8.5 * dt);
    const lookDamp = 1 - Math.exp(-11.5 * dt);

    this.currentPos.lerp(this.desiredPos, posDamp);
    this.currentLookAt.lerp(this.desiredLookAt, lookDamp);

    // Dynamic FOV with speed + boost (gentle vertical-safe adjustment on ultra-wide 20:9 phones!)
    const ultraWideTrim = this.camera.aspect > 1.95 ? -4.5 : 0;
    const targetFov = 60 + ultraWideTrim + speedRatio * 14 + (state.boostActive ? 9.5 : 0) + Math.min(4, airPullBack);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-6.5 * dt));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Subtle carve bank roll
    const targetRoll = state.wipeout ? 0.08 : -state.carveAmount * 0.085;
    this.currentRoll = THREE.MathUtils.lerp(this.currentRoll, targetRoll, 1 - Math.exp(-7.5 * dt));

    // Shake decay
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.002) {
      shakeX = Math.sin(time * 48) * this.shakeIntensity;
      shakeY = Math.cos(time * 57) * this.shakeIntensity * 0.7;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.8);
    }

    this.camera.position.set(this.currentPos.x + shakeX, this.currentPos.y + shakeY, this.currentPos.z);
    this.camera.lookAt(this.currentLookAt);
    this.camera.rotation.z += this.currentRoll;
  }
}
