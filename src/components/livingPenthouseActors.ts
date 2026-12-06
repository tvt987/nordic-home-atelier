import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PenthouseEnvelope } from '../engines/penthouse3DEngine';
import type { LivingPenthousePose } from '../engines/penthouseActivityDirector';
import type { PenthouseMaterials } from './penthouse3DBuilders';

interface TrackedResources {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

function createTracker(): TrackedResources {
  return { geometries: [], materials: [], textures: [] };
}

function trackGeo<T extends THREE.BufferGeometry>(t: TrackedResources, geo: T): T {
  t.geometries.push(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(t: TrackedResources, mat: T): T {
  t.materials.push(mat);
  return mat;
}

function trackTex<T extends THREE.Texture>(t: TrackedResources, tex: T): T {
  t.textures.push(tex);
  return tex;
}

function createSpatialFloorplanTexture(tracker: TrackedResources): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182028';
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = 'rgba(212, 169, 98, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 16; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 192);
    ctx.stroke();
  }
  for (let y = 16; y < 192; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#f2d08f';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 212, 148);

  ctx.strokeStyle = '#89d4c0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(22, 30);
  ctx.lineTo(22, 162);
  ctx.stroke();

  ctx.fillStyle = 'rgba(232, 189, 114, 0.28)';
  ctx.strokeStyle = '#f4d99e';
  ctx.lineWidth = 2;
  ctx.fillRect(42, 38, 74, 24);
  ctx.strokeRect(42, 38, 74, 24);
  ctx.fillRect(42, 62, 28, 36);
  ctx.strokeRect(42, 62, 28, 36);

  ctx.fillStyle = 'rgba(137, 212, 192, 0.25)';
  ctx.fillRect(68, 108, 42, 22);
  ctx.strokeRect(68, 108, 42, 22);

  ctx.fillStyle = 'rgba(232, 189, 114, 0.22)';
  ctx.fillRect(178, 56, 26, 68);
  ctx.strokeRect(178, 56, 26, 68);

  ctx.strokeStyle = '#ffcf78';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(88, 96, 36, -0.4, 1.3);
  ctx.stroke();

  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('NORDIC LOFT 9.6x6.8m', 34, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  return trackTex(tracker, tex);
}

/**
 * Curled organic S-curve coffee steam plume texture that reads cleanly against
 * both warm golden sunset and bright Scandinavian morning daylight.
 */
function createSteamWispTexture(tracker: TrackedResources): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 64, 128);
  ctx.lineCap = 'round';

  // Soft outer warm mist ribbon
  ctx.strokeStyle = 'rgba(248, 236, 214, 0.42)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(32, 116);
  ctx.bezierCurveTo(16, 86, 48, 54, 28, 16);
  ctx.stroke();

  // Crisp inner ivory curl
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.82)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(32, 114);
  ctx.bezierCurveTo(18, 86, 46, 54, 30, 18);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  return trackTex(tracker, tex);
}

interface HeadOptions {
  skinHex: number;
  hairHex: number;
  browHex: number;
  irisHex: number;
  lipHex: number;
  hairStyle: 'blonde-bob' | 'chestnut-bun' | 'nordic-crop';
}

/**
 * Builds an expressive, open-faced 3D Scandinavian human head with +Z front face.
 * Hair crown domes strictly keep thetaLength <= 0.48*PI, rotation.x = -0.58, z = -0.024
 * so forehead, arched eyebrows, 3D sclera+iris+catchlight eyes, nose, and smiling
 * mouth are 100% unobstructed and bright from every camera angle!
 */
function buildSculptedNordicHead(tracker: TrackedResources, opts: HeadOptions): THREE.Group {
  const headPivot = new THREE.Group();

  const skinMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: opts.skinHex,
      emissive: new THREE.Color(0x3a2216),
      emissiveIntensity: 0.16,
      roughness: 0.56,
      metalness: 0.0,
    })
  );
  const hairMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: opts.hairHex,
      roughness: 0.66,
      metalness: 0.04,
    })
  );
  const browMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: opts.browHex,
      roughness: 0.72,
      metalness: 0.0,
    })
  );
  const scleraMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xfcfbf8,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.24,
      roughness: 0.22,
      metalness: 0.0,
    })
  );
  const irisMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: opts.irisHex,
      roughness: 0.25,
      metalness: 0.08,
    })
  );
  const pupilMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.18,
    })
  );
  const catchlightMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    })
  );
  const lipMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: opts.lipHex,
      roughness: 0.48,
      metalness: 0.0,
    })
  );
  const blushMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xe39c8c,
      transparent: true,
      opacity: 0.26,
      roughness: 0.85,
      depthWrite: false,
    })
  );

  // Sculpted face/cranium ellipsoid (+Z is front face)
  const craniumGeo = trackGeo(tracker, new THREE.SphereGeometry(0.112, 22, 16));
  const cranium = new THREE.Mesh(craniumGeo, skinMat);
  cranium.scale.set(0.92, 1.06, 0.96);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headPivot.add(cranium);

  // Subtle sculpted ears
  const earGeo = trackGeo(tracker, new THREE.SphereGeometry(0.022, 10, 8));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.5, 1.05, 0.72);
    ear.position.set(side * 0.1, 0.002, -0.006);
    headPivot.add(ear);
  }

  // Expressive 3D eyes: white sclera + colored iris + pupil + bright white catchlight
  const scleraGeo = trackGeo(tracker, new THREE.SphereGeometry(0.0175, 14, 12));
  const irisGeo = trackGeo(tracker, new THREE.SphereGeometry(0.0115, 12, 10));
  const pupilGeo = trackGeo(tracker, new THREE.SphereGeometry(0.006, 10, 8));
  const catchGeo = trackGeo(tracker, new THREE.SphereGeometry(0.0038, 8, 6));
  const browGeo = trackGeo(
    tracker,
    new THREE.TorusGeometry(0.022, 0.0038, 8, 12, Math.PI * 0.58)
  );
  const blushGeo = trackGeo(tracker, new THREE.SphereGeometry(0.02, 10, 8));

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.036, 0.015, 0.094);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.14, 0.88, 0.54);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.scale.set(1.0, 1.0, 0.48);
    iris.position.set(0, 0, 0.0068);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(1.0, 1.0, 0.45);
    pupil.position.set(0, 0, 0.0102);
    eyeGroup.add(pupil);

    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(0.0042, 0.0045, 0.0124);
    eyeGroup.add(catchlight);

    headPivot.add(eyeGroup);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(side * 0.037, 0.039, 0.096);
    brow.rotation.z = Math.PI * 0.21 - side * 0.08;
    brow.rotation.y = side * 0.16;
    headPivot.add(brow);

    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.scale.set(1.1, 0.65, 0.35);
    blush.position.set(side * 0.056, -0.015, 0.086);
    headPivot.add(blush);
  }

  // Sculpted warm nose
  const noseGeo = trackGeo(tracker, new THREE.SphereGeometry(0.0125, 10, 8));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.scale.set(0.76, 1.24, 0.96);
  nose.position.set(0, -0.005, 0.107);
  headPivot.add(nose);

  // Expressive upward-curving warm smile
  const smileGeo = trackGeo(
    tracker,
    new THREE.TorusGeometry(0.023, 0.0044, 8, 14, Math.PI * 0.72)
  );
  const smile = new THREE.Mesh(smileGeo, lipMat);
  smile.position.set(0, -0.031, 0.097);
  smile.rotation.z = Math.PI * 1.14;
  headPivot.add(smile);

  // Back-tilted hair crown dome (thetaLength <= 0.48*PI, rotation.x = -0.58, z = -0.024)
  const crownGeo = trackGeo(
    tracker,
    new THREE.SphereGeometry(
      0.123,
      22,
      14,
      0,
      Math.PI * 2,
      0,
      opts.hairStyle === 'nordic-crop' ? Math.PI * 0.44 : Math.PI * 0.48
    )
  );
  const crown = new THREE.Mesh(crownGeo, hairMat);
  crown.scale.set(0.95, 1.03, 1.0);
  crown.position.set(0, 0.02, -0.024);
  crown.rotation.x = -0.58;
  crown.castShadow = true;
  headPivot.add(crown);

  if (opts.hairStyle === 'blonde-bob') {
    const sideLockGeo = trackGeo(tracker, new THREE.CapsuleGeometry(0.035, 0.12, 8, 12));
    for (const side of [-1, 1]) {
      const sideLock = new THREE.Mesh(sideLockGeo, hairMat);
      sideLock.position.set(side * 0.093, -0.048, -0.036);
      sideLock.rotation.z = side * 0.08;
      sideLock.rotation.x = 0.08;
      sideLock.castShadow = true;
      headPivot.add(sideLock);
    }
    const backBobGeo = trackGeo(tracker, new THREE.SphereGeometry(0.098, 18, 12));
    const backBob = new THREE.Mesh(backBobGeo, hairMat);
    backBob.scale.set(1.02, 1.08, 0.68);
    backBob.position.set(0, -0.044, -0.072);
    backBob.castShadow = true;
    headPivot.add(backBob);
  } else if (opts.hairStyle === 'chestnut-bun') {
    const backWrapGeo = trackGeo(tracker, new THREE.SphereGeometry(0.094, 16, 12));
    const backWrap = new THREE.Mesh(backWrapGeo, hairMat);
    backWrap.scale.set(0.98, 0.96, 0.66);
    backWrap.position.set(0, -0.022, -0.068);
    headPivot.add(backWrap);

    const bunGeo = trackGeo(tracker, new THREE.SphereGeometry(0.056, 16, 12));
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, -0.03, -0.128);
    bun.castShadow = true;
    headPivot.add(bun);
  } else {
    const crestGeo = trackGeo(tracker, new THREE.SphereGeometry(0.068, 14, 10));
    const crest = new THREE.Mesh(crestGeo, hairMat);
    crest.scale.set(1.4, 0.46, 0.88);
    crest.position.set(0.01, 0.104, 0.004);
    crest.rotation.z = -0.08;
    headPivot.add(crest);

    const napeGeo = trackGeo(tracker, new THREE.SphereGeometry(0.086, 14, 10));
    const nape = new THREE.Mesh(napeGeo, hairMat);
    nape.scale.set(0.98, 0.84, 0.64);
    nape.position.set(0, -0.024, -0.07);
    headPivot.add(nape);
  }

  return headPivot;
}

interface CoffeeMugRefs {
  group: THREE.Group;
  steamWisps: THREE.Mesh[];
  steamMats: THREE.MeshBasicMaterial[];
}

function buildStonewareCoffeeMug(
  tracker: TrackedResources,
  steamTex: THREE.CanvasTexture,
  withSteam = true
): CoffeeMugRefs {
  const group = new THREE.Group();

  const mugMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xf2ece1,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  const rimMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xb76f4b,
      roughness: 0.58,
    })
  );
  const coffeeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x3b2316,
      roughness: 0.18,
      metalness: 0.06,
    })
  );

  const cup = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.036, 0.096, 16)),
    mugMat
  );
  cup.position.y = 0.048;
  group.add(cup);

  const rim = new THREE.Mesh(
    trackGeo(tracker, new THREE.TorusGeometry(0.041, 0.0042, 8, 16)),
    rimMat
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.095;
  group.add(rim);

  const liquid = new THREE.Mesh(
    trackGeo(tracker, new THREE.CircleGeometry(0.037, 14)),
    coffeeMat
  );
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 0.089;
  group.add(liquid);

  const handle = new THREE.Mesh(
    trackGeo(tracker, new THREE.TorusGeometry(0.024, 0.0055, 8, 14, Math.PI)),
    mugMat
  );
  handle.position.set(0.039, 0.05, 0);
  handle.rotation.z = -Math.PI / 2;
  group.add(handle);

  const steamWisps: THREE.Mesh[] = [];
  const steamMats: THREE.MeshBasicMaterial[] = [];

  if (withSteam) {
    const wispGeo = trackGeo(tracker, new THREE.PlaneGeometry(0.095, 0.23));
    for (let i = 0; i < 3; i++) {
      const mat = trackMat(
        tracker,
        new THREE.MeshBasicMaterial({
          map: steamTex,
          color: 0xfff3de,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const wisp = new THREE.Mesh(wispGeo, mat);
      wisp.position.set((i - 1) * 0.016, 0.2 + i * 0.065, 0);
      wisp.rotation.y = i * 1.05;
      wisp.renderOrder = 5;
      group.add(wisp);
      steamWisps.push(wisp);
      steamMats.push(mat);
    }
  }

  return { group, steamWisps, steamMats };
}

interface ArchitectActorRefs {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  tabletPivot: THREE.Group;
  tabletScreenMat: THREE.MeshStandardMaterial;
}

/**
 * 3D Nordic Interior Architect ("Astrid") — Tailored oatmeal cashmere blazer over
 * cream rib turtleneck, charcoal tapered architectural trousers, Scandinavian
 * blonde bob, continuous shoulder/elbow tailoring, illuminated spatial floorplan tablet.
 */
function buildArchitectAstrid(
  tracker: TrackedResources,
  floorplanTex: THREE.CanvasTexture
): ArchitectActorRefs {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const blazerMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xddd0bc, roughness: 0.84, metalness: 0.02 })
  );
  const lapelMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xcabaa3, roughness: 0.82, metalness: 0.02 })
  );
  const turtleneckMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.88 })
  );
  const trouserMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x3b3531, roughness: 0.86 })
  );
  const shoeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x7b5136, roughness: 0.56 })
  );
  const skinMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xf1d2bd,
      emissive: new THREE.Color(0x3a2216),
      emissiveIntensity: 0.15,
      roughness: 0.56,
    })
  );
  const slateMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x25282e, roughness: 0.34, metalness: 0.72 })
  );
  const brassBtnMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xd5ab63, roughness: 0.28, metalness: 0.86 })
  );

  // Seamless tailored architectural trousers anchored cleanly inside pelvis (y = 0.86 -> floor y = 0)
  const legGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.068, 0.048, 0.8, 14));
  const shoeGeo = trackGeo(tracker, new RoundedBoxGeometry(0.088, 0.056, 0.205, 2, 0.022));

  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.86, 0);
    const leg = new THREE.Mesh(legGeo, trouserMat);
    leg.position.set(0, -0.41, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    pivot.add(leg);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.832, 0.042);
    shoe.castShadow = true;
    pivot.add(shoe);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftLegPivot = makeLeg(0.076);
  const rightLegPivot = makeLeg(-0.076);

  // Sculpted continuous tailored blazer skirt & tapered waist
  const pelvisCore = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.132, 0.142, 0.18, 16)),
    trouserMat
  );
  pelvisCore.scale.set(1.1, 1, 0.72);
  pelvisCore.position.set(0, 0.85, 0);
  bodyGroup.add(pelvisCore);

  const blazerSkirt = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.138, 0.168, 0.26, 18)),
    blazerMat
  );
  blazerSkirt.scale.set(1.12, 1, 0.74);
  blazerSkirt.position.set(0, 0.94, 0);
  blazerSkirt.castShadow = true;
  bodyGroup.add(blazerSkirt);

  const torsoMesh = new THREE.Mesh(
    trackGeo(tracker, new RoundedBoxGeometry(0.32, 0.41, 0.19, 3, 0.055)),
    blazerMat
  );
  torsoMesh.position.set(0, 1.21, 0);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  // Cream rib turtleneck chest & collar
  const chestInset = new THREE.Mesh(
    trackGeo(tracker, new RoundedBoxGeometry(0.112, 0.33, 0.045, 2, 0.015)),
    turtleneckMat
  );
  chestInset.position.set(0, 1.24, 0.082);
  bodyGroup.add(chestInset);

  const collar = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.054, 0.062, 0.085, 14)),
    turtleneckMat
  );
  collar.position.set(0, 1.445, 0.005);
  bodyGroup.add(collar);

  const lapelGeo = trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.29, 0.025));
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(lapelGeo, lapelMat);
    lapel.position.set(side * 0.072, 1.24, 0.096);
    lapel.rotation.z = side * -0.14;
    bodyGroup.add(lapel);
  }
  const btnGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10));
  for (const by of [1.06, 1.12]) {
    const btn = new THREE.Mesh(btnGeo, brassBtnMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(-0.042, by, 0.102);
    bodyGroup.add(btn);
  }

  const headPivot = buildSculptedNordicHead(tracker, {
    skinHex: 0xf1d2bd,
    hairHex: 0xe0c48d,
    browHex: 0x9b7e54,
    irisHex: 0x2d5170,
    lipHex: 0xc97367,
    hairStyle: 'blonde-bob',
  });
  headPivot.position.set(0, 1.565, 0.01);
  bodyGroup.add(headPivot);

  const shoulderCapGeo = trackGeo(tracker, new THREE.SphereGeometry(0.054, 12, 10));
  const elbowCapGeo = trackGeo(tracker, new THREE.SphereGeometry(0.042, 10, 8));
  const upperArmGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.045, 0.039, 0.26, 12));
  const forearmGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.038, 0.031, 0.24, 12));
  const handGeo = trackGeo(tracker, new THREE.SphereGeometry(0.035, 10, 8));

  // Left arm seamlessly seated into blazer shoulder (+X), presenting illuminated floorplan tablet
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.168, 1.365, 0.0);

  const lShoulder = new THREE.Mesh(shoulderCapGeo, blazerMat);
  leftArmPivot.add(lShoulder);

  const lUpper = new THREE.Mesh(upperArmGeo, blazerMat);
  lUpper.position.set(0.015, -0.125, 0.045);
  lUpper.rotation.x = -0.35;
  lUpper.castShadow = true;
  leftArmPivot.add(lUpper);

  const lElbow = new THREE.Mesh(elbowCapGeo, blazerMat);
  lElbow.position.set(0.025, -0.24, 0.09);
  leftArmPivot.add(lElbow);

  const lForearm = new THREE.Mesh(forearmGeo, blazerMat);
  lForearm.position.set(-0.015, -0.24, 0.21);
  lForearm.rotation.x = -1.52;
  lForearm.rotation.z = 0.32;
  lForearm.castShadow = true;
  leftArmPivot.add(lForearm);

  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.set(-0.055, -0.235, 0.33);
  leftArmPivot.add(lHand);

  const tabletPivot = new THREE.Group();
  tabletPivot.position.set(-0.06, -0.19, 0.38);
  const bezel = new THREE.Mesh(
    trackGeo(tracker, new RoundedBoxGeometry(0.29, 0.21, 0.014, 2, 0.005)),
    slateMat
  );
  bezel.castShadow = true;
  tabletPivot.add(bezel);

  const tabletScreenMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      map: floorplanTex,
      emissiveMap: floorplanTex,
      emissive: new THREE.Color(0xfff0cc),
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.05,
    })
  );
  const screen = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(0.264, 0.186)),
    tabletScreenMat
  );
  screen.position.set(0, 0, 0.0085);
  tabletPivot.add(screen);
  leftArmPivot.add(tabletPivot);
  bodyGroup.add(leftArmPivot);

  // Right arm seamlessly joined at shoulder & elbow (-X), graceful presentation sweep
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.168, 1.365, 0.0);

  const rShoulder = new THREE.Mesh(shoulderCapGeo, blazerMat);
  rightArmPivot.add(rShoulder);

  const rUpper = new THREE.Mesh(upperArmGeo, blazerMat);
  rUpper.position.set(-0.01, -0.125, 0.01);
  rUpper.castShadow = true;
  rightArmPivot.add(rUpper);

  const rightForearmPivot = new THREE.Group();
  rightForearmPivot.position.set(-0.015, -0.25, 0.02);

  const rElbow = new THREE.Mesh(elbowCapGeo, blazerMat);
  rightForearmPivot.add(rElbow);

  const rForearm = new THREE.Mesh(forearmGeo, blazerMat);
  rForearm.position.set(0, -0.105, 0.055);
  rForearm.rotation.x = -0.48;
  rForearm.castShadow = true;
  rightForearmPivot.add(rForearm);

  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.set(0, -0.205, 0.115);
  rightForearmPivot.add(rHand);

  rightArmPivot.add(rightForearmPivot);
  bodyGroup.add(rightArmPivot);

  return {
    root,
    bodyGroup,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    rightForearmPivot,
    leftLegPivot,
    rightLegPivot,
    tabletPivot,
    tabletScreenMat,
  };
}

interface SeatedResidentRefs {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  mug: CoffeeMugRefs;
}

/**
 * Resident 1 ("Freja") — Seated comfortably on the Nordic bouclé L-sofa with
 * seamless knit sweater sleeves, relaxed legs on the rug, and steaming stoneware mug.
 */
function buildSeatedResident(
  tracker: TrackedResources,
  steamTex: THREE.CanvasTexture
): SeatedResidentRefs {
  const root = new THREE.Group();

  const sweaterMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x697e68, roughness: 0.9, metalness: 0.0 })
  );
  const collarMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.88 })
  );
  const pantMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xcfc3b1, roughness: 0.88 })
  );
  const slipperMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x866d58, roughness: 0.72 })
  );
  const skinMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xecd0bc,
      emissive: new THREE.Color(0x3a2216),
      emissiveIntensity: 0.15,
      roughness: 0.56,
    })
  );

  const pelvis = new THREE.Mesh(
    trackGeo(tracker, new RoundedBoxGeometry(0.32, 0.15, 0.25, 3, 0.06)),
    pantMat
  );
  pelvis.position.set(0, 0.445, 0.0);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  root.add(pelvis);

  const thighGeo = trackGeo(tracker, new THREE.CapsuleGeometry(0.064, 0.28, 8, 10));
  const kneeGeo = trackGeo(tracker, new THREE.SphereGeometry(0.058, 10, 8));
  const shinGeo = trackGeo(tracker, new THREE.CapsuleGeometry(0.052, 0.31, 8, 10));
  const footGeo = trackGeo(tracker, new RoundedBoxGeometry(0.088, 0.052, 0.19, 2, 0.022));

  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(thighGeo, pantMat);
    thigh.rotation.x = Math.PI / 2 + 0.05;
    thigh.position.set(side * 0.092, 0.44, 0.21);
    thigh.castShadow = true;
    root.add(thigh);

    const knee = new THREE.Mesh(kneeGeo, pantMat);
    knee.position.set(side * 0.094, 0.425, 0.365);
    root.add(knee);

    const shin = new THREE.Mesh(shinGeo, pantMat);
    shin.position.set(side * 0.096, 0.235, 0.385);
    shin.rotation.x = 0.1;
    shin.castShadow = true;
    root.add(shin);

    const foot = new THREE.Mesh(footGeo, slipperMat);
    foot.position.set(side * 0.098, 0.044, 0.445);
    foot.castShadow = true;
    root.add(foot);
  }

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.505, -0.02);
  root.add(torsoPivot);

  const torso = new THREE.Mesh(
    trackGeo(tracker, new RoundedBoxGeometry(0.31, 0.43, 0.19, 3, 0.06)),
    sweaterMat
  );
  torso.position.set(0, 0.215, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  const collar = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.058, 0.068, 0.058, 14)),
    collarMat
  );
  collar.position.set(0, 0.435, 0.005);
  torsoPivot.add(collar);

  const headPivot = buildSculptedNordicHead(tracker, {
    skinHex: 0xecd0bc,
    hairHex: 0x5c3e2b,
    browHex: 0x4b3222,
    irisHex: 0x453122,
    lipHex: 0xc26c62,
    hairStyle: 'chestnut-bun',
  });
  headPivot.position.set(0, 0.55, 0.018);
  torsoPivot.add(headPivot);

  const shoulderGeo = trackGeo(tracker, new THREE.SphereGeometry(0.054, 12, 10));
  const elbowGeo = trackGeo(tracker, new THREE.SphereGeometry(0.042, 10, 8));
  const upperArmGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.046, 0.04, 0.23, 12));
  const forearmGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.039, 0.032, 0.22, 12));
  const handGeo = trackGeo(tracker, new THREE.SphereGeometry(0.035, 10, 8));

  // Left arm seamlessly seated into sweater shoulder
  const leftArm = new THREE.Group();
  leftArm.position.set(0.162, 0.365, 0.0);
  leftArm.add(new THREE.Mesh(shoulderGeo, sweaterMat));
  const lUp = new THREE.Mesh(upperArmGeo, sweaterMat);
  lUp.position.set(0.01, -0.115, 0.042);
  lUp.rotation.x = -0.36;
  lUp.castShadow = true;
  leftArm.add(lUp);
  const lElbow = new THREE.Mesh(elbowGeo, sweaterMat);
  lElbow.position.set(0.015, -0.22, 0.085);
  leftArm.add(lElbow);
  const lFore = new THREE.Mesh(forearmGeo, sweaterMat);
  lFore.position.set(-0.035, -0.23, 0.19);
  lFore.rotation.x = -1.42;
  lFore.rotation.z = 0.42;
  leftArm.add(lFore);
  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.set(-0.085, -0.235, 0.29);
  leftArm.add(lHand);
  torsoPivot.add(leftArm);

  // Right arm holding steaming stoneware coffee mug
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.162, 0.365, 0.0);
  rightArmPivot.add(new THREE.Mesh(shoulderGeo, sweaterMat));
  const rUp = new THREE.Mesh(upperArmGeo, sweaterMat);
  rUp.position.set(-0.01, -0.11, 0.05);
  rUp.rotation.x = -0.44;
  rUp.castShadow = true;
  rightArmPivot.add(rUp);
  const rElbow = new THREE.Mesh(elbowGeo, sweaterMat);
  rElbow.position.set(-0.012, -0.21, 0.1);
  rightArmPivot.add(rElbow);
  const rFore = new THREE.Mesh(forearmGeo, sweaterMat);
  rFore.position.set(0.038, -0.21, 0.21);
  rFore.rotation.x = -1.52;
  rFore.rotation.z = -0.42;
  rightArmPivot.add(rFore);
  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.set(0.09, -0.205, 0.315);
  rightArmPivot.add(rHand);

  const mug = buildStonewareCoffeeMug(tracker, steamTex, true);
  mug.group.position.set(0.095, -0.235, 0.355);
  rightArmPivot.add(mug.group);

  torsoPivot.add(rightArmPivot);

  return { root, torsoPivot, headPivot, rightArmPivot, mug };
}

interface TerraceResidentRefs {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  espressoCup: CoffeeMugRefs;
}

/**
 * Resident 2 ("Henrik") — Standing beside the panoramic glass terrace with
 * seamless tailored knit shoulders, leather belt detail, tapered chinos, and
 * natural conversational arm articulation.
 */
function buildTerraceResident(
  tracker: TrackedResources,
  steamTex: THREE.CanvasTexture
): TerraceResidentRefs {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const sweaterMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x334254, roughness: 0.86, metalness: 0.03 })
  );
  const collarMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xf4efe5, roughness: 0.85 })
  );
  const beltMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x4b3526, roughness: 0.58 })
  );
  const buckleMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0xd4aa63, roughness: 0.28, metalness: 0.88 })
  );
  const chinoMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x918576, roughness: 0.88 })
  );
  const bootMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.65 })
  );
  const skinMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xe6c6b0,
      emissive: new THREE.Color(0x3a2216),
      emissiveIntensity: 0.15,
      roughness: 0.56,
    })
  );

  // Tapered tailored chinos with relaxed natural stance (height ~1.78m)
  const legGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.074, 0.052, 0.84, 14));
  const bootGeo = trackGeo(tracker, new RoundedBoxGeometry(0.098, 0.062, 0.225, 2, 0.024));

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, chinoMat);
    leg.position.set(side * 0.088, 0.46, side * 0.022);
    leg.rotation.z = side * -0.02;
    leg.castShadow = true;
    leg.receiveShadow = true;
    bodyGroup.add(leg);

    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(side * 0.094, 0.034, 0.05 + side * 0.022);
    boot.rotation.y = side * 0.08;
    boot.castShadow = true;
    bodyGroup.add(boot);
  }

  // Seamless pelvis + belt + sweater hem (ZERO waist gap!)
  const hip = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.158, 0.165, 0.19, 16)),
    chinoMat
  );
  hip.scale.set(1.06, 1, 0.68);
  hip.position.set(0, 0.9, 0);
  bodyGroup.add(hip);

  const belt = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.164, 0.164, 0.036, 18)),
    beltMat
  );
  belt.scale.set(1.06, 1, 0.69);
  belt.position.set(0, 0.985, 0);
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.044, 0.038, 0.016)),
    buckleMat
  );
  buckle.position.set(0, 0.985, 0.114);
  bodyGroup.add(buckle);

  const torso = new THREE.Mesh(
    trackGeo(tracker, new RoundedBoxGeometry(0.36, 0.5, 0.21, 3, 0.06)),
    sweaterMat
  );
  torso.position.set(0, 1.24, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.062, 0.072, 0.068, 14)),
    collarMat
  );
  collar.position.set(0, 1.505, 0.005);
  bodyGroup.add(collar);

  const headPivot = buildSculptedNordicHead(tracker, {
    skinHex: 0xe6c6b0,
    hairHex: 0x6a5542,
    browHex: 0x554434,
    irisHex: 0x2f4b63,
    lipHex: 0xb67262,
    hairStyle: 'nordic-crop',
  });
  headPivot.position.set(0, 1.63, 0.012);
  bodyGroup.add(headPivot);

  const shoulderGeo = trackGeo(tracker, new THREE.SphereGeometry(0.058, 12, 10));
  const elbowGeo = trackGeo(tracker, new THREE.SphereGeometry(0.045, 10, 8));
  const upperArmGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.05, 0.043, 0.27, 12));
  const forearmGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.034, 0.25, 12));
  const handGeo = trackGeo(tracker, new THREE.SphereGeometry(0.038, 10, 8));

  // Left arm seamlessly seated into navy merino shoulder, holding warm espresso mug
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.192, 1.42, 0);
  leftArmPivot.add(new THREE.Mesh(shoulderGeo, sweaterMat));

  const lUp = new THREE.Mesh(upperArmGeo, sweaterMat);
  lUp.position.set(0.01, -0.135, 0.018);
  lUp.rotation.x = -0.14;
  lUp.castShadow = true;
  leftArmPivot.add(lUp);

  const lElbow = new THREE.Mesh(elbowGeo, sweaterMat);
  lElbow.position.set(0.015, -0.265, 0.04);
  leftArmPivot.add(lElbow);

  const lFore = new THREE.Mesh(forearmGeo, sweaterMat);
  lFore.position.set(-0.012, -0.32, 0.145);
  lFore.rotation.x = -1.12;
  lFore.rotation.z = 0.22;
  lFore.castShadow = true;
  leftArmPivot.add(lFore);

  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.set(-0.035, -0.365, 0.255);
  leftArmPivot.add(lHand);

  const espressoCup = buildStonewareCoffeeMug(tracker, steamTex, true);
  espressoCup.group.scale.setScalar(0.86);
  espressoCup.group.position.set(-0.035, -0.395, 0.295);
  leftArmPivot.add(espressoCup.group);
  bodyGroup.add(leftArmPivot);

  // Right arm seamlessly joined at shoulder & elbow (relaxed bent pose / raises to smart blinds!)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.192, 1.42, 0);
  rightArmPivot.add(new THREE.Mesh(shoulderGeo, sweaterMat));

  const rUp = new THREE.Mesh(upperArmGeo, sweaterMat);
  rUp.position.set(-0.01, -0.135, 0.015);
  rUp.rotation.x = -0.1;
  rUp.castShadow = true;
  rightArmPivot.add(rUp);

  const rElbow = new THREE.Mesh(elbowGeo, sweaterMat);
  rElbow.position.set(-0.014, -0.265, 0.032);
  rightArmPivot.add(rElbow);

  const rFore = new THREE.Mesh(forearmGeo, sweaterMat);
  rFore.position.set(0.008, -0.365, 0.105);
  rFore.rotation.x = -0.62;
  rFore.rotation.z = -0.16;
  rFore.castShadow = true;
  rightArmPivot.add(rFore);

  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.set(0.024, -0.455, 0.175);
  rightArmPivot.add(rHand);
  bodyGroup.add(rightArmPivot);

  return {
    root,
    bodyGroup,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    espressoCup,
  };
}

interface CoffeeTableCarafeRefs {
  group: THREE.Group;
  steamWisps: THREE.Mesh[];
  steamMats: THREE.MeshBasicMaterial[];
}

function buildCoffeeTablePourOverSet(
  tracker: TrackedResources,
  mats: PenthouseMaterials,
  steamTex: THREE.CanvasTexture
): CoffeeTableCarafeRefs {
  const group = new THREE.Group();

  const coaster = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.118, 0.122, 0.012, 20)),
    mats.wood
  );
  coaster.position.set(0, 0.006, 0);
  group.add(coaster);

  const carafePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.056, 0),
    new THREE.Vector2(0.068, 0.06),
    new THREE.Vector2(0.044, 0.135),
    new THREE.Vector2(0.052, 0.165),
  ];
  const carafe = new THREE.Mesh(
    trackGeo(tracker, new THREE.LatheGeometry(carafePts, 20)),
    mats.ceramicCream
  );
  carafe.position.set(-0.032, 0.012, 0);
  carafe.castShadow = false;
  group.add(carafe);

  const collar = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.049, 0.024, 16)),
    mats.wood
  );
  collar.position.set(-0.032, 0.13, 0);
  group.add(collar);

  const secondCup = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.026, 0.062, 14)),
    mats.terracotta
  );
  secondCup.position.set(0.062, 0.043, 0.024);
  group.add(secondCup);

  const steamWisps: THREE.Mesh[] = [];
  const steamMats: THREE.MeshBasicMaterial[] = [];
  const wispGeo = trackGeo(tracker, new THREE.PlaneGeometry(0.12, 0.28));
  for (let i = 0; i < 3; i++) {
    const mat = trackMat(
      tracker,
      new THREE.MeshBasicMaterial({
        map: steamTex,
        color: 0xffefd4,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const wisp = new THREE.Mesh(wispGeo, mat);
    wisp.position.set(-0.032 + (i - 1) * 0.02, 0.25 + i * 0.08, 0);
    wisp.rotation.y = i * 1.05;
    wisp.renderOrder = 5;
    group.add(wisp);
    steamWisps.push(wisp);
    steamMats.push(mat);
  }

  return { group, steamWisps, steamMats };
}

interface MotorizedCurtainsRefs {
  group: THREE.Group;
  northWing: THREE.Group;
  southWing: THREE.Group;
  trackLedMat: THREE.MeshStandardMaterial;
  curtainMat: THREE.MeshStandardMaterial;
  spanHalfD: number;
}

function buildMotorizedSmartCurtains(
  tracker: TrackedResources,
  envelope: PenthouseEnvelope,
  mats: PenthouseMaterials
): MotorizedCurtainsRefs {
  const group = new THREE.Group();
  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;
  const H = envelope.ceilingHeightM;
  const xPos = -halfW + 0.17;
  const spanHalfD = halfD - 0.18;

  const rail = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.045, spanHalfD * 2)),
    mats.blackSteel
  );
  rail.position.set(xPos, H - 0.14, 0);
  group.add(rail);

  const trackLedMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xfff2d6,
      emissive: new THREE.Color(0xd4a962),
      emissiveIntensity: 0.85,
      roughness: 0.3,
    })
  );
  const trackLed = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.016, 0.014, spanHalfD * 1.94)),
    trackLedMat
  );
  trackLed.position.set(xPos + 0.032, H - 0.15, 0);
  group.add(trackLed);

  // Sculpted smart-blinds dimmer touch panel on West mullion beside terrace resident
  const panelFrame = new THREE.Mesh(
    trackGeo(tracker, new RoundedBoxGeometry(0.024, 0.16, 0.11, 2, 0.008)),
    mats.blackSteel
  );
  panelFrame.position.set(-halfW + 0.015, 1.38, -0.68);
  group.add(panelFrame);

  const panelDial = new THREE.Mesh(
    trackGeo(tracker, new THREE.TorusGeometry(0.032, 0.0045, 8, 20)),
    trackLedMat
  );
  panelDial.rotation.y = Math.PI / 2;
  panelDial.position.set(-halfW + 0.029, 1.38, -0.68);
  group.add(panelDial);

  const curtainMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xf7f2e8,
      emissive: new THREE.Color(0x524535),
      emissiveIntensity: 0.1,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const makeWing = (anchorZ: number, dirSign: 1 | -1) => {
    const wing = new THREE.Group();
    wing.position.set(xPos, H - 0.16, anchorZ);
    const folds = 6;
    const pleatH = H - 0.22;
    const pleatGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.052, pleatH, 10));
    const sheerGeo = trackGeo(tracker, new THREE.PlaneGeometry(1.0, pleatH));

    const sheerPanel = new THREE.Mesh(sheerGeo, curtainMat);
    sheerPanel.rotation.y = Math.PI / 2;
    sheerPanel.position.set(0.01, -pleatH / 2, dirSign * 0.5);
    sheerPanel.renderOrder = 3;
    wing.add(sheerPanel);

    for (let i = 0; i < folds; i++) {
      const frac = (i + 0.5) / folds;
      const pleat = new THREE.Mesh(pleatGeo, curtainMat);
      pleat.position.set(0.025 * (i % 2 === 0 ? 1 : -0.6), -pleatH / 2, dirSign * frac);
      pleat.renderOrder = 3;
      wing.add(pleat);
    }
    group.add(wing);
    return wing;
  };

  const northWing = makeWing(-spanHalfD, 1);
  const southWing = makeWing(spanHalfD, -1);

  return { group, northWing, southWing, trackLedMat, curtainMat, spanHalfD };
}

interface FloorCareBotRefs {
  root: THREE.Group;
  turretPivot: THREE.Group;
  statusArcMat: THREE.MeshBasicMaterial;
  lidarRingMat: THREE.MeshBasicMaterial;
  lidarRingMesh: THREE.Mesh;
}

function buildAutonomousFloorCareBot(
  tracker: TrackedResources,
  mats: PenthouseMaterials
): FloorCareBotRefs {
  const root = new THREE.Group();

  const body = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.185, 0.192, 0.072, 24)),
    mats.ceramicCream
  );
  body.position.y = 0.042;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  const bumper = new THREE.Mesh(
    trackGeo(tracker, new THREE.TorusGeometry(0.188, 0.014, 8, 24)),
    mats.blackSteel
  );
  bumper.rotation.x = Math.PI / 2;
  bumper.position.y = 0.038;
  root.add(bumper);

  const turretPivot = new THREE.Group();
  turretPivot.position.y = 0.084;
  const turret = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.056, 0.062, 0.024, 18)),
    mats.brass
  );
  turretPivot.add(turret);

  const statusArcMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      color: 0xf4cf86,
      transparent: true,
      opacity: 0.92,
    })
  );
  const statusArc = new THREE.Mesh(
    trackGeo(tracker, new THREE.RingGeometry(0.04, 0.052, 16, 1, 0, Math.PI * 1.1)),
    statusArcMat
  );
  statusArc.rotation.x = -Math.PI / 2;
  statusArc.position.y = 0.014;
  turretPivot.add(statusArc);
  root.add(turretPivot);

  const lidarRingMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      color: 0xe8bc72,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const lidarRingMesh = new THREE.Mesh(
    trackGeo(tracker, new THREE.RingGeometry(0.22, 0.268, 28)),
    lidarRingMat
  );
  lidarRingMesh.rotation.x = -Math.PI / 2;
  lidarRingMesh.position.y = 0.022;
  lidarRingMesh.renderOrder = 3;
  root.add(lidarRingMesh);

  return { root, turretPivot, statusArcMat, lidarRingMat, lidarRingMesh };
}

interface SmartHalosRefs {
  group: THREE.Group;
  sunFloorHalo: THREE.Mesh;
  sunFloorHaloMat: THREE.MeshBasicMaterial;
  loungeRing: THREE.Mesh;
  terraceRing: THREE.Mesh;
  hearthRing: THREE.Mesh;
  smartRingMat: THREE.MeshBasicMaterial;
  hearthAuraMat: THREE.MeshBasicMaterial;
}

function buildSmartAmbienceHalos(
  tracker: TrackedResources,
  envelope: PenthouseEnvelope,
  mats: PenthouseMaterials
): SmartHalosRefs {
  const group = new THREE.Group();
  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;

  const sunFloorHaloMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      map: mats.textures.bounceGlowTex,
      color: new THREE.Color(0xffd280),
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const sunFloorHalo = new THREE.Mesh(
    trackGeo(tracker, new THREE.CircleGeometry(2.45, 32)),
    sunFloorHaloMat
  );
  sunFloorHalo.rotation.x = -Math.PI / 2;
  sunFloorHalo.position.set(-halfW + 2.35, 0.024, -0.25);
  sunFloorHalo.renderOrder = 2;
  group.add(sunFloorHalo);

  const smartRingMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd4a962),
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const loungeRing = new THREE.Mesh(
    trackGeo(tracker, new THREE.RingGeometry(1.06, 1.115, 42)),
    smartRingMat
  );
  loungeRing.rotation.x = -Math.PI / 2;
  loungeRing.position.set(-2.5, 0.026, 0.075);
  loungeRing.renderOrder = 3;
  group.add(loungeRing);

  const terraceRing = new THREE.Mesh(
    trackGeo(tracker, new THREE.RingGeometry(0.55, 0.595, 34)),
    smartRingMat
  );
  terraceRing.rotation.x = -Math.PI / 2;
  terraceRing.position.set(-halfW + 0.92, 0.026, -0.15);
  terraceRing.renderOrder = 3;
  group.add(terraceRing);

  const hearthAuraMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xf4a04c),
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const hearthRing = new THREE.Mesh(
    trackGeo(tracker, new THREE.RingGeometry(0.76, 0.815, 36)),
    hearthAuraMat
  );
  hearthRing.rotation.x = -Math.PI / 2;
  hearthRing.position.set(-0.15, 0.026, -halfD + 1.02);
  hearthRing.renderOrder = 3;
  group.add(hearthRing);

  return {
    group,
    sunFloorHalo,
    sunFloorHaloMat,
    loungeRing,
    terraceRing,
    hearthRing,
    smartRingMat,
    hearthAuraMat,
  };
}

export interface LivingPenthouseActorsRefs {
  rootGroup: THREE.Group;
  architect: ArchitectActorRefs;
  seatedResident: SeatedResidentRefs;
  terraceResident: TerraceResidentRefs;
  coffeeSet: CoffeeTableCarafeRefs;
  curtains: MotorizedCurtainsRefs;
  floorBot: FloorCareBotRefs;
  halos: SmartHalosRefs;
  dispose: () => void;
}

const SCRATCH_ACCENT_COLOR = new THREE.Color();

export function buildLivingPenthouseActors(
  envelope: PenthouseEnvelope,
  mats: PenthouseMaterials
): LivingPenthouseActorsRefs {
  const tracker = createTracker();
  const rootGroup = new THREE.Group();
  rootGroup.name = 'living-penthouse-actors';

  const floorplanTex = createSpatialFloorplanTexture(tracker);
  const steamTex = createSteamWispTexture(tracker);

  const architect = buildArchitectAstrid(tracker, floorplanTex);
  const seatedResident = buildSeatedResident(tracker, steamTex);
  const terraceResident = buildTerraceResident(tracker, steamTex);
  const coffeeSet = buildCoffeeTablePourOverSet(tracker, mats, steamTex);
  const curtains = buildMotorizedSmartCurtains(tracker, envelope, mats);
  const floorBot = buildAutonomousFloorCareBot(tracker, mats);
  const halos = buildSmartAmbienceHalos(tracker, envelope, mats);

  rootGroup.add(
    architect.root,
    seatedResident.root,
    terraceResident.root,
    coffeeSet.group,
    curtains.group,
    floorBot.root,
    halos.group
  );

  return {
    rootGroup,
    architect,
    seatedResident,
    terraceResident,
    coffeeSet,
    curtains,
    floorBot,
    halos,
    dispose: () => {
      for (const geo of tracker.geometries) geo.dispose();
      for (const mat of tracker.materials) mat.dispose();
      for (const tex of tracker.textures) tex.dispose();
    },
  };
}

function updateSteamWisps(
  wisps: THREE.Mesh[],
  mats: THREE.MeshBasicMaterial[],
  intensity: number,
  elapsedSec: number,
  baseY: number,
  riseSpan: number
): void {
  const active = intensity > 0.05;
  for (let i = 0; i < wisps.length; i++) {
    const mesh = wisps[i]!;
    const mat = mats[i]!;
    mesh.visible = active;
    if (!active) continue;
    const cycle = (elapsedSec * 0.44 + i * 0.333) % 1;
    const fade = Math.sin(cycle * Math.PI);
    mesh.position.y = baseY + cycle * riseSpan;
    mesh.position.x = (i - 1) * 0.018 + Math.sin(elapsedSec * 1.9 + i * 2.1) * 0.022;
    const sc = 0.78 + cycle * 0.62;
    mesh.scale.set(sc, sc, 1);
    mesh.rotation.y = elapsedSec * 0.45 + i * 1.05;
    mat.opacity = fade * intensity * 0.72;
  }
}

export function updateLivingPenthouseActors(
  refs: LivingPenthouseActorsRefs,
  pose: LivingPenthousePose,
  elapsedSec: number
): void {
  // 1. Interior Architect Astrid
  const a = pose.architect;
  refs.architect.root.position.set(a.x, 0, a.z);
  refs.architect.root.rotation.y = a.yaw;
  refs.architect.bodyGroup.position.y = a.breathOffset + Math.abs(a.walkCycle) * 0.012;
  refs.architect.headPivot.rotation.y = a.headYaw;
  refs.architect.headPivot.rotation.x = a.headPitch;

  refs.architect.leftLegPivot.rotation.x = a.walkCycle * 0.22;
  refs.architect.rightLegPivot.rotation.x = -a.walkCycle * 0.22;

  refs.architect.leftArmPivot.rotation.x = -0.16 - a.tabletTilt * 0.22;
  refs.architect.tabletPivot.rotation.x = -0.4 + a.tabletTilt * 0.26;
  refs.architect.tabletScreenMat.emissiveIntensity =
    0.58 + a.tabletGlow * (0.68 + 0.14 * Math.sin(elapsedSec * 2.4));

  refs.architect.rightArmPivot.rotation.x = -0.22 - a.gestureWeight * 0.56;
  refs.architect.rightArmPivot.rotation.z = -0.1 - a.gestureWeight * 0.2;
  refs.architect.rightForearmPivot.rotation.x = -0.2 - a.gestureWeight * 0.44;
  refs.architect.rightForearmPivot.rotation.y = 0.18 * Math.sin(elapsedSec * 1.65) * a.gestureWeight;

  // 2. Seated Homeowner Freja on the Bouclé L-Sofa
  const s = pose.seatedResident;
  refs.seatedResident.root.position.set(s.x, 0, s.z);
  refs.seatedResident.root.rotation.y = s.yaw;
  refs.seatedResident.torsoPivot.position.y = 0.505 + s.breathOffset;
  refs.seatedResident.torsoPivot.rotation.x = 0.06 - s.leanBack * 0.18;
  refs.seatedResident.headPivot.rotation.y = s.headYaw;
  refs.seatedResident.headPivot.rotation.x = s.headPitch;

  const sipArmRotX = -0.04 - s.sipWeight * 0.48;
  refs.seatedResident.rightArmPivot.rotation.x = sipArmRotX;
  refs.seatedResident.rightArmPivot.rotation.y = s.sipWeight * 0.2;
  refs.seatedResident.mug.group.rotation.x = -sipArmRotX * 0.92;
  updateSteamWisps(
    refs.seatedResident.mug.steamWisps,
    refs.seatedResident.mug.steamMats,
    s.steamIntensity,
    elapsedSec,
    0.15,
    0.26
  );

  // 3. Standing Homeowner Henrik beside Panoramic Terrace
  const tr = pose.terraceResident;
  refs.terraceResident.root.position.set(tr.x, 0, tr.z);
  refs.terraceResident.root.rotation.y = tr.yaw;
  refs.terraceResident.bodyGroup.position.y = tr.breathOffset;
  refs.terraceResident.headPivot.rotation.y = tr.headYaw;
  refs.terraceResident.headPivot.rotation.x = tr.headPitch;

  refs.terraceResident.rightArmPivot.rotation.x = -0.1 - tr.handRaiseWeight * 0.95;
  refs.terraceResident.rightArmPivot.rotation.z = -0.04 - tr.handRaiseWeight * 0.22;
  const henrikLeftArmRotX = -0.08 - tr.holdCupWeight * 0.42;
  refs.terraceResident.leftArmPivot.rotation.x = henrikLeftArmRotX;
  refs.terraceResident.espressoCup.group.rotation.x = -henrikLeftArmRotX;
  const cupVisible = tr.holdCupWeight > 0.35;
  refs.terraceResident.espressoCup.group.visible = cupVisible;
  updateSteamWisps(
    refs.terraceResident.espressoCup.steamWisps,
    refs.terraceResident.espressoCup.steamMats,
    cupVisible ? s.steamIntensity * 0.9 : 0,
    elapsedSec + 0.85,
    0.15,
    0.22
  );

  // 4. Morning Coffee Pour-Over Set on Travertine Coffee Table
  const amb = pose.ambience;
  const cosC = Math.cos(amb.coffeeTableYawRad);
  const sinC = Math.sin(amb.coffeeTableYawRad);
  const localCarafeX = 0.02;
  const localCarafeZ = -0.18;
  refs.coffeeSet.group.position.set(
    amb.coffeeTableX + localCarafeX * cosC + localCarafeZ * sinC,
    0.342,
    amb.coffeeTableZ - localCarafeX * sinC + localCarafeZ * cosC
  );
  refs.coffeeSet.group.rotation.y = amb.coffeeTableYawRad;
  updateSteamWisps(
    refs.coffeeSet.steamWisps,
    refs.coffeeSet.steamMats,
    amb.coffeeTableSteam,
    elapsedSec + 0.45,
    0.22,
    0.32
  );

  // 5. Motorized Smart Belgian Linen Curtains along West Mullioned Glass
  const bl = pose.smartBlinds;
  const wingSpan = 0.36 + bl.closure * (refs.curtains.spanHalfD * 0.78 - 0.36);
  refs.curtains.northWing.scale.set(1, 1, wingSpan);
  refs.curtains.southWing.scale.set(1, 1, wingSpan);
  refs.curtains.northWing.rotation.z = bl.swayRad;
  refs.curtains.southWing.rotation.z = -bl.swayRad * 0.85;
  refs.curtains.curtainMat.opacity = 0.56 + bl.closure * 0.28;
  SCRATCH_ACCENT_COLOR.set(bl.trackLedHex);
  refs.curtains.trackLedMat.emissive.copy(SCRATCH_ACCENT_COLOR);
  refs.curtains.trackLedMat.emissiveIntensity = bl.trackLedIntensity;

  // 6. Autonomous Nordic Floor-Care Bot
  const bot = pose.floorBot;
  refs.floorBot.root.position.set(bot.x, 0, bot.z);
  refs.floorBot.root.rotation.y = bot.yaw;
  refs.floorBot.turretPivot.rotation.y = bot.sweepRotation;
  refs.floorBot.statusArcMat.color.copy(SCRATCH_ACCENT_COLOR);
  refs.floorBot.lidarRingMat.color.copy(SCRATCH_ACCENT_COLOR);
  refs.floorBot.lidarRingMat.opacity = (bot.docked ? 0.2 : 0.44) * bot.ringPulse;
  const botRingSc = 0.94 + bot.ringPulse * 0.12;
  refs.floorBot.lidarRingMesh.scale.set(botRingSc, botRingSc, 1);

  // 7. Sunbeam Floor Halo + Architectural Smart-Scene Floor Rings
  refs.halos.sunFloorHalo.position.set(amb.sunHaloOffsetX, 0.024, amb.sunHaloOffsetZ);
  refs.halos.sunFloorHalo.scale.set(amb.sunHaloScale, amb.sunHaloScale, 1);
  refs.halos.sunFloorHaloMat.opacity = amb.sunHaloOpacity;

  refs.halos.loungeRing.position.set(amb.coffeeTableX, 0.026, amb.coffeeTableZ);
  refs.halos.loungeRing.scale.set(amb.smartRingScale, amb.smartRingScale, 1);
  refs.halos.terraceRing.scale.set(amb.smartRingScale, amb.smartRingScale, 1);
  refs.halos.smartRingMat.color.set(amb.smartRingHex);
  refs.halos.smartRingMat.opacity = amb.smartRingOpacity;

  const hearthSc = 0.95 + amb.hyggeGlowBoost * 0.14 + Math.sin(elapsedSec * 2.2) * 0.03;
  refs.halos.hearthRing.scale.set(hearthSc, hearthSc, 1);
  refs.halos.hearthAuraMat.opacity = 0.14 + amb.hyggeGlowBoost * 0.36;
}
