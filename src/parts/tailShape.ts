import * as THREE from "three";

/**
 * Reshapes a point of the long tail (the model's local frame: +y back, +z up,
 * origin at the tail root) per tail style, so the styles read as different
 * tails rather than the same brush at different sizes:
 *
 * - bushy: the sculpt, a touch fuller through the middle
 * - thin (wispy): a long skinny whip with a wave and a drooping tip
 * - curl (curly): coiled into a tight spiral that rolls up over the rump
 *
 * Each style is a spine curve plus a thickness; a vertex is carried to the
 * same distance along the new spine with its cross-section turned to match.
 * The root (distance 0) never moves, so the tail stays attached.
 */
export const TAIL_ALONG = new THREE.Vector3(0.17, 0.245, 0.13).normalize();
/** Root-to-tip length of the sculpted tail along TAIL_ALONG. */
export const TAIL_LENGTH = 0.33;

type Spine = (t: number) => THREE.Vector3;

const X = new THREE.Vector3(1, 0, 0);

/** The curly spine: a coil in the back/up plane, tightening toward the tip. */
function curlSpine(t: number): THREE.Vector3 {
  const centre = new THREE.Vector3(0, 0.05, 0.15);
  const r0 = centre.length();
  const r = r0 * (1 - 0.5 * t);
  // starts pointing from the centre down to the root, then rolls back, up and over
  const start = Math.atan2(-centre.y, -centre.z);
  const a = start + t * 4.3;
  return new THREE.Vector3(centre.x + 0.02 * t, centre.y + r * Math.sin(a), centre.z + r * Math.cos(a));
}

/** The wispy spine: straight and a third longer, with an S-wave and a droop. */
function wispSpine(t: number): THREE.Vector3 {
  const p = TAIL_ALONG.clone().multiplyScalar(t * TAIL_LENGTH * 1.35);
  p.z += 0.05 * Math.sin(t * Math.PI * 2) - 0.12 * t * t;
  p.x += 0.03 * Math.sin(t * Math.PI);
  return p;
}

function follow(local: THREE.Vector3, spine: Spine, thickness: (t: number) => number): THREE.Vector3 {
  const s = Math.max(0, local.dot(TAIL_ALONG));
  const radial = local.clone().addScaledVector(TAIL_ALONG, -s);
  const t = Math.min(1, s / TAIL_LENGTH);
  const beyond = s - t * TAIL_LENGTH;
  const e = 0.01;
  const tangent = spine(Math.min(1, t + e)).sub(spine(Math.max(0, t - e))).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(TAIL_ALONG, tangent);
  return spine(t)
    .add(radial.applyQuaternion(turn).multiplyScalar(thickness(t)))
    .addScaledVector(tangent, beyond);
}

export function shapeTail(local: THREE.Vector3, style: string): THREE.Vector3 {
  if (style === "thin") return follow(local, wispSpine, (t) => 0.4 * (1 - 0.5 * t));
  if (style === "curl") return follow(local, curlSpine, (t) => 0.9 * (1 - 0.35 * t));
  const s = Math.max(0, local.dot(TAIL_ALONG));
  const t = Math.min(1, s / TAIL_LENGTH);
  const radial = local.clone().addScaledVector(TAIL_ALONG, -s);
  return TAIL_ALONG.clone().multiplyScalar(s).addScaledVector(radial, 1 + 0.18 * Math.sin(t * Math.PI));
}

/** Unit vector across the tail, for tests and thumbnails. */
export const TAIL_SIDE = X.clone().addScaledVector(TAIL_ALONG, -TAIL_ALONG.x).normalize();
