import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  type FoxParts,
  findFurColor,
  findBellyColor,
  findEyeColor,
} from "./parts";

const MODEL_URL = "/models/cartoon_fox.glb";

/**
 * The GLB fox (authored in Downloads, copied to public/models). All parts are
 * named nodes; the builder config drives per-node visibility/scale and
 * material colors. Material names: orange (fur), cream (belly/muzzle),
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
    clone.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) {
        const name = o.material.name;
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
    fox.mats.get("cream")?.color.set(findBellyColor(parts.bellyColor).color);
    fox.mats.get("iris")?.color.set(findEyeColor(parts.eyeColor).color);
  }, [fox, parts.furColor, parts.bellyColor, parts.eyeColor]);

  // Part styles → node transforms/visibility.
  // Mesh positions are baked into the geometry (all node transforms are
  // empty), so every scale/rotation must pivot around the part's own anchor,
  // not the model origin.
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

    /** Scale a baked-geometry mesh around an anchor (its own by default). */
    const setScale = (
      node: THREE.Object3D | undefined,
      [sx, sy, sz]: [number, number, number],
      zMode: ZMode = "center",
      anchor?: THREE.Vector3,
    ) => {
      if (!(node instanceof THREE.Mesh)) return;
      const a = anchor ?? anchorOf(node, zMode);
      node.rotation.set(0, 0, 0);
      node.scale.set(sx, sy, sz);
      node.position.set(a.x * (1 - sx), a.y * (1 - sy), a.z * (1 - sz));
    };

    /** Tilt a baked-geometry mesh sideways (about the length axis) around its base. */
    const setTilt = (node: THREE.Object3D | undefined, angle: number) => {
      if (!(node instanceof THREE.Mesh)) return;
      const a = anchorOf(node, "min");
      node.scale.set(1, 1, 1);
      node.rotation.set(angle, 0, 0);
      const rotated = a.clone().applyEuler(node.rotation);
      node.position.copy(a.clone().sub(rotated));
    };

    // Local axes of this model: x = head-to-tail length (head at -x),
    // y = fox's left-right (face looks toward -y ≈ the camera), z = height.
    // Bold scales — subtle ones read as "nothing happened".

    // body shape (anchored at the ground so feet stay planted)
    const body = n("Body");
    if (parts.body === "chunky") setScale(body, [1.1, 1.55, 1.3], "min");
    else if (parts.body === "tall") setScale(body, [0.9, 0.85, 1.6], "min");
    else if (parts.body === "bean") setScale(body, [0.95, 0.9, 1.35], "min");
    else setScale(body, [1, 1, 1]);

    // head shape (face plane is x-z, snout depth is y)
    const head = n("Head");
    if (parts.head === "chubby") setScale(head, [1.4, 1.1, 1.05]);
    else if (parts.head === "heart") setScale(head, [1.25, 1, 1.25]);
    else if (parts.head === "wedge") setScale(head, [1.0, 1.4, 0.9]);
    else setScale(head, [1, 1, 1]);

    // ears (anchored at their base so they stay attached)
    for (const side of ["L", "R"] as const) {
      const ear = n(`Ear.${side}`);
      const inner = n(`InnerEar.${side}`);
      const dir = side === "L" ? 1 : -1;
      if (parts.ears === "big") {
        setScale(ear, [1.25, 1.35, 1.75], "min");
        setScale(inner, [1.25, 1.35, 1.75], "min");
      } else if (parts.ears === "round") {
        setScale(ear, [1.2, 1.45, 0.5], "min");
        setScale(inner, [1.2, 1.45, 0.5], "min");
      } else if (parts.ears === "folded") {
        setTilt(ear, dir * 0.95);
        setTilt(inner, dir * 0.95);
      } else {
        setScale(ear, [1, 1, 1]);
        setScale(inner, [1, 1, 1]);
      }
    }

    // legs: long = slimmer, much taller (grows into the body, feet planted)
    for (const leg of ["FL", "FR", "BL", "BR"]) {
      const l = n(`Leg.${leg}`);
      if (parts.legs === "long") setScale(l, [0.8, 0.8, 1.7], "min");
      else setScale(l, [1, 1, 1]);
    }
    // socks: bigger cream paw "boots"
    for (const paw of ["FL", "FR", "BL", "BR"]) {
      const p = n(`Paw.${paw}`);
      if (parts.legs === "socks") setScale(p, [1.45, 1.45, 1.7], "min");
      else setScale(p, [1, 1, 1]);
    }

    // tail: 5 segments Tail.0..4 (4 is the pale tip). Styles pivot around the
    // tail base so the whole tail flattens/shrinks as one piece; the authored
    // tail curls high, so everything but "curl" takes the curl down.
    const tail0 = n("Tail.0");
    const tailBase =
      tail0 instanceof THREE.Mesh ? anchorOf(tail0, "min") : undefined;
    const segs = [0, 1, 2, 3, 4].map((i) => n(`Tail.${i}`));
    segs.forEach((s, i) => {
      if (!s) return;
      s.visible = true;
      if (parts.tail === "stub") {
        s.visible = i === 0;
        setScale(s, [1.1, 1.1, 1], "min");
      } else if (parts.tail === "thin")
        setScale(s, [0.65, 0.45, 0.4], "min", tailBase);
      else if (parts.tail === "curl") setScale(s, [1, 1, 1]);
      else setScale(s, [1.15, 1.6, 0.42], "min", tailBase); // bushy: fuller, much less curl
    });

    // fur: fluffy extras
    const fluffy = parts.fur === "fluffy";
    apply(n("Chest"), (c) => (c.visible = fluffy));
    apply(n("HairTuft"), (c) => (c.visible = fluffy));
    apply(n("Cheek.L"), (c) => (c.visible = fluffy));
    apply(n("Cheek.R"), (c) => (c.visible = fluffy));

    // eyes: squash the whole eye stack for lids, grow it for sparkle
    for (const side of ["L", "R"]) {
      const stack = [`EyeWhite.${side}`, `Iris.${side}`, `Pupil.${side}`].map(n);
      const shine = n(`EyeShine.${side}`);
      const pupil = n(`Pupil.${side}`);
      if (parts.eyes === "sleepy") stack.forEach((s) => setScale(s, [1, 1, 0.45]));
      else if (parts.eyes === "happy") stack.forEach((s) => setScale(s, [1, 1, 0.2]));
      else if (parts.eyes === "sparkle") stack.forEach((s) => setScale(s, [1.35, 1.1, 1.35]));
      else stack.forEach((s) => setScale(s, [1, 1, 1]));
      if (shine) shine.visible = parts.eyes === "round" || parts.eyes === "sparkle";
      if (pupil) pupil.visible = parts.eyes !== "happy";
    }

    // nose
    const nose = n("Nose");
    if (parts.nose === "big") setScale(nose, [1.9, 1.4, 1.8]);
    else if (parts.nose === "triangle") setScale(nose, [1.45, 1, 1.6]);
    else if (parts.nose === "heart") setScale(nose, [1.7, 1.2, 1.1]);
    else setScale(nose, [1, 1, 1]);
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
