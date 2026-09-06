import { useEffect, useMemo, useRef } from "react";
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
} from "./parts";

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

export function FoxModel({ parts }: { parts: FoxParts }) {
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
    fox.mats.get("brown")?.color.set(fur.shade);
    fox.mats.get("tail")?.color.set(findTailColor(parts).main);
    fox.mats.get("ear")?.color.set(findEarColor(parts).main);
    fox.mats.get("paw")?.color.set(findPawColor(parts));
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
    });

    // fur: fluffy extras
    const fluffy = parts.fur === "fluffy";
    apply(n("Chest"), (c) => (c.visible = fluffy));
    apply(n("HairTuft"), (c) => (c.visible = fluffy));

    // eyes: squash the whole eye stack for lids, grow it for sparkle
    for (const side of ["L", "R"]) {
      const eyeA = anchor(`EyeWhite.${side}`, "center");
      const stack = [`EyeWhite.${side}`, `Iris.${side}`, `Pupil.${side}`, `Eyelid.${side}`, `EyeShine.${side}`];
      const shine = n(`EyeShine.${side}`);
      const pupil = n(`Pupil.${side}`);
      const eyeScale: [number, number, number] =
        parts.eyes === "sleepy" ? [1, 1, 0.45]
        : parts.eyes === "happy" ? [1, 1, 0.2]
        : parts.eyes === "sparkle" ? [1.35, 1.1, 1.35]
        : [1, 1, 1];
      stack.forEach((name) => setScaleComposed(n(name), headScale, headA, eyeScale, eyeA, lift));
      if (shine) shine.visible = parts.eyes === "round" || parts.eyes === "sparkle";
      if (pupil) pupil.visible = parts.eyes !== "happy";
    }

    // nose
    const noseScale: [number, number, number] =
      parts.nose === "big" ? [1.9, 1.4, 1.8]
      : parts.nose === "triangle" ? [1.45, 1, 1.6]
      : parts.nose === "heart" ? [1.7, 1.2, 1.1]
      : [1, 1, 1];
    setScaleComposed(n("Nose"), headScale, headA, noseScale, anchor("Nose", "center"), lift);
  }, [nodes, parts]);

  // idle motion + part-change pop
  const whole = useRef<THREE.Group>(null);
  const popT = useRef(1);
  const sig = `${parts.body}|${parts.head}|${parts.ears}|${parts.legs}|${parts.tail}|${parts.fur}|${parts.eyes}|${parts.nose}|${parts.mouth}`;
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
  });

  return (
    <group ref={whole}>
      <primitive object={fox.clone} />
    </group>
  );
}

useGLTF.preload(MODEL_URL);
