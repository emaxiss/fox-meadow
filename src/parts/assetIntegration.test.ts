/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BODY_SHAPES, DEFAULT_PARTS, LEG_STYLES, TAIL_STYLES, HEAD_SHAPES, EAR_STYLES, SLOT_OPTIONS } from "./parts";
import { bodyPoint, headOffset, tailPoint } from "./bodyFit";
import { blushGeometry, faceSurface, noseGeometry } from "./faceGeometry";
import { foxFraming } from "./framing";
import { bendPart, preparePose } from "./poseFit";

// Inspect the shipped Blender export, including caps whose normals split vertices.
const data = readFileSync("public/models/cartoon_fox.glb");
const jsonLength = data.readUInt32LE(12);
const glb = JSON.parse(data.subarray(20, 20 + jsonLength).toString());
const binary = data.subarray(28 + jsonLength);
const meshes = new Map<string, THREE.BufferGeometry>();
for (const node of glb.nodes) {
  if (node.mesh === undefined) continue;
  const primitive = glb.meshes[node.mesh].primitives[0];
  const position = glb.accessors[primitive.attributes.POSITION];
  const view = glb.bufferViews[position.bufferView];
  const points: number[] = [];
  for (let i = 0; i < position.count; i++) for (let k = 0; k < 3; k++) points.push(binary.readFloatLE((view.byteOffset ?? 0) + (position.byteOffset ?? 0) + i * (view.byteStride ?? 12) + k * 4));
  const accessor = glb.accessors[primitive.indices], iv = glb.bufferViews[accessor.bufferView];
  const indices: number[] = [], size = accessor.componentType === 5125 ? 4 : 2;
  for (let i = 0; i < accessor.count; i++) {
    const offset = (iv.byteOffset ?? 0) + (accessor.byteOffset ?? 0) + i * size;
    indices.push(size === 4 ? binary.readUInt32LE(offset) : binary.readUInt16LE(offset));
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  meshes.set(node.name, geometry);
}

it("ships a complete closed solid for every structural mesh, including Puff and round ears", () => {
  for (const name of ["TailPuff", "EarRound.L", "EarRound.R", "InnerEarRound.L", "InnerEarRound.R"]) expect(meshes.has(name), name).toBe(true);
  for (const [name, geometry] of meshes) {
    if (name.startsWith("Blush.")) continue; // surface decals intentionally have an outline
    const p = geometry.getAttribute("position"), index = geometry.index!;
    const keys = Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(6)).join(","));
    const edges = new Map<string, number>();
    for (let i = 0; i < index.count; i += 3) {
      const tri = [0, 1, 2].map(k => keys[index.getX(i + k)]);
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3]; if (a === b) continue;
        const edge = [a, b].sort().join("|"); edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
    }
    expect([...edges.values()].filter(count => count === 1), `${name} has open edges`).toHaveLength(0);
  }
});

describe("part integration", () => {
  it("keeps feet grounded and tail roots seated for every body/leg/tail combination", () => {
    for (const body of BODY_SHAPES) for (const legs of LEG_STYLES) for (const tail of TAIL_STYLES) {
      const parts = { ...DEFAULT_PARTS, body: body.id, legs: legs.id, tail: tail.id };
      expect(bodyPoint(new THREE.Vector3(0.1, -0.14, 0), parts).z).toBe(0);
      for (const point of [new THREE.Vector3(0.05, 0.38, 0.2), new THREE.Vector3(0.1, 0.39, 0.32)]) expect(tailPoint(point, parts).distanceTo(bodyPoint(point, parts))).toBeLessThan(1e-8);
      expect(headOffset(parts).toArray().every(Number.isFinite)).toBe(true);
    }
  });
  it("frames the full silhouette and face for all body/head/ear/hat/leg combinations", () => {
    for (const body of BODY_SHAPES) for (const head of HEAD_SHAPES) for (const ears of EAR_STYLES) for (const hat of SLOT_OPTIONS.hat) for (const legs of LEG_STYLES) {
      const parts = { ...DEFAULT_PARTS, body: body.id, head: head.id, ears: ears.id, hat: hat.id, legs: legs.id };
      for (const view of ["full", "head"] as const) {
        const framing = foxFraming(parts, view, 0.8);
        expect([...framing.position, ...framing.target].every(Number.isFinite)).toBe(true);
        expect(framing.position[2]).toBeGreaterThan(3);
        expect(framing.target[1]).toBeGreaterThan(-0.2);
      }
    }
  });
});

it("wraps all blush outlines to the actual cheek surface without torn triangles", () => {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const head = new THREE.Mesh(meshes.get("Head"), material), muzzle = new THREE.Mesh(meshes.get("Muzzle"), material);
  const project = faceSurface(head, muzzle);
  const ray = new THREE.Raycaster();
  for (const { id } of SLOT_OPTIONS.blush) for (const sign of [-1, 1]) {
    const geometry = blushGeometry(id, sign, project), p = geometry.getAttribute("position");
    for (let i = 0; i < p.count; i += Math.max(1, Math.floor(p.count / 12))) {
      ray.set(new THREE.Vector3(p.getX(i), -2, p.getZ(i)), new THREE.Vector3(0, 1, 0));
      const hit = ray.intersectObjects([head, muzzle], false)[0];
      expect(hit, `${id} must land on the cheek`).toBeDefined();
      expect(p.getY(i)).toBeCloseTo(hit.point.y - 0.002, 5);
    }
    geometry.dispose();
  }
  material.dispose();
});

it("gives heart and triangle noses real, shallow silhouettes", () => {
  for (const style of ["heart", "triangle"]) {
    const geometry = noseGeometry(style, new THREE.Vector3()); geometry.computeBoundingBox();
    const size = geometry.boundingBox!.getSize(new THREE.Vector3());
    expect(size.y).toBeLessThan(0.04); expect(size.x).toBeGreaterThan(0.05); expect(size.z).toBeGreaterThan(0.03);
    geometry.dispose();
  }
});

it("pins leg roots during a leap and restores the original pose exactly", () => {
  for (const [name, geometry] of meshes) {
    if (!/^(Leg|Paw)\./.test(name)) continue;
    const mesh = new THREE.Mesh(geometry.clone());
    const original = mesh.geometry.getAttribute("position").clone();
    mesh.userData.fitBase = { positions: original };
    preparePose(mesh, new THREE.Vector3(0.1, 0, 0.23));
    bendPart(mesh, 0.7);
    const p = mesh.geometry.getAttribute("position");
    let moved = false;
    for (let i = 0; i < p.count; i++) {
      if (original.getZ(i) >= 0.195) expect([p.getX(i), p.getY(i), p.getZ(i)]).toEqual([original.getX(i), original.getY(i), original.getZ(i)]);
      if (Math.abs(p.getY(i) - original.getY(i)) > 0.001) moved = true;
    }
    expect(moved, name).toBe(true);
    bendPart(mesh, 0);
    expect(Array.from(p.array)).toEqual(Array.from(original.array));
    mesh.geometry.dispose();
  }
});
