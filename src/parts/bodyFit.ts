import * as THREE from "three";
import type { FoxParts } from "./parts";
import { shapeTail } from "./tailShape";

export const BODY_SCALE: Record<string, [number, number, number]> = {
  round: [1, 1, 1], bean: [0.93, 0.98, 1.12], chunky: [1.25, 1.06, 1.12], tall: [0.88, 0.94, 1.3],
};
const smooth = (a: number, b: number, v: number) => { const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function bodyPoint(point: THREE.Vector3, parts: Pick<FoxParts, "body" | "legs">): THREE.Vector3 {
  let { x, y, z } = point;
  if (parts.legs === "long") z += Math.max(0, Math.min(z - 0.07, 0.16)) * 0.65;
  if (parts.legs === "socks") {
    const w = 1 - smooth(0.11, 0.23, z);
    const cx = x < 0 ? -0.104 : 0.104;
    const cy = y < 0.06 ? -0.14 : 0.25;
    x = cx + (x - cx) * (1 + 0.2 * w);
    y = cy + (y - cy) * (1 + 0.16 * w);
    z += Math.min(z, 0.15) * 0.12 * (1 - smooth(0.15, 0.23, z));
  }
  const [sx, sy, sz] = BODY_SCALE[parts.body] ?? BODY_SCALE.round;
  return new THREE.Vector3(x * sx, 0.085 + (y - 0.085) * sy, z * sz);
}

/** Adjacent material regions use exactly the same deformation. The root stays
 * attached to the body for every style; changing a tail never drops its tip. */
export function tailPoint(point: THREE.Vector3, parts: FoxParts): THREE.Vector3 {
  const root = new THREE.Vector3(0.07, 0.375, 0.30);
  const base = bodyPoint(point, parts);
  const anchor = bodyPoint(root, parts);
  const full = shapeTail(point.clone().sub(root), parts.tail).add(anchor);
  // Blend outside the original body/tail seam, including its irregular edge.
  return base.lerp(full, smooth(0.395, 0.50, point.y));
}

export function deformMesh(mesh: THREE.Mesh, map: (p: THREE.Vector3) => THREE.Vector3) {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
  const normals = geometry.getAttribute("normal") as THREE.BufferAttribute;
  if (!mesh.userData.fitBase) mesh.userData.fitBase = { positions: positions.clone(), normals: normals.clone() };
  const source = mesh.userData.fitBase as { positions: THREE.BufferAttribute; normals: THREE.BufferAttribute };
  const p = new THREE.Vector3(), normal = new THREE.Vector3(), tangent = new THREE.Vector3(), second = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(source.positions, i);
    const q = map(p);
    positions.setXYZ(i, q.x, q.y, q.z);
    // Transform the original smooth normal using two local surface tangents.
    normal.fromBufferAttribute(source.normals, i);
    tangent.set(Math.abs(normal.y) < 0.9 ? 0 : 1, Math.abs(normal.y) < 0.9 ? 1 : 0, 0).cross(normal).normalize();
    second.crossVectors(normal, tangent);
    const a = map(p.clone().addScaledVector(tangent, 0.0001)).sub(q);
    const b = map(p.clone().addScaledVector(second, 0.0001)).sub(q);
    normal.crossVectors(a, b).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  positions.needsUpdate = normals.needsUpdate = true;
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  for (const key of ["anchor-center", "anchor-min", "anchor-max"]) delete mesh.userData[key];
}

export function fitBody(nodes: Map<string, THREE.Object3D>, parts: FoxParts) {
  for (const [name, node] of nodes) {
    if (!(node instanceof THREE.Mesh)) continue;
    if (/^(Body|Belly|Chest|Leg\.?[FB][LR]|Paw\.?[FB][LR]|TailPuff)$/.test(name)) deformMesh(node, p => bodyPoint(p, parts));
    if (/^Tail\.?[0-4]$/.test(name)) deformMesh(node, p => tailPoint(p, parts));
  }
}

export function headOffset(parts: Pick<FoxParts, "body" | "legs">) {
  const neck = new THREE.Vector3(0, -0.18, 0.54);
  return bodyPoint(neck, parts).sub(neck);
}
