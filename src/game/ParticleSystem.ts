import * as THREE from 'three';
import type { QualityLevel } from '../types';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
  gravity: number;
  rotX: number;
  rotY: number;
  rotSpeed: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 420;

export class ParticleSystem {
  public readonly mesh: THREE.InstancedMesh;
  private readonly pool: ParticleSlot[] = [];
  private cursor = 0;
  private activeBudget = MAX_PARTICLES;

  private readonly dummy = new THREE.Object3D();
  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  private readonly snowColor = new THREE.Color(0xf4f9ff);
  private readonly powderColor = new THREE.Color(0xdceeff);
  private readonly sparkHot = new THREE.Color(0xffd166);
  private readonly sparkOrange = new THREE.Color(0xff7b00);
  private readonly boostCyan = new THREE.Color(0x38bdf8);

  constructor() {
    const geo = new THREE.DodecahedronGeometry(0.16, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.5,
        baseScale: 1,
        gravity: 12,
        rotX: 0,
        rotY: 0,
        rotSpeed: 4,
        color: new THREE.Color(0xffffff),
      });
      this.mesh.setMatrixAt(i, this.zeroMatrix);
      this.mesh.setColorAt(i, this.snowColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public setQuality(quality: QualityLevel): void {
    this.activeBudget = quality === 'HIGH' ? MAX_PARTICLES : 160;
  }

  public reset(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool[i].active = false;
      this.mesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxAge: number,
    scale: number,
    gravity: number,
    color: THREE.Color
  ): void {
    const idx = this.cursor % this.activeBudget;
    this.cursor = (this.cursor + 1) % this.activeBudget;
    const p = this.pool[idx];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.maxAge = maxAge;
    p.baseScale = scale;
    p.gravity = gravity;
    p.rotX = Math.random() * Math.PI;
    p.rotY = Math.random() * Math.PI;
    p.rotSpeed = (Math.random() - 0.5) * 10;
    p.color.copy(color);
    this.mesh.setColorAt(idx, p.color);
  }

  public emitCarveSpray(
    x: number,
    y: number,
    z: number,
    carveDir: number,
    intensity: number,
    isPowder: boolean,
    isBoost: boolean
  ): void {
    const count = isPowder ? Math.ceil(intensity * 4.5) : Math.ceil(intensity * 2.8);
    const clampedCount = this.activeBudget < 200 ? Math.max(1, Math.floor(count * 0.5)) : count;

    for (let i = 0; i < clampedCount; i++) {
      const side = carveDir !== 0 ? -Math.sign(carveDir) : Math.random() > 0.5 ? 1 : -1;
      const spread = (Math.random() - 0.5) * 0.8;
      const vx = side * (1.8 + Math.random() * 4.2 * intensity) + spread;
      const vy = (1.4 + Math.random() * 3.1) * (isPowder ? 1.35 : 0.95);
      const vz = 2.0 + Math.random() * 3.5;

      const color = isBoost && Math.random() < 0.35 ? this.boostCyan : isPowder ? this.powderColor : this.snowColor;
      const scale = (isPowder ? 1.05 : 0.72) * (0.65 + Math.random() * 0.85);
      this.spawn(
        x + (Math.random() - 0.5) * 0.45,
        y + 0.08 + Math.random() * 0.12,
        z + (Math.random() - 0.5) * 0.5,
        vx,
        vy,
        vz,
        isPowder ? 0.58 + Math.random() * 0.32 : 0.36 + Math.random() * 0.24,
        scale,
        isPowder ? 8.5 : 13.5,
        color
      );
    }
  }

  public emitRailSparks(x: number, y: number, z: number, speed: number): void {
    const count = this.activeBudget < 200 ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const color = Math.random() < 0.55 ? this.sparkHot : this.sparkOrange;
      this.spawn(
        x + (Math.random() - 0.5) * 0.25,
        y + 0.06,
        z + (Math.random() - 0.5) * 0.35,
        (Math.random() - 0.5) * 5.2,
        1.6 + Math.random() * 3.4,
        2.5 + Math.random() * Math.min(8, speed * 0.25),
        0.22 + Math.random() * 0.18,
        0.34 + Math.random() * 0.22,
        18,
        color
      );
    }
  }

  public emitBurst(x: number, y: number, z: number, count: number, isWipeout: boolean): void {
    const total = this.activeBudget < 200 ? Math.ceil(count * 0.55) : count;
    for (let i = 0; i < total; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (isWipeout ? 3.5 : 1.8) + Math.random() * (isWipeout ? 7.5 : 3.5);
      this.spawn(
        x + (Math.random() - 0.5) * 0.6,
        y + 0.18 + Math.random() * 0.3,
        z + (Math.random() - 0.5) * 0.6,
        Math.cos(angle) * spd,
        2.2 + Math.random() * (isWipeout ? 5.8 : 2.8),
        Math.sin(angle) * spd,
        0.45 + Math.random() * 0.45,
        (isWipeout ? 1.25 : 0.85) * (0.6 + Math.random() * 0.8),
        12,
        Math.random() < 0.5 ? this.snowColor : this.powderColor
      );
    }
  }

  public update(dt: number): void {
    let anyColor = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active) {
        continue;
      }

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.mesh.setMatrixAt(i, this.zeroMatrix);
        continue;
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rotX += p.rotSpeed * dt;
      p.rotY += p.rotSpeed * dt * 0.8;

      const t = p.age / p.maxAge;
      const scale = p.baseScale * (1 - t * t);

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rotX, p.rotY, 0);
      this.dummy.scale.setScalar(Math.max(0.001, scale));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      anyColor = true;
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (anyColor && this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
