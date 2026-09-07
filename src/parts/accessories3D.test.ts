import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { attachAccessories } from "./accessories3D";
import { DEFAULT_PARTS } from "./parts";

it("attaches neckwear to the body even when smooth fur hides the chest, and cleans up on removal", () => {
  const geometry = new THREE.BoxGeometry(0.4, 0.5, 0.4);
  const material = new THREE.MeshBasicMaterial();
  const body = new THREE.Mesh(geometry, material);
  const head = new THREE.Mesh(geometry, material);
  const chest = new THREE.Mesh(geometry, material);
  chest.visible = false;
  const nodes = new Map<string, THREE.Object3D>([["Body", body], ["Head", head], ["Chest", chest]]);
  const detach = attachAccessories(nodes, { ...DEFAULT_PARTS, hat: "party", neckwear: "bowtie", bodyAccessory: "backpack", fur: "smooth" });
  expect(body.getObjectByName("Accessory-bowtie")?.parent).toBe(body);
  expect(body.getObjectByName("Accessory-backpack")?.parent).toBe(body);
  expect(head.getObjectByName("Accessory-party")?.parent).toBe(head);
  const mesh = head.getObjectByName("Accessory-party")!.children[0] as THREE.Mesh;
  const disposeGeometry = vi.spyOn(mesh.geometry, "dispose");
  const disposeMaterial = vi.spyOn(mesh.material as THREE.Material, "dispose");
  detach();
  expect(head.children).toHaveLength(0);
  expect(body.children).toHaveLength(0);
  expect(disposeGeometry).toHaveBeenCalledOnce();
  expect(disposeMaterial).toHaveBeenCalledOnce();
  geometry.dispose(); material.dispose();
});
