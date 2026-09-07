import * as THREE from "three";

export type FaceSurface = (x: number, z: number) => number;
const surfaceCache = new WeakMap<THREE.BufferGeometry, FaceSurface>();
/** Index triangles in the face's x/z plane, then intersect a ray along +y.
 * The grid avoids scanning the whole sculpt for every decal vertex. */
export function faceSurface(head: THREE.Mesh, muzzle: THREE.Mesh): FaceSurface {
  const cached = surfaceCache.get(head.geometry);
  if (cached) return cached;
  const grid = new Map<string, number[][]>();
  const cell = 0.025;
  for (const mesh of [head, muzzle]) {
    const pos = mesh.geometry.getAttribute("position"), indices = mesh.geometry.index;
    const count = indices?.count ?? pos.count;
    for (let i = 0; i < count; i += 3) {
      const ids = [0, 1, 2].map(k => indices ? indices.getX(i + k) : i + k);
      const v = ids.flatMap(id => [pos.getX(id), pos.getY(id), pos.getZ(id)]);
      const determinant = (v[5] - v[8]) * (v[0] - v[6]) + (v[6] - v[3]) * (v[2] - v[8]);
      if (Math.abs(determinant) < 1e-12) continue;
      v.push(determinant);
      const minX = Math.floor(Math.min(v[0], v[3], v[6]) / cell), maxX = Math.floor(Math.max(v[0], v[3], v[6]) / cell);
      const minZ = Math.floor(Math.min(v[2], v[5], v[8]) / cell), maxZ = Math.floor(Math.max(v[2], v[5], v[8]) / cell);
      for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
        const key = `${x},${z}`;
        const bucket = grid.get(key) ?? []; bucket.push(v); grid.set(key, bucket);
      }
    }
  }
  const project: FaceSurface = (x, z) => {
    let front = Infinity;
    for (const v of grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? []) {
      const a = ((v[5] - v[8]) * (x - v[6]) + (v[6] - v[3]) * (z - v[8])) / v[9];
      const b = ((v[8] - v[2]) * (x - v[6]) + (v[0] - v[6]) * (z - v[8])) / v[9];
      const c = 1 - a - b;
      if (a >= -1e-6 && b >= -1e-6 && c >= -1e-6) front = Math.min(front, a * v[1] + b * v[4] + c * v[7]);
    }
    return (Number.isFinite(front) ? front : -0.28) - 0.002;
  };
  surfaceCache.set(head.geometry, project);
  return project;
}

function outline(style: string) {
  const shape = new THREE.Shape();
  if (style === "heart") {
    shape.moveTo(0, -1);
    shape.bezierCurveTo(-1.7, 0.1, -0.7, 1.5, 0, 0.55);
    shape.bezierCurveTo(0.7, 1.5, 1.7, 0.1, 0, -1);
  } else if (style === "star" || style === "triangle") {
    const count = style === "star" ? 10 : 3;
    for (let i = 0; i < count; i++) {
      const a = (style === "triangle" ? -Math.PI / 2 : Math.PI / 2) + i * Math.PI * 2 / count;
      const r = style === "star" && i % 2 ? 0.45 : 1;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
    }
    shape.closePath();
  } else shape.absellipse(0, 0, 1, 1, 0, Math.PI * 2, false, 0);
  return shape;
}

export function blushGeometry(style: string, sign: number, surface: FaceSurface) {
  const shapes: THREE.Shape[] = [];
  if (style === "stripes") {
    for (let i = -1; i <= 1; i++) {
      const s = new THREE.Shape();
      s.moveTo(-0.7, i * 0.55 - 0.35); s.lineTo(0.65, i * 0.55 + 0.05);
      s.lineTo(0.65, i * 0.55 + 0.25); s.lineTo(-0.7, i * 0.55 - 0.15); s.closePath(); shapes.push(s);
    }
  } else shapes.push(outline(style));
  const source = new THREE.ShapeGeometry(shapes, 24);
  const base = source.toNonIndexed(); source.dispose();
  const input = base.getAttribute("position");
  const vertices: number[] = [];
  const width = style === "wide" ? 0.038 : style === "oval" ? 0.022 : 0.029;
  const height = style === "wide" ? 0.017 : style === "oval" ? 0.036 : 0.028;
  const project = (p: THREE.Vector3) => {
    const x = sign * 0.175 + p.x * width, z = 0.551 + p.y * height;
    vertices.push(x, surface(x, z), z);
  };
  function triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, depth: number) {
    if (!depth) { project(a); project(b); project(c); return; }
    const ab = a.clone().lerp(b, 0.5), bc = b.clone().lerp(c, 0.5), ca = c.clone().lerp(a, 0.5);
    triangle(a, ab, ca, depth - 1); triangle(ab, b, bc, depth - 1); triangle(ca, bc, c, depth - 1); triangle(ab, bc, ca, depth - 1);
  }
  for (let i = 0; i < input.count; i += 3) triangle(new THREE.Vector3().fromBufferAttribute(input, i), new THREE.Vector3().fromBufferAttribute(input, i + 1), new THREE.Vector3().fromBufferAttribute(input, i + 2), 2);
  base.dispose();
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3)); geometry.computeVertexNormals();
  return geometry;
}

export function noseGeometry(style: string, center: THREE.Vector3) {
  const geometry = new THREE.ExtrudeGeometry(outline(style), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 3, steps: 1, curveSegments: 20 });
  geometry.scale(0.034, 0.023, 0.032); geometry.rotateX(Math.PI / 2);
  geometry.translate(center.x, center.y + 0.006, center.z);
  return geometry;
}

export function faceLine(points: [number, number][], surface: FaceSurface, radius: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, surface(x, z) - radius * 0.65, z)));
  return new THREE.TubeGeometry(curve, 32, radius, 8, false);
}
