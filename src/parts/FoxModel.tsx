import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  type FoxParts,
  findFurColor,
  findBellyColor,
  findEyeColor,
  findTailColor,
  findEarColor,
  findPawColor,
  findBlushColor,
} from "./parts";

import { attachAccessories } from "./accessories3D";

const MODEL_URL = "/models/cartoon_fox.glb";

/**
 * The GLB fox (source: art/blender/cartoon_fox.blend, exported z-up). All
 * parts are named nodes; the builder config drives per-node visibility/scale
 * and material colors. Material names: orange (fur), cream (belly/muzzle),
 * black, white, iris, pink, brown.
 */

function apply(node: THREE.Object3D | undefined, fn: (n: THREE.Object3D) => void) {
  if (node) fn(node);
}

/**
 * Eye expressions. Lids are fur-coloured caps that hug the eyeball; `top` and
 * `bottom` are how far each lid closes (0 open .. 0.5 meets at the centre),
 * `tilt` slants the lid edge (positive = inner corner up, mirrored per side),
 * brows rotate about their centre (`browInner` positive = inner end up) and
 * lift along the head.
 */
interface Expression {
  top: number;
  bottom: number;
  /** lean a lid's pole toward the viewer (positive) or away (negative): seen
   *  from the front, an upper lid leaning away bows its edge upward "^" */
  topLean: number;
  bottomLean: number;
  /** closed eye (top >= 1): lean of the lash seam; negative bows it upward "^" */
  seam: number;
  /** closed eye: how far below the eye's centre the seam sits (radians) */
  seamDrop: number;
  tilt: number;
  scale: [number, number, number];
  pupil: number;
  shine: boolean;
  /** highlight size; sparkle turns them up without growing the eye */
  shineScale: number;
  browInner: number;
  browLift: number;
}
const OPEN: Expression = {
  top: 0.2, bottom: 0.05, topLean: 0, bottomLean: 0, seam: 0, seamDrop: 0, tilt: 0, scale: [1, 1, 1],
  pupil: 1, shine: true, shineScale: 1, browInner: 0, browLift: 0,
};
const EXPRESSIONS: Record<string, Expression | { L: Expression; R: Expression }> = {
  round: OPEN,
  // a real smile squints from below: the lower lid pushes up past the centre
  // closed eyes whose seam bows upward: the classic beaming smile
  happy: { ...OPEN, top: 1, bottom: 0, seam: -0.8, shine: false, browInner: 0.14, browLift: 0.008 },
  sparkle: { ...OPEN, top: 0.16, bottom: 0.04, shineScale: 1.8, browLift: 0.006 },
  sleepy: { ...OPEN, top: 0.58, bottom: 0.14, shine: false, browLift: -0.008 },
  angry: { ...OPEN, top: 0.42, bottom: 0.2, tilt: -0.55, browInner: -0.6, browLift: -0.012, shine: false },
  sad: { ...OPEN, top: 0.4, bottom: 0.16, tilt: 0.5, browInner: 0.55, browLift: 0.006 },
  surprised: { ...OPEN, top: 0.05, bottom: 0, pupil: 0.62, browInner: 0.1, browLift: 0.022 },
  wink: {
    L: { ...OPEN, top: 1, bottom: 0, seam: -0.8, seamDrop: 0.45, shine: false, browInner: 0.12, browLift: 0.005 },
    R: { ...OPEN, top: 0.18, bottom: 0.08, browLift: 0.004 },
  },
};
function expressionFor(style: string, side: "L" | "R"): Expression {
  const e = EXPRESSIONS[style] ?? OPEN;
  return "L" in e ? e[side] : e;
}

/** A polar cap of the eye's ellipsoid, in model coordinates (z up, face -y). */
function capGeometry(
  c: THREE.Vector3,
  r: THREE.Vector3,
  thetaStart: number,
  thetaLength: number,
  tilt: number,
  lean: number,
  inflate: number,
) {
  const g = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, thetaStart, Math.max(thetaLength, 0.001));
  g.rotateX(Math.PI / 2 + lean); // pole from +y to +z (model up), then lean toward/away from the face
  g.rotateY(tilt); // slant the lid edge around the eye's depth axis
  g.scale(r.x * inflate, r.y * inflate, r.z * inflate);
  g.translate(c.x, c.y, c.z);
  return g;
}
const LID_PARTS = ["LidTop", "LidBot", "LashTop", "LashBot"] as const;
const MOUTH_PARTS = ["MouthLine", "MouthHole", "MouthTongue"] as const;

/** A tube swept along a curve, used for the drawn mouth line. */
function curveTube(points: THREE.Vector3[], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, 28, radius, 8, false);
}

/**
 * Mouth shapes, built in the face's local frame: x across, z up, and -y toward
 * the viewer. `c` is the mouth's centre on the muzzle and `w` its half-width.
 * Each style returns the drawn line plus an optional open hole and tongue.
 */
interface MouthGeo {
  line: THREE.BufferGeometry;
  hole: THREE.BufferGeometry | null;
  tongue: THREE.BufferGeometry | null;
}
function buildMouth(style: string, c: THREE.Vector3, w: number, top: number): MouthGeo {
  const y = c.y - 0.012; // sit clearly proud of the muzzle surface
  // shapes hang below the mouth's top edge (just under the nose), so nothing
  // rides up over the muzzle
  const at = (dx: number, dz: number, dy = 0) => new THREE.Vector3(c.x + dx, y + dy, top + dz);
  const r = w * 0.075;

  if (style === "cat") {
    // a "w" mouth: two small arcs meeting under the nose
    const half = (sign: number) =>
      curveTube(
        [
          at(sign * w * 0.03, w * 0.06, 0.002),
          at(sign * w * 0.4, -w * 0.16, 0.004),
          at(sign * w * 0.8, w * 0.06, 0.022),
        ],
        r,
      );
    const merged = mergeGeometries([half(1), half(-1)]);
    return { line: merged, hole: null, tongue: null };
  }

  if (style === "open" || style === "tongue") {
    // an open muzzle: a rounded cavity with a rim drawn around it
    const openW = w * (style === "open" ? 0.78 : 0.68);
    const openH = w * (style === "open" ? 0.6 : 0.5);
    const hole = new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    hole.rotateX(Math.PI); // dome opening toward the viewer
    hole.scale(openW, openH * 0.7, openH);
    hole.translate(c.x, y + 0.008, top - openH * 0.85);
    const rim = new THREE.TorusGeometry(1, 0.075, 8, 40);
    rim.scale(openW, openH, 1);
    rim.rotateX(Math.PI / 2);
    rim.translate(c.x, y - 0.001, top - openH * 0.85);
    let tongue: THREE.BufferGeometry | null = null;
    if (style === "tongue") {
      // a rounded tongue lolling out over the lower lip
      const t = new THREE.SphereGeometry(1, 20, 14);
      t.scale(openW * 0.62, openH * 0.5, openH * 0.86);
      t.translate(c.x, y - 0.014, top - openH * 1.35);
      tongue = t;
    }
    return { line: rim, hole, tongue };
  }

  // smile: a wide curve dipping in the middle, with a short philtrum above it
  const line = curveTube(
    [
      at(-w * 1.0, w * 0.16, 0.028),
      at(-w * 0.58, -w * 0.12, 0.007),
      at(0, -w * 0.22, 0),
      at(w * 0.58, -w * 0.12, 0.007),
      at(w * 1.0, w * 0.16, 0.028),
    ],
    r,
  );
  const stem = curveTube([at(0, w * 0.34, 0.002), at(0, -w * 0.18, 0)], r * 0.8);
  return { line: mergeGeometries([line, stem]), hole: null, tongue: null };
}

/** Minimal geometry merge (position + normal only), enough for these shapes. */
function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const pos: number[] = [];
  const norm: number[] = [];
  const idx: number[] = [];
  let offset = 0;
  for (const g of list) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const i = g.getIndex();
    for (let k = 0; k < p.count; k++) {
      pos.push(p.getX(k), p.getY(k), p.getZ(k));
      norm.push(n.getX(k), n.getY(k), n.getZ(k));
    }
    if (i) for (let k = 0; k < i.count; k++) idx.push(i.getX(k) + offset);
    else for (let k = 0; k < p.count; k++) idx.push(k + offset);
    offset += p.count;
    g.dispose();
  }
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  out.setIndex(idx);
  return out;
}

/**
 * Blush shapes. The authored patch is a round disc conformed to the cheek; a
 * shape maps each vertex's position within that disc (`u` across, `v` up, both
 * -1..1 at the rim) to a new one, so the result still hugs the face.
 * Returning null drops the vertex outside the shape (it collapses to the rim).
 */
type BlushMap = (u: number, v: number) => [number, number] | null;
const BLUSH_SHAPES: Record<string, BlushMap> = {
  round: (u, v) => [u, v],
  oval: (u, v) => [u * 0.68, v * 1.25],
  wide: (u, v) => [u * 1.3, v * 0.6],
  heart: (u, v) => {
    // squeeze the disc into a heart: wide lobes on top, a point at the bottom
    const r = Math.hypot(u, v);
    const a = Math.atan2(v, u);
    const heart = 0.62 * (1 + 0.34 * Math.sin(a) - 0.42 * Math.cos(2 * a));
    return [Math.cos(a) * r * heart * 1.5, Math.sin(a) * r * heart * 1.5 + r * 0.12];
  },
  star: (u, v) => {
    const r = Math.hypot(u, v);
    const a = Math.atan2(v, u);
    // five points: the radius pulses with the angle
    const star = 0.62 + 0.38 * Math.cos(5 * (a - Math.PI / 2));
    return [Math.cos(a) * r * star * 1.35, Math.sin(a) * r * star * 1.35];
  },
  stripes: (u, v) => {
    // three slanted bars, like a cartoon cheek flush
    const band = (v - u * 0.5 + 1) * 1.5; // 0..3 across the patch
    const inBar = band % 1 < 0.58;
    return inBar ? [u * 1.15, v * 1.15] : null;
  },
};

/**
 * Locomotion driven from outside (the meadow): legs swing from the hip by
 * `stride` × sin(phase) in diagonal pairs, the body rides `bob` (model units)
 * and the tail wags by `wag` radians. Written every frame by the world sim.
 */
export interface FoxMotion {
  phase: number;
  stride: number;
  bob: number;
  wag: number;
  /** 0 on the ground .. 1 fully airborne: legs gather into a leap. */
  air: number;
}

interface Rest {
  p: THREE.Vector3;
  s: THREE.Vector3;
  pivot: THREE.Vector3;
}
const LEGS = ["FL", "FR", "BL", "BR"] as const;
const swingE = new THREE.Euler();
const swingP = new THREE.Vector3();
const swingR = new THREE.Vector3();
/** Rotate a baked-geometry mesh about its recorded pivot, on top of the rest
 *  transform the style pass computed. */
function swing(node: THREE.Object3D | undefined, rx: number, rz: number) {
  const rest = node?.userData.rest as Rest | undefined;
  if (!node || !rest) return;
  swingE.set(rx, 0, rz);
  swingP.copy(rest.pivot).multiply(rest.s);
  swingR.copy(swingP).applyEuler(swingE);
  node.rotation.copy(swingE);
  node.position.copy(rest.p).add(swingP).sub(swingR);
}

export function FoxModel({ parts, motion }: { parts: FoxParts; motion?: RefObject<FoxMotion | null> }) {
  const { scene } = useGLTF(MODEL_URL);

  // Clone so we can mutate materials/transforms without touching the cache.
  const fox = useMemo(() => {
    const clone = scene.clone(true);
    const mats = new Map<string, THREE.MeshStandardMaterial>();
    // Parts that get their own colour slot take a private copy of the shared
    // fur material (GLTFLoader may strip the "." from node names).
    const OWN_MATERIAL: [RegExp, string][] = [
      [/^Tail\.?[0-3]$/, "tail"],
      [/^Ear\.?[LR]$/, "ear"],
      [/^Paw\.?(FL|FR|BL|BR)$/, "paw"],
    ];
    clone.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) {
        const own = OWN_MATERIAL.find(([re]) => re.test(o.name));
        const name = own ? own[1] : o.material.name;
        if (!mats.has(name)) mats.set(name, o.material.clone());
        o.material = mats.get(name)!;
      }
    });
    // Eyelids: fur-coloured caps plus a dark lash band, generated per eye and
    // reshaped per expression (geometry is rebuilt when the style changes).
    const lidMat = mats.get("orange")!.clone();
    lidMat.name = "lid";
    mats.set("lid", lidMat);
    const lashMat = mats.get("black")!.clone();
    lashMat.name = "lash";
    mats.set("lash", lashMat);
    for (const side of ["L", "R"] as const) {
      const eye = clone.getObjectByName(`EyeWhite.${side}`) ?? clone.getObjectByName(`EyeWhite${side}`);
      if (!(eye instanceof THREE.Mesh)) continue;
      eye.geometry.computeBoundingBox();
      const bb = eye.geometry.boundingBox!;
      const c = bb.getCenter(new THREE.Vector3());
      const r = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      for (const part of LID_PARTS) {
        const m = new THREE.Mesh(new THREE.BufferGeometry(), part.startsWith("Lash") ? lashMat : lidMat);
        m.name = `${part}.${side}`;
        m.userData.eye = { c, r };
        clone.add(m);
      }
    }
    // Mouth: three generated pieces (drawn line, open cavity, tongue) that are
    // rebuilt whenever the style changes. The authored Mouth mesh is hidden.
    const mouthMat = mats.get("black")!.clone();
    mouthMat.name = "mouthLine";
    mats.set("mouthLine", mouthMat);
    const holeMat = mats.get("black")!.clone();
    holeMat.name = "mouthHole";
    holeMat.color.set("#3B1418");
    mats.set("mouthHole", holeMat);
    const tongueMat = mats.get("pink")!.clone();
    tongueMat.name = "tongue";
    tongueMat.color.set("#F0808E");
    mats.set("tongue", tongueMat);
    const authoredMouth = clone.getObjectByName("Mouth");
    const muzzle = clone.getObjectByName("Muzzle");
    if (authoredMouth instanceof THREE.Mesh && muzzle instanceof THREE.Mesh) {
      authoredMouth.geometry.computeBoundingBox();
      muzzle.geometry.computeBoundingBox();
      const bb = authoredMouth.geometry.boundingBox!;
      const mz = muzzle.geometry.boundingBox!;
      const centre = bb.getCenter(new THREE.Vector3());
      // the mouth lives on the front of the muzzle, clear of the nose above it
      centre.y = mz.min.y;
      const halfW = 0.075;
      const nose = clone.getObjectByName("Nose");
      let noseBottom = bb.max.z;
      if (nose instanceof THREE.Mesh) {
        nose.geometry.computeBoundingBox();
        noseBottom = nose.geometry.boundingBox!.min.z;
      }
      for (const part of MOUTH_PARTS) {
        const mat = part === "MouthTongue" ? tongueMat : part === "MouthHole" ? holeMat : mouthMat;
        const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
        m.name = part;
        m.userData.mouth = { centre, halfW, top: Math.min(bb.max.z, noseBottom + 0.004) };
        clone.add(m);
      }
    }
    // Keep a pristine copy of each blush patch so shapes are applied from the
    // original disc rather than compounding.
    for (const side of ["L", "R"] as const) {
      const b = clone.getObjectByName(`Blush.${side}`) ?? clone.getObjectByName(`Blush${side}`);
      if (b instanceof THREE.Mesh) b.userData.base = b.geometry.clone();
    }
    // The GLB is authored z-up; stand it upright for three.js (y-up).
    clone.rotation.x = -Math.PI / 2;
    // Normalize: height 2.9 units, centered, feet on y=0 (matches the stage).
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const s = 2.9 / size.y;
    clone.scale.setScalar(s);
    const box2 = new THREE.Box3().setFromObject(clone);
    const center = box2.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box2.min.y, -center.z);
    return { clone, mats };
  }, [scene]);

  const nodes = useMemo(() => {
    const map = new Map<string, THREE.Object3D>();
    fox.clone.traverse((o) => map.set(o.name, o));
    return map;
  }, [fox]);


  // Colors
  useEffect(() => {
    const fur = findFurColor(parts.furColor);
    fox.mats.get("orange")?.color.set(fur.main);
    fox.mats.get("lid")?.color.set(fur.main);
    fox.mats.get("brown")?.color.set(fur.shade);
    fox.mats.get("tail")?.color.set(findTailColor(parts).main);
    fox.mats.get("ear")?.color.set(findEarColor(parts).main);
    fox.mats.get("paw")?.color.set(findPawColor(parts));
    const blush = findBlushColor(parts.blushColor);
    if (blush) fox.mats.get("pink")?.color.set(blush);
    fox.mats.get("cream")?.color.set(findBellyColor(parts.bellyColor).color);
    const iris = fox.mats.get("iris");
    if (iris) {
      // flat iris reads as a black blob next to the pupil; lift it a little
      iris.color.set(findEyeColor(parts.eyeColor).color);
      iris.emissive.copy(iris.color).multiplyScalar(0.35);
    }
  }, [fox, parts]);

  // Part styles → node transforms/visibility.
  // Mesh positions are baked into the geometry (all node transforms are
  // empty), so every scale/rotation must pivot around the part's own anchor,
  // not the model origin. Parts that were split off one sculpt (belly from
  // body, muzzle from head, inner ear from ear…) share their parent's anchor
  // so they keep moving as one piece.
  useEffect(() => {
    // GLTFLoader sanitizes node names ("Tail.0" → "Tail0"); try both forms.
    const n = (name: string) =>
      nodes.get(name) ?? nodes.get(name.replace(/[^\w-]/g, ""));

    type ZMode = "center" | "min" | "max";
    const anchorOf = (mesh: THREE.Mesh, zMode: ZMode) => {
      const key = `anchor-${zMode}`;
      if (!mesh.userData[key]) {
        mesh.geometry.computeBoundingBox();
        const bb = mesh.geometry.boundingBox!;
        const c = bb.getCenter(new THREE.Vector3());
        if (zMode === "min") c.z = bb.min.z;
        if (zMode === "max") c.z = bb.max.z;
        mesh.userData[key] = c;
      }
      return mesh.userData[key] as THREE.Vector3;
    };
    const anchor = (name: string, zMode: ZMode) => {
      const m = n(name);
      return m instanceof THREE.Mesh ? anchorOf(m, zMode) : undefined;
    };

    /** Scale a baked-geometry mesh around an anchor (its own by default). */
    const setScale = (
      node: THREE.Object3D | undefined,
      [sx, sy, sz]: [number, number, number],
      zMode: ZMode = "center",
      anchor?: THREE.Vector3,
      lift = 0,
    ) => {
      if (!(node instanceof THREE.Mesh)) return;
      const a = anchor ?? anchorOf(node, zMode);
      node.rotation.set(0, 0, 0);
      node.scale.set(sx, sy, sz);
      node.position.set(a.x * (1 - sx), a.y * (1 - sy), a.z * (1 - sz) + lift);
    };
    const setScaleAll = (
      names: string[],
      s: [number, number, number],
      zMode: ZMode,
      a?: THREE.Vector3,
      lift = 0,
    ) => names.forEach((name) => setScale(n(name), s, zMode, a, lift));
    /** Scale by `inner` around the part's own anchor, then by `outer` around a
     *  parent anchor (eye style inside a reshaped head, say). */
    const setScaleComposed = (
      node: THREE.Object3D | undefined,
      outer: [number, number, number],
      outerA: THREE.Vector3 | undefined,
      inner: [number, number, number],
      innerA: THREE.Vector3 | undefined,
      lift = 0,
    ) => {
      if (!(node instanceof THREE.Mesh)) return;
      const ai = innerA ?? anchorOf(node, "center");
      const ao = outerA ?? ai;
      node.rotation.set(0, 0, 0);
      node.scale.set(outer[0] * inner[0], outer[1] * inner[1], outer[2] * inner[2]);
      node.position.set(
        outer[0] * (1 - inner[0]) * ai.x + (1 - outer[0]) * ao.x,
        outer[1] * (1 - inner[1]) * ai.y + (1 - outer[1]) * ao.y,
        outer[2] * (1 - inner[2]) * ai.z + (1 - outer[2]) * ao.z + lift,
      );
    };

    /** Tilt a baked-geometry mesh sideways (about the length axis) around an anchor. */
    const setTilt = (
      node: THREE.Object3D | undefined,
      angle: number,
      a?: THREE.Vector3,
      lift = 0,
    ) => {
      if (!(node instanceof THREE.Mesh)) return;
      const base = a ?? anchorOf(node, "min");
      node.scale.set(1, 1, 1);
      node.rotation.set(0, angle, 0);
      const rotated = base.clone().applyEuler(node.rotation);
      node.position.copy(base.clone().sub(rotated));
      node.position.z += lift;
    };

    // Local axes of this model: x = fox's left-right, y = head-to-tail length
    // (face looks toward -y = the camera), z = height.
    // Bold scales — subtle ones read as "nothing happened".

    // body shape (anchored at the ground so feet stay planted); the cream
    // belly and chest layers ride along with it
    const bodyA = anchor("Body", "min");
    const bodyGroup = ["Body", "Belly", "Chest"];
    const bodyScale: [number, number, number] =
      parts.body === "chunky" ? [1.55, 1.1, 1.3]
      : parts.body === "tall" ? [0.85, 0.9, 1.6]
      : parts.body === "bean" ? [0.9, 0.95, 1.35]
      : [1, 1, 1];
    setScaleAll(bodyGroup, bodyScale, "min", bodyA);
    // the body grows up from its belly line, so the head rides up with its back
    const bodyMesh = n("Body");
    const bodyHeight =
      bodyMesh instanceof THREE.Mesh
        ? anchorOf(bodyMesh, "max").z - anchorOf(bodyMesh, "min").z
        : 0;
    const lift = (bodyScale[2] - 1) * bodyHeight;

    // head shape: the whole face rig scales around the skull's center
    const headA = anchor("Head", "center");
    const headGroup = [
      "Head", "Muzzle", "Blush.L", "Blush.R", "Brow.L", "Brow.R",
      "EyeWhite.L", "EyeWhite.R", "Iris.L", "Iris.R", "Pupil.L", "Pupil.R",
      "EyeShine.L", "EyeShine.R", "Eyelid.L", "Eyelid.R", "Nose", "Mouth", "HairTuft",
      "MouthLine", "MouthHole", "MouthTongue",
    ];
    const headScale: [number, number, number] =
      parts.head === "chubby" ? [1.3, 1.05, 1.0]
      : parts.head === "heart" ? [1.2, 1, 1.2]
      : parts.head === "wedge" ? [0.95, 1.15, 0.95]
      : [1, 1, 1];
    setScaleAll(headGroup, headScale, "center", headA, lift);

    // ears (anchored at their base so they stay attached)
    for (const side of ["L", "R"] as const) {
      const earA = anchor(`Ear.${side}`, "min");
      const earGroup = [`Ear.${side}`, `InnerEar.${side}`, `EarTip.${side}`];
      const dir = side === "L" ? 1 : -1;
      if (parts.ears === "big") setScaleAll(earGroup, [1.35, 1.25, 1.75], "min", earA, lift);
      else if (parts.ears === "round") setScaleAll(earGroup, [1.45, 1.2, 0.5], "min", earA, lift);
      else if (parts.ears === "folded")
        earGroup.forEach((name) => setTilt(n(name), dir * 0.95, earA, lift));
      else setScaleAll(earGroup, [1, 1, 1], "min", earA, lift);
    }

    // legs: long = the dark socks and the leg bands stretch up into the body
    for (const leg of ["FL", "FR", "BL", "BR"]) {
      const l = n(`Leg.${leg}`);
      const p = n(`Paw.${leg}`);
      if (parts.legs === "long") {
        setScale(l, [0.85, 0.85, 3.2], "min");
        setScale(p, [0.85, 0.85, 1.7], "min");
      } else if (parts.legs === "socks") {
        setScale(l, [1, 1, 1]);
        setScale(p, [1.35, 1.35, 1.6], "min"); // bigger paw "boots"
      } else {
        setScale(l, [1, 1, 1]);
        setScale(p, [1, 1, 1]);
      }
      // the gait swings leg and paw together from the top of the leg
      const hip = l instanceof THREE.Mesh ? anchorOf(l, "max") : undefined;
      for (const node of [l, p]) {
        if (node && hip) node.userData.rest = { p: node.position.clone(), s: node.scale.clone(), pivot: hip };
      }
    }

    // tail: 5 segments Tail.0..4 (4 is the pale tip). Styles pivot around the
    // tail base so the whole tail reshapes as one piece; the authored tail
    // already sweeps low with an upturned tip (the "bushy" look).
    const tailBase = anchor("Tail.0", "min");
    const segs = [0, 1, 2, 3, 4].map((i) => n(`Tail.${i}`));
    segs.forEach((s, i) => {
      if (!s) return;
      s.visible = true;
      if (parts.tail === "stub") {
        s.visible = i === 0;
        setScale(s, [1.1, 1.1, 1], "min");
      } else if (parts.tail === "thin")
        setScale(s, [0.5, 0.75, 0.75], "min", tailBase);
      else if (parts.tail === "curl")
        setScale(s, [1, 0.92, 1.35], "min", tailBase); // lifts the sweep higher
      else setScale(s, [1.25, 1.08, 1], "min", tailBase); // bushy: plumper
      if (tailBase) s.userData.rest = { p: s.position.clone(), s: s.scale.clone(), pivot: tailBase };
    });

    // blush patches: reshape in the cheek plane, hidden when the fox wears none
    const showBlush = findBlushColor(parts.blushColor) !== "";
    const map = BLUSH_SHAPES[parts.blush] ?? BLUSH_SHAPES.round;
    for (const side of ["L", "R"] as const) {
      const b = n(`Blush.${side}`);
      if (!(b instanceof THREE.Mesh)) continue;
      b.visible = showBlush;
      const base = b.userData.base as THREE.BufferGeometry | undefined;
      if (!base) continue;
      const src = base.getAttribute("position");
      const geo = base.clone();
      const pos = geo.getAttribute("position") as THREE.BufferAttribute;
      // the patch's own frame: x across the face, z up, y into the cheek
      base.computeBoundingBox();
      const bb = base.boundingBox!;
      const c = bb.getCenter(new THREE.Vector3());
      const rx = Math.max((bb.max.x - bb.min.x) / 2, 1e-6);
      const rz = Math.max((bb.max.z - bb.min.z) / 2, 1e-6);
      for (let i = 0; i < pos.count; i++) {
        const u = (src.getX(i) - c.x) / rx;
        const v = (src.getZ(i) - c.z) / rz;
        const out = map(u, v);
        if (!out) {
          // collapse dropped vertices onto the centre so they leave no face
          pos.setX(i, c.x);
          pos.setZ(i, c.z);
          continue;
        }
        pos.setX(i, c.x + out[0] * rx);
        pos.setZ(i, c.z + out[1] * rz);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      b.geometry.dispose();
      b.geometry = geo;
      delete b.userData["anchor-center"];
      delete b.userData["anchor-min"];
      delete b.userData["anchor-max"];
    }

    // fur: fluffy extras
    const fluffy = parts.fur === "fluffy";
    apply(n("Chest"), (c) => (c.visible = fluffy));
    apply(n("HairTuft"), (c) => (c.visible = fluffy && parts.hat !== "party" && parts.hat !== "tophat"));

    // eyes: reshape the lid caps per expression, then scale the whole stack
    // with the head shape (and any expression size) around the eye centre
    for (const side of ["L", "R"] as const) {
      const ex = expressionFor(parts.eyes, side);
      const sign = side === "L" ? 1 : -1;
      const eyeA = anchor(`EyeWhite.${side}`, "center");
      const top = n(`LidTop.${side}`);
      const bot = n(`LidBot.${side}`);
      const lashTop = n(`LashTop.${side}`);
      const lashBot = n(`LashBot.${side}`);
      const eyeInfo = top instanceof THREE.Mesh ? (top.userData.eye as { c: THREE.Vector3; r: THREE.Vector3 } | undefined) : undefined;
      if (eyeInfo) {
        const { c, r } = eyeInfo;
        const tilt = sign * ex.tilt;
        const topLen = ex.top * Math.PI;
        const botLen = ex.bottom * Math.PI;
        const reshape = (node: THREE.Object3D | undefined, geo: THREE.BufferGeometry, visible: boolean) => {
          if (!(node instanceof THREE.Mesh)) return;
          node.geometry.dispose();
          node.geometry = geo;
          node.visible = visible;
          delete node.userData["anchor-center"];
          delete node.userData["anchor-min"];
          delete node.userData["anchor-max"];
        };
        const closed = ex.top >= 0.99;
        if (closed) {
          // one cap covers the whole eye; the seam is a tilted ring so it bows
          reshape(top, capGeometry(c, r, 0, Math.PI, tilt, 0, 1.06), true);
          reshape(lashTop, capGeometry(c, r, Math.PI / 2 - 0.06 + ex.seamDrop, 0.12, tilt, ex.seam, 1.075), true);
          reshape(bot, new THREE.BufferGeometry(), false);
          reshape(lashBot, new THREE.BufferGeometry(), false);
        } else {
          reshape(top, capGeometry(c, r, 0, topLen, tilt, ex.topLean, 1.06), ex.top > 0.01);
          reshape(lashTop, capGeometry(c, r, Math.max(0, topLen - 0.08), 0.11, tilt, ex.topLean, 1.075), ex.top > 0.01);
          reshape(bot, capGeometry(c, r, Math.PI - botLen, botLen, tilt, ex.bottomLean, 1.06), ex.bottom > 0.01);
          reshape(lashBot, capGeometry(c, r, Math.PI - botLen - 0.03, 0.09, tilt, ex.bottomLean, 1.075), ex.bottom > 0.02);
        }
      }
      const stack = [
        `EyeWhite.${side}`, `Iris.${side}`,
        `LidTop.${side}`, `LidBot.${side}`, `LashTop.${side}`, `LashBot.${side}`,
      ];
      stack.forEach((name) => setScaleComposed(n(name), headScale, headA, ex.scale, eyeA, lift));
      const shine = n(`EyeShine.${side}`);
      if (shine instanceof THREE.Mesh) {
        // highlights grow about their own centre so they stay on the eye
        const shineA = anchorOf(shine, "center");
        const k = ex.shineScale;
        setScaleComposed(shine, headScale, headA, [k, k, k], shineA, lift);
        const off = shineA.clone().sub(eyeA ?? shineA);
        shine.position.x += off.x * (ex.scale[0] - 1);
        shine.position.y += off.y * (ex.scale[1] - 1);
        shine.position.z += off.z * (ex.scale[2] - 1);
      }
      setScaleComposed(
        n(`Pupil.${side}`),
        headScale,
        headA,
        [ex.scale[0] * ex.pupil, ex.scale[1], ex.scale[2] * ex.pupil],
        eyeA,
        lift,
      );
      apply(n(`Eyelid.${side}`), (e) => (e.visible = false)); // replaced by the lash bands
      const open = ex.top < 0.99;
      apply(n(`EyeWhite.${side}`), (e) => (e.visible = open));
      apply(n(`Iris.${side}`), (e) => (e.visible = open));
      apply(n(`Pupil.${side}`), (e) => (e.visible = open));
      apply(n(`EyeShine.${side}`), (e) => (e.visible = open && ex.shine));

      // brows: rotate about their own centre (after the head-shape scale) and lift
      const brow = n(`Brow.${side}`);
      if (brow instanceof THREE.Mesh) {
        const a = anchorOf(brow, "center");
        const rot = new THREE.Euler(0, sign * ex.browInner, 0);
        const sa = a.clone().multiply(brow.scale);
        brow.rotation.copy(rot);
        brow.position.add(sa).sub(sa.clone().applyEuler(rot));
        brow.position.z += ex.browLift;
      }
    }

    // nose
    // mouth: rebuild the drawn line / open cavity / tongue for this style
    const mouthHost = n("MouthLine");
    const info =
      mouthHost instanceof THREE.Mesh
        ? (mouthHost.userData.mouth as { centre: THREE.Vector3; halfW: number; top: number } | undefined)
        : undefined;
    if (info) {
      const geo = buildMouth(parts.mouth, info.centre, info.halfW, info.top);
      const put = (name: string, g: THREE.BufferGeometry | null) => {
        const mesh = n(name);
        if (!(mesh instanceof THREE.Mesh)) return;
        mesh.geometry.dispose();
        mesh.geometry = g ?? new THREE.BufferGeometry();
        mesh.visible = g !== null;
        delete mesh.userData["anchor-center"];
        delete mesh.userData["anchor-min"];
        delete mesh.userData["anchor-max"];
        setScaleComposed(mesh, headScale, headA, [1, 1, 1], anchorOf(mesh, "center"), lift);
      };
      put("MouthHole", geo.hole);
      put("MouthTongue", geo.tongue);
      put("MouthLine", geo.line);
      apply(n("Mouth"), (m) => (m.visible = false));
    }

    const noseScale: [number, number, number] =
      parts.nose === "big" ? [1.9, 1.4, 1.8]
      : parts.nose === "triangle" ? [1.45, 1, 1.6]
      : parts.nose === "heart" ? [1.7, 1.2, 1.1]
      : [1, 1, 1];
    setScaleComposed(n("Nose"), headScale, headA, noseScale, anchor("Nose", "center"), lift);
  }, [nodes, parts]);

  useEffect(() => attachAccessories(nodes, parts), [nodes, parts]);

  // idle motion + part-change pop
  const whole = useRef<THREE.Group>(null);
  const popT = useRef(1);
  const sig = `${parts.body}|${parts.head}|${parts.ears}|${parts.legs}|${parts.tail}|${parts.fur}|${parts.eyes}|${parts.nose}|${parts.mouth}|${parts.hat}|${parts.neckwear}|${parts.bodyAccessory}`;
  const prevSig = useRef(sig);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (prevSig.current !== sig) {
      prevSig.current = sig;
      popT.current = 0;
    }
    const g = whole.current;
    if (!g) return;

    let pop = 1;
    if (popT.current < 1.2) {
      popT.current += delta * 2.2;
      const x = Math.max(popT.current, 0);
      pop = 1 - 0.25 * Math.exp(-9 * x) + 0.18 * Math.exp(-6 * x) * Math.sin(14 * x);
    }
    g.scale.set(pop * (1 - 0.008 * Math.sin(t * 2.1)), pop * (1 + 0.015 * Math.sin(t * 2.1)), pop);
    // (head geometry is baked, so no per-node head wobble — rotating the Head
    // node would swing it around the model origin)

    // world gait: diagonal leg pairs trot, tail wags from its root
    const m = motion?.current;
    if (!m) return;
    const node = (name: string) => nodes.get(name) ?? nodes.get(name.replace(/[^\w-]/g, ""));
    g.position.y = m.bob;
    for (const leg of LEGS) {
      const dir = leg === "FL" || leg === "BR" ? 1 : -1;
      const trot = dir * Math.sin(m.phase) * 0.62 * m.stride;
      // leap: front legs reach forward (-y is the nose), hind legs trail back
      const leap = leg.startsWith("F") ? -0.7 : 0.6;
      const ang = trot * (1 - m.air) + leap * m.air;
      swing(node(`Leg.${leg}`), ang, 0);
      swing(node(`Paw.${leg}`), ang, 0);
    }
    for (let i = 0; i < 5; i++) swing(node(`Tail.${i}`), 0, m.wag * (0.55 + i * 0.12));
  });

  return (
    <group ref={whole}>
      <primitive object={fox.clone} />
    </group>
  );
}

useGLTF.preload(MODEL_URL);
