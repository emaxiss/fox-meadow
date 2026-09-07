import * as THREE from "three";

/** Fade motion out before the original sculpt's cut lines. Shared material
 * boundaries get the same weight, including the irregular ankle boundary. */
export function poseWeight(point: THREE.Vector3, tail: boolean) {
  if (tail) return THREE.MathUtils.smoothstep(point.y, 0.39, 0.51);
  return (1 - THREE.MathUtils.smoothstep(point.z, 0.155, 0.195))
    * THREE.MathUtils.smoothstep(Math.abs(point.x), 0.015, 0.045);
}

interface Pose {
  positions: THREE.BufferAttribute;
  normals: THREE.BufferAttribute;
  weights: Float32Array;
  pivot: THREE.Vector3;
  angle?: number;
}

export function preparePose(mesh: THREE.Mesh, pivot: THREE.Vector3, tail = false) {
  const positions = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const normals = mesh.geometry.getAttribute("normal") as THREE.BufferAttribute;
  const source = mesh.userData.fitBase.positions as THREE.BufferAttribute;
  const point = new THREE.Vector3();
  const weights = Float32Array.from({ length: positions.count }, (_, i) => poseWeight(point.fromBufferAttribute(source, i), tail));
  mesh.userData.pose = { positions: positions.clone(), normals: normals.clone(), weights, pivot: pivot.clone() } satisfies Pose;
  // Poses exceed the rest bounds; the complete fox remains tiny in the scene.
  mesh.frustumCulled = false;
}

export function bendPart(node: THREE.Object3D | undefined, angle: number, tail = false) {
  if (!(node instanceof THREE.Mesh)) return;
  const pose = node.userData.pose as Pose | undefined;
  if (!pose || pose.angle === angle) return;
  const p = node.geometry.getAttribute("position"), n = node.geometry.getAttribute("normal");
  const a = tail ? 0 : 1, b = tail ? 1 : 2;
  const pivotA = pose.pivot.getComponent(a), pivotB = pose.pivot.getComponent(b);
  for (let i = 0; i < p.count; i++) {
    const theta = angle * pose.weights[i], c = Math.cos(theta), s = Math.sin(theta);
    const u = pose.positions.getComponent(i, a) - pivotA, v = pose.positions.getComponent(i, b) - pivotB;
    p.setComponent(i, a, pivotA + c * u - s * v);
    p.setComponent(i, b, pivotB + s * u + c * v);
    const nu = pose.normals.getComponent(i, a), nv = pose.normals.getComponent(i, b);
    n.setComponent(i, a, c * nu - s * nv); n.setComponent(i, b, s * nu + c * nv);
  }
  p.needsUpdate = n.needsUpdate = true;
  pose.angle = angle;
}
