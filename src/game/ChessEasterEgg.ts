import * as THREE from 'three';

interface ChessPieceAnim {
  mesh: THREE.Group;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
}

function createChessboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const cell = 32;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f3e5c8' : '#5c3a21';
      ctx.fillRect(c * cell, r * cell, cell, cell);
    }
  }
  ctx.strokeStyle = '#3b2413';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignpostTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#e5b963';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DAMIAN ♟️', 128, 34);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('STREFA SZACHÓW • 0 KM/H', 128, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Easter Egg 3D Scene: Damian's dedicated snowy chess clearing off the side of the piste!
 * Damian sits peacefully at a wooden alpine table playing chess while his snowboard leans stuck in the snow.
 */
export class ChessSpotRig {
  public readonly root = new THREE.Group();

  private readonly damianRightArm = new THREE.Group();
  private readonly damianHead = new THREE.Group();
  private readonly oppositeKidSeat = new THREE.Group();
  private readonly pieces: ChessPieceAnim[] = [];
  private readonly textures: THREE.Texture[] = [];

  private activeMoveIdx = 0;
  private movePhase = 0; // 0..1 cycle every ~3.2s

  constructor() {
    this.buildTerraceAndFurniture();
    this.buildChessboardAndPieces();
    this.buildDamianSeated();
    this.buildStuckSnowboardAndSign();
  }

  public setShowKidOpponent(show: boolean): void {
    this.oppositeKidSeat.visible = show;
  }

  private buildTerraceAndFurniture(): void {
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      roughness: 0.86,
      flatShading: true,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x7c5032,
      roughness: 0.85,
      flatShading: true,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x54341e,
      roughness: 0.88,
      flatShading: true,
    });

    // Cozy flat circular snowy clearing platform so table & benches always sit level with zero valley clipping!
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 14.5, 3.2, 16), snowMat);
    terrace.position.set(0, -1.6, 0);
    terrace.receiveShadow = true;
    this.root.add(terrace);

    // Distant panoramic snowy alpine peaks behind Damian's clearing
    const peakMat = new THREE.MeshStandardMaterial({ color: 0xe6f1fc, roughness: 0.9, flatShading: true });
    const peakDefs: Array<[number, number, number, number]> = [
      [-24, -46, 18, 28],
      [4, -52, 22, 34],
      [28, -44, 17, 25],
    ];
    for (const [px, pz, rad, h] of peakDefs) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 5), peakMat);
      peak.position.set(px, h * 0.36 - 4, pz);
      this.root.add(peak);
    }

    // Decorative alpine spruce ring & distant snowy peaks framing Damian's private chess nook
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9, flatShading: true });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x154f37, roughness: 0.82, flatShading: true });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x1e6b4a, roughness: 0.78, flatShading: true });

    const treeCoords: Array<[number, number, number]> = [
      [-5.2, -4.4, 1.05],
      [4.8, -4.2, 1.12],
      [-6.4, 1.4, 0.92],
      [6.2, 1.8, 0.96],
      [-1.4, -6.5, 1.2],
      [2.6, -6.8, 1.08],
      [-7.2, -1.8, 1.0],
    ];
    for (const [tx, tz, sc] of treeCoords) {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(sc);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 1.6, 5), trunkMat);
      tr.position.y = 0.8;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.4, 6), leafMat1);
      c1.position.y = 2.8;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.8, 6), leafMat2);
      c2.position.y = 4.6;
      c2.castShadow = true;
      tree.add(tr, c1, c2);
      this.root.add(tree);
    }

    // Wooden alpine picnic table in the center
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 1.05), woodMat);
    tableTop.position.set(0, 0.82, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    this.root.add(tableTop);

    for (const sx of [-0.55, 0.55]) {
      for (const sz of [-0.38, 0.38]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 0.1), darkWoodMat);
        leg.position.set(sx, 0.41, sz);
        leg.castShadow = true;
        this.root.add(leg);
      }
    }

    // Two benches (Damian sits at -Z facing +Z toward the camera & chessboard; opposite bench at +Z)
    for (const bz of [-0.95, 0.95]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.38), woodMat);
      seat.position.set(0, 0.46, bz);
      seat.castShadow = true;
      seat.receiveShadow = true;
      this.root.add(seat);

      for (const sx of [-0.52, 0.52]) {
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.28), darkWoodMat);
        bLeg.position.set(sx, 0.23, bz);
        this.root.add(bLeg);
      }
    }

    // Steaming red/white alpine mug of hot tea on the corner of the table!
    const mugMat = new THREE.MeshStandardMaterial({ color: 0xe04631, roughness: 0.4, flatShading: true });
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.13, 8), mugMat);
    mug.position.set(0.54, 0.935, -0.26);
    mug.castShadow = true;
    this.root.add(mug);

    // Optional miniature cheering spectator stump/seat anchor for Kid opponent in LESSON mode
    this.oppositeKidSeat.position.set(0, 0.46, 0.95);
    this.root.add(this.oppositeKidSeat);
  }

  private buildChessboardAndPieces(): void {
    const boardTex = createChessboardTexture();
    this.textures.push(boardTex);

    const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x3b2413, roughness: 0.7, flatShading: true });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.045, 0.76),
      [rimMat, rimMat, boardMat, rimMat, rimMat, rimMat]
    );
    board.position.set(0, 0.895, 0);
    board.castShadow = true;
    board.receiveShadow = true;
    this.root.add(board);

    const whitePieceMat = new THREE.MeshStandardMaterial({ color: 0xf8f3e6, roughness: 0.35, flatShading: true });
    const blackPieceMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.35, flatShading: true });

    const makePiece = (isWhite: boolean, tall: boolean): THREE.Group => {
      const g = new THREE.Group();
      const mat = isWhite ? whitePieceMat : blackPieceMat;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, tall ? 0.12 : 0.075, 6), mat);
      base.position.y = tall ? 0.06 : 0.038;
      base.castShadow = true;
      g.add(base);
      const top = new THREE.Mesh(new THREE.SphereGeometry(tall ? 0.024 : 0.019, 6, 5), mat);
      top.position.y = tall ? 0.13 : 0.085;
      g.add(top);
      return g;
    };

    const sq = 0.086;
    const toBoardCoord = (idx: number) => (idx - 3.5) * sq;

    // Place a lively mid-game chess position!
    const layout: Array<{ c: number; r: number; w: boolean; tall: boolean; tc?: number; tr?: number }> = [
      { c: 4, r: 0, w: false, tall: true },
      { c: 3, r: 1, w: false, tall: true, tc: 3, tr: 3 },
      { c: 0, r: 0, w: false, tall: true },
      { c: 2, r: 2, w: false, tall: false },
      { c: 4, r: 3, w: false, tall: false, tc: 4, tr: 4 },
      { c: 5, r: 2, w: false, tall: true },
      { c: 6, r: 1, w: false, tall: false },
      { c: 7, r: 1, w: false, tall: false },
      { c: 4, r: 7, w: true, tall: true },
      { c: 3, r: 6, w: true, tall: true, tc: 5, tr: 4 },
      { c: 7, r: 7, w: true, tall: true },
      { c: 2, r: 4, w: true, tall: true, tc: 1, tr: 3 },
      { c: 4, r: 5, w: true, tall: false },
      { c: 5, r: 5, w: true, tall: false },
      { c: 1, r: 6, w: true, tall: false },
      { c: 6, r: 6, w: true, tall: false },
    ];

    for (const item of layout) {
      const piece = makePiece(item.w, item.tall);
      const x0 = toBoardCoord(item.c);
      const z0 = toBoardCoord(item.r);
      piece.position.set(x0, 0.918, z0);
      this.root.add(piece);

      if (item.tc !== undefined && item.tr !== undefined) {
        this.pieces.push({
          mesh: piece,
          fromX: x0,
          fromZ: z0,
          toX: toBoardCoord(item.tc),
          toZ: toBoardCoord(item.tr),
        });
      }
    }
  }

  private buildDamianSeated(): void {
    const damian = new THREE.Group();
    damian.position.set(0, 0.5, -0.92); // Seated on the back bench facing +Z toward the chessboard & camera!
    this.root.add(damian);

    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1f4d3a, roughness: 0.78, flatShading: true });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.76, flatShading: true });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x161820, roughness: 0.85, flatShading: true });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.65, flatShading: true });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xeac2ac, roughness: 0.6, flatShading: true });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x3b261b, roughness: 0.88, flatShading: true });
    const beanieMat = new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.85, flatShading: true });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x14171f, roughness: 0.72, flatShading: true });

    // Seated hips & bent legs (thighs forward toward table, shins straight down to boots in snow!)
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.3), pantsMat);
    hips.position.set(0, 0.08, 0);
    hips.castShadow = true;
    damian.add(hips);

    for (const side of [-1, 1] as const) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.098, 0.42, 8), pantsMat);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(side * 0.15, 0.08, 0.22);
      thigh.castShadow = true;
      damian.add(thigh);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.108, 0.42, 8), pantsMat);
      shin.position.set(side * 0.15, -0.14, 0.42);
      shin.castShadow = true;
      damian.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.24), bootMat);
      boot.position.set(side * 0.15, -0.4, 0.46);
      damian.add(boot);
    }

    // Torso leaned slightly forward over the chessboard in deep thought
    const torso = new THREE.Group();
    torso.position.set(0, 0.14, 0);
    torso.rotation.x = 0.22;
    damian.add(torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.54, 10), jacketMat);
    chest.scale.set(1.12, 1, 0.78);
    chest.position.set(0, 0.28, 0);
    chest.castShadow = true;
    torso.add(chest);

    // Subtle cream SIELANA chest stripe
    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.068, 12),
      new THREE.MeshStandardMaterial({ color: 0xeef1f5, roughness: 0.6 })
    );
    badge.position.set(0.09, 0.36, 0.165);
    torso.add(badge);

    // Left arm resting thoughtfully on the table / chin
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.24, 0.46, 0.02);
    const lUp = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.32, 8), sleeveMat);
    lUp.position.set(-0.02, -0.14, 0.1);
    lUp.rotation.x = -0.65;
    lUp.castShadow = true;
    leftArm.add(lUp);
    const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.28, 8), sleeveMat);
    lFore.position.set(0.05, -0.16, 0.26);
    lFore.rotation.x = -1.35;
    lFore.rotation.z = -0.35;
    leftArm.add(lFore);
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 7, 6), gloveMat);
    lHand.position.set(0.11, -0.06, 0.34);
    leftArm.add(lHand);
    torso.add(leftArm);

    // Right arm animated to reach out and move chess pieces!
    this.damianRightArm.position.set(0.24, 0.46, 0.02);
    const rUp = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.32, 8), sleeveMat);
    rUp.position.set(0.02, -0.12, 0.12);
    rUp.rotation.x = -0.82;
    rUp.castShadow = true;
    this.damianRightArm.add(rUp);
    const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.3, 8), sleeveMat);
    rFore.position.set(-0.06, -0.14, 0.34);
    rFore.rotation.x = -1.45;
    rFore.rotation.z = 0.28;
    this.damianRightArm.add(rFore);
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 7, 6), gloveMat);
    rHand.position.set(-0.14, -0.12, 0.48);
    this.damianRightArm.add(rHand);
    torso.add(this.damianRightArm);

    // Head looking down at the chessboard, cozy dark knit beanie & beard!
    this.damianHead.position.set(0, 0.62, 0.02);
    this.damianHead.rotation.x = 0.24;
    torso.add(this.damianHead);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), skinMat);
    head.scale.set(0.94, 1.05, 0.96);
    head.position.set(0, 0.11, 0);
    head.castShadow = true;
    this.damianHead.add(head);

    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 10, 8, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
      beardMat
    );
    beard.position.set(0, 0.095, 0.006);
    this.damianHead.add(beard);

    for (const side of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), gloveMat);
      eye.position.set(side * 0.044, 0.125, 0.12);
      this.damianHead.add(eye);
    }

    // Cozy knit snowboard beanie
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      beanieMat
    );
    beanie.position.set(0, 0.148, -0.008);
    beanie.rotation.x = -0.18;
    beanie.castShadow = true;
    this.damianHead.add(beanie);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.028, 6, 14), beanieMat);
    cuff.rotation.x = Math.PI / 2 - 0.18;
    cuff.position.set(0, 0.162, -0.005);
    this.damianHead.add(cuff);
  }

  private buildStuckSnowboardAndSign(): void {
    // Damian's snowboard stuck vertically in the snowbank right next to his bench (he's NOT riding today!)
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, flatShading: true });
    const bindMat = new THREE.MeshStandardMaterial({ color: 0x14171f, roughness: 0.6, flatShading: true });
    const board = new THREE.Group();
    board.position.set(-1.35, 0.72, -0.65);
    board.rotation.set(0.14, 0.35, 0.12);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.55, 0.04), boardMat);
    deck.castShadow = true;
    board.add(deck);
    for (const yOff of [-0.26, 0.26]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.09), bindMat);
      b.position.set(0, yOff, 0.05);
      board.add(b);
    }
    this.root.add(board);

    // Wooden alpine signpost: "DAMIAN ♟️ / STREFA SZACHÓW • 0 KM/H" (post mounted cleanly behind plaque!)
    const signTex = createSignpostTexture();
    this.textures.push(signTex);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.88, flatShading: true });
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 });

    const signGroup = new THREE.Group();
    signGroup.position.set(1.52, 0, -0.92);
    signGroup.rotation.y = -0.26;
    this.root.add(signGroup);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.95, 6), postMat);
    post.position.set(0, 0.975, -0.08);
    post.castShadow = true;
    signGroup.add(post);

    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.52, 0.07), [
      postMat,
      postMat,
      postMat,
      postMat,
      signMat,
      signMat,
    ]);
    plaque.position.set(0, 1.72, 0);
    plaque.castShadow = true;
    signGroup.add(plaque);
  }

  public update(dt: number, time: number): void {
    // Gentle thoughtful head nod while analyzing the board
    this.damianHead.rotation.x = 0.24 + Math.sin(time * 1.4) * 0.05;
    this.damianHead.rotation.y = Math.sin(time * 0.7) * 0.14;

    // Periodic chess piece move animation every ~3.2 seconds
    if (this.pieces.length === 0) return;
    this.movePhase += dt * 0.32;
    if (this.movePhase >= 1) {
      this.movePhase = 0;
      const done = this.pieces[this.activeMoveIdx];
      // Swap from/to so the game loops endlessly & cleanly!
      const tmpX = done.fromX;
      const tmpZ = done.fromZ;
      done.fromX = done.toX;
      done.fromZ = done.toZ;
      done.toX = tmpX;
      done.toZ = tmpZ;
      this.activeMoveIdx = (this.activeMoveIdx + 1) % this.pieces.length;
    }

    const active = this.pieces[this.activeMoveIdx];
    // Move happens smoothly between phase 0.55 and 0.92; rest of the time Damian thinks!
    if (this.movePhase > 0.55 && this.movePhase < 0.92) {
      const t = (this.movePhase - 0.55) / 0.37;
      const ease = t * t * (3 - 2 * t);
      const lift = Math.sin(t * Math.PI) * 0.18;
      active.mesh.position.set(
        THREE.MathUtils.lerp(active.fromX, active.toX, ease),
        0.918 + lift,
        THREE.MathUtils.lerp(active.fromZ, active.toZ, ease)
      );
      this.damianRightArm.rotation.x = THREE.MathUtils.lerp(this.damianRightArm.rotation.x, -0.25 + lift * 0.8, 1 - Math.exp(-10 * dt));
    } else {
      active.mesh.position.set(active.fromX, 0.918, active.fromZ);
      this.damianRightArm.rotation.x = THREE.MathUtils.lerp(this.damianRightArm.rotation.x, 0.12, 1 - Math.exp(-6 * dt));
    }
  }

  public dispose(): void {
    for (const t of this.textures) t.dispose();
  }
}
