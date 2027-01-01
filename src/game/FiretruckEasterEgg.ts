import * as THREE from 'three';

function createTruckBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 96);
  // Crisp white emergency reflective stripe
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 34, 256, 28);

  ctx.fillStyle = '#b91c1c';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STRAŻ • 998', 128, 48);

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('ARTUR • SIELANA', 128, 17);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Easter Egg 3D Rig: Artur riding on the extended aerial ladder of a speeding
 * red fire truck with flashing blue/red emergency lights!
 * - Gray/silver hair (siwe włosy) clearly visible (no closed helmet)
 * - Dark navy firefighter turnout suit with bright neon-yellow & reflective silver stripes
 * - Extended metallic silver ladder angled upward over the cab
 * - Spinning wheels, front bullbar ram, flashing emergency strobe lightbar + live point light
 */
export class FiretruckRig {
  public readonly root = new THREE.Group();
  public readonly bodyGroup = new THREE.Group();

  private readonly wheels: THREE.Mesh[] = [];
  private readonly blueLights: THREE.MeshStandardMaterial[] = [];
  private readonly redLights: THREE.MeshStandardMaterial[] = [];
  private readonly sirenLight: THREE.PointLight;
  private readonly arturRoot = new THREE.Group();
  private readonly arturTorso = new THREE.Group();
  private readonly arturRightArm = new THREE.Group();
  private readonly arturHairMane = new THREE.Group();
  private readonly textures: THREE.Texture[] = [];

  private wheelSpin = 0;

  constructor() {
    this.root.add(this.bodyGroup);

    this.sirenLight = new THREE.PointLight(0x38bdf8, 3.2, 16, 1.5);
    this.sirenLight.position.set(0, 2.7, -1.2);
    this.bodyGroup.add(this.sirenLight);

    this.buildFiretruckBody();
    this.buildAerialLadder();
    this.buildArturOnLadder();
  }

  private buildFiretruckBody(): void {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.18, flatShading: true });
    const darkRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, flatShading: true });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, flatShading: true });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.78, flatShading: true });
    const shutterMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.52, flatShading: true });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.65, flatShading: true });
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.8, flatShading: true });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.88, flatShading: true });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.3, metalness: 0.72, flatShading: true });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    const badgeTex = createTruckBadgeTexture();
    this.textures.push(badgeTex);
    const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.35 });

    // Lower chassis frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.36, 4.35), chassisMat);
    frame.position.set(0, 0.55, 0);
    frame.castShadow = true;
    this.bodyGroup.add(frame);

    // Front Cab (-Z is forward!)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.38, 1.55), redMat);
    cab.position.set(0, 1.38, -1.32);
    cab.castShadow = true;
    cab.receiveShadow = true;
    this.bodyGroup.add(cab);

    // White stripe wrap around front cab
    const cabStripe = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 1.58), whiteMat);
    cabStripe.position.set(0, 1.02, -1.32);
    this.bodyGroup.add(cabStripe);

    // Panoramic Windshield + Side cab windows
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 0.08), glassMat);
    windshield.position.set(0, 1.62, -2.09);
    this.bodyGroup.add(windshield);

    for (const side of [-1, 1] as const) {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.92), glassMat);
      sideWin.position.set(side * 0.91, 1.62, -1.45);
      this.bodyGroup.add(sideWin);
    }

    // Rear Equipment Body (with side decals & metallic roll-up shutter doors)
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.28, 2.55), [
      badgeMat,
      badgeMat,
      darkRedMat,
      chassisMat,
      redMat,
      redMat,
    ]);
    rearBody.position.set(0, 1.32, 0.8);
    rearBody.castShadow = true;
    rearBody.receiveShadow = true;
    this.bodyGroup.add(rearBody);

    // Metallic equipment roller shutters on both sides of the rear body
    for (const side of [-1, 1] as const) {
      for (const zOff of [0.18, 1.35]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.82), shutterMat);
        shutter.position.set(side * 0.935, 1.24, zOff);
        this.bodyGroup.add(shutter);
      }
    }

    // Rear yellow/red reflective chevron bumper + taillights (great visibility from chase cam!)
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.16), chromeMat);
    rearBumper.position.set(0, 0.62, 2.12);
    this.bodyGroup.add(rearBumper);

    const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.2, 0.06), whiteMat);
    rearStripe.position.set(0, 1.0, 2.09);
    this.bodyGroup.add(rearStripe);

    for (const side of [-1, 1] as const) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), taillightMat);
      tail.position.set(side * 0.68, 0.82, 2.1);
      this.bodyGroup.add(tail);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), headlightMat);
      head.position.set(side * 0.64, 0.95, -2.11);
      this.bodyGroup.add(head);
    }

    // Heavy Chrome Front Grille & Angled Ramming Bullbar (built to smash trees!)
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.08), chromeMat);
    grille.position.set(0, 0.96, -2.11);
    this.bodyGroup.add(grille);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34, 0.26), chromeMat);
    frontBumper.position.set(0, 0.64, -2.22);
    frontBumper.castShadow = true;
    this.bodyGroup.add(frontBumper);

    const ramBarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.88, 6), chromeMat);
    ramBarTop.rotation.z = Math.PI / 2;
    ramBarTop.position.set(0, 1.18, -2.28);
    this.bodyGroup.add(ramBarTop);
    for (const sx of [-0.62, 0.62]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.64, 0.12), chromeMat);
      strut.position.set(sx, 0.9, -2.26);
      strut.rotation.x = 0.15;
      this.bodyGroup.add(strut);
    }

    // Flashing Emergency Siren Lightbar on Cab Roof + Rear Beacons!
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.32), chassisMat);
    barBase.position.set(0, 2.12, -1.42);
    this.bodyGroup.add(barBase);

    const blueMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    const redStrobeMat = new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    this.blueLights.push(blueMat);
    this.redLights.push(redStrobeMat);

    const leftBlue = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.28), blueMat);
    leftBlue.position.set(-0.4, 2.26, -1.42);
    this.bodyGroup.add(leftBlue);

    const rightRed = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.28), redStrobeMat);
    rightRed.position.set(0.4, 2.26, -1.42);
    this.bodyGroup.add(rightRed);

    const centerBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), whiteMat);
    centerBeacon.position.set(0, 2.25, -1.42);
    this.bodyGroup.add(centerBeacon);

    // Rear roof beacons so emergency flashing pops dramatically from behind!
    const rearBlue = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 8), blueMat);
    rearBlue.position.set(-0.74, 2.08, 1.92);
    this.bodyGroup.add(rearBlue);

    const rearRed = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 8), redStrobeMat);
    rearRed.position.set(0.74, 2.08, 1.92);
    this.bodyGroup.add(rearRed);

    // 4 Chunky Off-Road Wheels with Silver Rims
    const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.36, 8);
    rimGeo.rotateZ(Math.PI / 2);

    const wheelPositions: Array<[number, number, number]> = [
      [-0.95, 0.46, -1.35],
      [0.95, 0.46, -1.35],
      [-0.95, 0.46, 1.25],
      [0.95, 0.46, 1.25],
    ];
    for (const [wx, wy, wz] of wheelPositions) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, wy, wz);
      wheel.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheel.add(rim);
      this.bodyGroup.add(wheel);
      this.wheels.push(wheel);
    }
  }

  private buildAerialLadder(): void {
    const ladderMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.26,
      metalness: 0.72,
      flatShading: true,
    });
    const turntableMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.55,
      flatShading: true,
    });

    // Turntable pedestal on the rear deck
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.26, 10), turntableMat);
    base.position.set(0, 2.08, 1.22);
    base.castShadow = true;
    this.bodyGroup.add(base);

    // Extended Aerial Ladder angled up & forward over the cab!
    const ladderGroup = new THREE.Group();
    ladderGroup.position.set(0, 2.18, 1.22);
    // Rotate around X so -Z extends forward & upward (positive X rotation tilts -Z UP!)
    ladderGroup.rotation.x = 0.52;
    this.bodyGroup.add(ladderGroup);

    const ladderLength = 4.6;
    const railWidth = 0.64;

    for (const side of [-1, 1] as const) {
      // Main lower rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, ladderLength), ladderMat);
      rail.position.set(side * (railWidth * 0.5), 0.08, -ladderLength * 0.5);
      rail.castShadow = true;
      ladderGroup.add(rail);

      // Upper truss handrail
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, ladderLength), ladderMat);
      topRail.position.set(side * (railWidth * 0.5), 0.36, -ladderLength * 0.5);
      ladderGroup.add(topRail);

      // Vertical truss posts along the ladder sides
      for (let i = 0; i <= 7; i++) {
        const zPos = -0.25 - i * 0.58;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.05), ladderMat);
        post.position.set(side * (railWidth * 0.5), 0.22, zPos);
        ladderGroup.add(post);
      }
    }

    // 11 Horizontal metal rungs between the rails
    for (let i = 0; i < 11; i++) {
      const zPos = -0.28 - i * 0.4;
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, railWidth, 6), ladderMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.08, zPos);
      ladderGroup.add(rung);
    }
  }

  private buildArturOnLadder(): void {
    // Perched heroically near the upper section of the extended ladder!
    // At ladder z = -2.45 along tilted ladder (angle 0.52 rad):
    // local Y ≈ 2.18 + sin(0.52)*2.45 ≈ 3.40, local Z ≈ 1.22 - cos(0.52)*2.45 ≈ -0.90
    this.arturRoot.position.set(0, 3.36, -0.82);
    this.bodyGroup.add(this.arturRoot);

    const turnoutMat = new THREE.MeshStandardMaterial({ color: 0x1b2436, roughness: 0.78, flatShading: true });
    const hiVisYellow = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x713f12,
      emissiveIntensity: 0.22,
      roughness: 0.35,
      flatShading: true,
    });
    const reflectiveSilver = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.65,
      flatShading: true,
    });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.6, flatShading: true });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.7, flatShading: true });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xebbca2, roughness: 0.58, flatShading: true });
    const grayHairMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.65, flatShading: true });
    const grayHairShade = new THREE.MeshStandardMaterial({ color: 0xa4b0bf, roughness: 0.72, flatShading: true });
    const mustacheMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6, flatShading: true });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });

    // Powerful muscular legs in firefighter turnout trousers with hi-vis yellow & silver bands
    for (const side of [-1, 1] as const) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.36, 9), turnoutMat);
      thigh.position.set(side * 0.175, 0.47, 0);
      thigh.castShadow = true;
      this.arturRoot.add(thigh);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.125, 0.32, 9), turnoutMat);
      calf.position.set(side * 0.175, 0.2, 0);
      calf.castShadow = true;
      this.arturRoot.add(calf);

      const legStripeY = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.134, 0.095, 9), hiVisYellow);
      legStripeY.position.set(side * 0.175, 0.21, 0);
      this.arturRoot.add(legStripeY);

      const legStripeS = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.138, 0.036, 9), reflectiveSilver);
      legStripeS.position.set(side * 0.175, 0.21, 0);
      this.arturRoot.add(legStripeS);

      // Heavy black firefighter boot braced wide on the ladder rung
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.28), bootMat);
      boot.position.set(side * 0.175, 0.04, -0.04);
      this.arturRoot.add(boot);
    }

    // Heroic V-taper ultra-muscular torso (broad shoulders, sculpted chest, tapered waist!)
    this.arturTorso.position.set(0, 0.64, 0);
    this.arturRoot.add(this.arturTorso);

    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.215, 0.68, 10), turnoutMat);
    coat.scale.set(1.22, 1, 0.84);
    coat.position.set(0, 0.33, 0);
    coat.castShadow = true;
    this.arturTorso.add(coat);

    // Sculpted muscular pectorals & broad upper back / lats
    for (const side of [-1, 1] as const) {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.175, 9, 8), turnoutMat);
      pec.scale.set(1.15, 0.92, 0.78);
      pec.position.set(side * 0.15, 0.48, -0.15);
      pec.castShadow = true;
      this.arturTorso.add(pec);

      const lat = new THREE.Mesh(new THREE.SphereGeometry(0.185, 9, 8), turnoutMat);
      lat.scale.set(1.15, 1.05, 0.75);
      lat.position.set(side * 0.17, 0.48, 0.13);
      lat.castShadow = true;
      this.arturTorso.add(lat);
    }

    // Massive trapezius muscles rising into the protective firefighter collar
    const traps = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.32, 0.16, 10), turnoutMat);
    traps.scale.set(1.18, 1, 0.82);
    traps.position.set(0, 0.68, 0);
    this.arturTorso.add(traps);

    // Bold hi-vis firefighter stripes hugging the muscular waist & broad chest (360° visibility)
    const waistY = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.23, 0.095, 10), hiVisYellow);
    waistY.scale.set(1.21, 1, 0.86);
    waistY.position.set(0, 0.13, 0);
    this.arturTorso.add(waistY);

    const waistS = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.235, 0.036, 10), reflectiveSilver);
    waistS.scale.set(1.215, 1, 0.865);
    waistS.position.set(0, 0.13, 0);
    this.arturTorso.add(waistS);

    const chestY = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.295, 0.095, 10), hiVisYellow);
    chestY.scale.set(1.22, 1, 0.88);
    chestY.position.set(0, 0.39, 0);
    this.arturTorso.add(chestY);

    const chestS = new THREE.Mesh(new THREE.CylinderGeometry(0.332, 0.302, 0.036, 10), reflectiveSilver);
    chestS.scale.set(1.225, 1, 0.885);
    chestS.position.set(0, 0.39, 0);
    this.arturTorso.add(chestS);

    // High protective firefighter collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.185, 0.12, 10), turnoutMat);
    collar.position.set(0, 0.74, 0);
    this.arturTorso.add(collar);

    // Massive Left Arm (boulder deltoid + bulging bicep + strong forearm gripping ladder rail!)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.42, 0.56, 0);
    const lDelt = new THREE.Mesh(new THREE.SphereGeometry(0.155, 9, 8), turnoutMat);
    lDelt.castShadow = true;
    leftArm.add(lDelt);
    const lBicep = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 8), turnoutMat);
    lBicep.scale.set(0.95, 1.35, 0.98);
    lBicep.position.set(-0.07, -0.17, -0.04);
    lBicep.rotation.z = -0.22;
    lBicep.castShadow = true;
    leftArm.add(lBicep);
    const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.084, 0.32, 8), turnoutMat);
    lFore.position.set(-0.13, -0.37, -0.11);
    lFore.rotation.z = -0.16;
    lFore.rotation.x = 0.32;
    lFore.castShadow = true;
    leftArm.add(lFore);
    const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.075, 8), hiVisYellow);
    lCuff.position.set(-0.145, -0.44, -0.14);
    lCuff.rotation.z = -0.16;
    lCuff.rotation.x = 0.32;
    leftArm.add(lCuff);
    const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.078, 7, 6), gloveMat);
    lGlove.position.set(-0.16, -0.53, -0.17);
    leftArm.add(lGlove);
    this.arturTorso.add(leftArm);

    // Massive Right Arm raised in a heroic flexed wave on top of the ladder!
    this.arturRightArm.position.set(0.42, 0.56, 0);
    const rDelt = new THREE.Mesh(new THREE.SphereGeometry(0.155, 9, 8), turnoutMat);
    rDelt.castShadow = true;
    this.arturRightArm.add(rDelt);
    const rBicep = new THREE.Mesh(new THREE.SphereGeometry(0.135, 9, 8), turnoutMat);
    rBicep.scale.set(1.25, 0.96, 0.98);
    rBicep.position.set(0.16, 0.08, -0.04);
    rBicep.rotation.z = 0.38;
    rBicep.castShadow = true;
    this.arturRightArm.add(rBicep);
    const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.086, 0.32, 8), turnoutMat);
    rFore.position.set(0.29, 0.28, -0.09);
    rFore.rotation.z = -0.12;
    rFore.rotation.x = 0.22;
    rFore.castShadow = true;
    this.arturRightArm.add(rFore);
    const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.09, 0.075, 8), hiVisYellow);
    rCuff.position.set(0.3, 0.35, -0.11);
    rCuff.rotation.z = -0.12;
    rCuff.rotation.x = 0.22;
    this.arturRightArm.add(rCuff);
    const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.082, 7, 6), gloveMat);
    rGlove.position.set(0.31, 0.46, -0.13);
    this.arturRightArm.add(rGlove);
    this.arturTorso.add(this.arturRightArm);

    // Head with LONG FLOWING SILVER HAIR & ELEGANT GROOMED BEARD + MUSTACHE!
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.82, -0.02);
    this.arturTorso.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), skinMat);
    head.scale.set(0.96, 1.06, 0.96);
    head.position.set(0, 0.12, 0);
    head.castShadow = true;
    headGroup.add(head);

    // Eyes & strong silver eyebrows (facing forward -Z!)
    for (const side of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), eyeMat);
      eye.position.set(side * 0.048, 0.145, -0.138);
      headGroup.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.018), grayHairShade);
      brow.position.set(side * 0.048, 0.178, -0.138);
      brow.rotation.z = side * -0.08;
      headGroup.add(brow);
    }

    // Elegant, well-groomed silver-gray full beard sculpting the jaw & chin cleanly
    const beardJaw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.152, 0.112, 0.14, 10, 1, false, Math.PI * 0.48, Math.PI * 1.04),
      grayHairShade
    );
    beardJaw.position.set(0, 0.042, -0.015);
    beardJaw.castShadow = true;
    headGroup.add(beardJaw);

    const beardChin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.145, 7), grayHairMat);
    beardChin.rotation.x = Math.PI;
    beardChin.scale.set(1.05, 1, 0.72);
    beardChin.position.set(0, -0.028, -0.085);
    beardChin.castShadow = true;
    headGroup.add(beardChin);

    // Refined sculpted silver-white mustache with neat tapered wings over the beard!
    for (const side of [-1, 1] as const) {
      const stacheWing = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.032, 0.032), mustacheMat);
      stacheWing.position.set(side * 0.036, 0.082, -0.148);
      stacheWing.rotation.z = side * -0.24;
      stacheWing.rotation.y = side * 0.2;
      headGroup.add(stacheWing);
    }
    const stacheCenter = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.03, 0.034), mustacheMat);
    stacheCenter.position.set(0, 0.088, -0.154);
    headGroup.add(stacheCenter);

    // Full silver-gray crown + swept-back top volume
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      grayHairMat
    );
    hairCrown.position.set(0, 0.155, 0.012);
    hairCrown.rotation.x = 0.22;
    hairCrown.castShadow = true;
    headGroup.add(hairCrown);

    const hairTopWave = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.095, 0.28), grayHairMat);
    hairTopWave.position.set(0, 0.26, 0.03);
    hairTopWave.rotation.x = 0.18;
    hairTopWave.castShadow = true;
    headGroup.add(hairTopWave);

    // LONG FLOWING SILVER MANE cascading past his broad shoulders & streaming back in the wind!
    this.arturHairMane.position.set(0, 0.18, 0.04);
    headGroup.add(this.arturHairMane);

    const strandDefs: Array<{ pts: Array<[number, number, number]>; r: number; mat: THREE.Material }> = [
      // Center-back long flowing silver locks
      {
        pts: [
          [0, 0.05, 0.08],
          [0, -0.16, 0.18],
          [0.02, -0.4, 0.25],
          [-0.01, -0.62, 0.3],
        ],
        r: 0.068,
        mat: grayHairMat,
      },
      // Left & right back mane locks
      {
        pts: [
          [-0.09, 0.04, 0.07],
          [-0.14, -0.18, 0.17],
          [-0.16, -0.42, 0.23],
          [-0.18, -0.6, 0.28],
        ],
        r: 0.062,
        mat: grayHairShade,
      },
      {
        pts: [
          [0.09, 0.04, 0.07],
          [0.14, -0.18, 0.17],
          [0.16, -0.42, 0.23],
          [0.18, -0.6, 0.28],
        ],
        r: 0.062,
        mat: grayHairShade,
      },
      // Outer shoulder-framing long flowing silver strands (visible from front Start Screen too!)
      {
        pts: [
          [-0.14, 0.02, 0.0],
          [-0.22, -0.16, 0.05],
          [-0.26, -0.36, 0.11],
          [-0.28, -0.52, 0.15],
        ],
        r: 0.054,
        mat: grayHairMat,
      },
      {
        pts: [
          [0.14, 0.02, 0.0],
          [0.22, -0.16, 0.05],
          [0.26, -0.36, 0.11],
          [0.28, -0.52, 0.15],
        ],
        r: 0.054,
        mat: grayHairMat,
      },
      // Front-side swept silver locks framing his cheeks & beard
      {
        pts: [
          [-0.135, 0.03, -0.04],
          [-0.18, -0.12, -0.05],
          [-0.22, -0.28, -0.02],
        ],
        r: 0.042,
        mat: mustacheMat,
      },
      {
        pts: [
          [0.135, 0.03, -0.04],
          [0.18, -0.12, -0.05],
          [0.22, -0.28, -0.02],
        ],
        r: 0.042,
        mat: mustacheMat,
      },
    ];

    for (const s of strandDefs) {
      const curve = new THREE.CatmullRomCurve3(s.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const geo = new THREE.TubeGeometry(curve, 10, s.r, 6, false);
      const mesh = new THREE.Mesh(geo, s.mat);
      mesh.castShadow = true;
      this.arturHairMane.add(mesh);
    }
  }

  public update(params: {
    dt: number;
    time: number;
    speed: number;
    steer: number;
    inAir: boolean;
  }): void {
    const { dt, time, speed, steer, inAir } = params;

    // Spin wheels proportionally to speed
    this.wheelSpin -= (speed / 0.46) * dt;
    for (const w of this.wheels) {
      w.rotation.x = this.wheelSpin;
    }

    // Heavy fire truck suspension bounce + body roll when steering
    const bounce = inAir ? 0 : Math.sin(time * 16) * Math.min(0.04, speed * 0.0012);
    this.bodyGroup.position.y = bounce;
    this.bodyGroup.rotation.z = THREE.MathUtils.lerp(
      this.bodyGroup.rotation.z,
      -steer * 0.11,
      1 - Math.exp(-8 * dt)
    );

    // Artur leans into turns, waves enthusiastically & his long silver mane flows dynamically in the wind!
    this.arturTorso.rotation.z = THREE.MathUtils.lerp(
      this.arturTorso.rotation.z,
      -steer * 0.24,
      1 - Math.exp(-10 * dt)
    );
    this.arturRightArm.rotation.z = Math.sin(time * 6.5) * 0.22;
    const windLift = Math.min(0.45, speed * 0.012);
    this.arturHairMane.rotation.x = windLift + Math.sin(time * 9.5) * (0.04 + windLift * 0.18);
    this.arturHairMane.rotation.z = Math.sin(time * 5.2) * 0.06 - steer * 0.18;

    // Flashing alternating Blue / Red emergency strobe lightbar!
    const strobePhase = Math.floor(time / 0.22) % 2;
    const blueOn = strobePhase === 0;
    for (const m of this.blueLights) {
      m.emissiveIntensity = blueOn ? 3.2 : 0.2;
    }
    for (const m of this.redLights) {
      m.emissiveIntensity = blueOn ? 0.2 : 3.2;
    }
    this.sirenLight.color.setHex(blueOn ? 0x38bdf8 : 0xef4444);
    this.sirenLight.intensity = 3.8;
  }

  public dispose(): void {
    for (const t of this.textures) t.dispose();
  }
}
