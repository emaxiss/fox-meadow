import * as THREE from "three";
import { findFurColor, type FoxParts } from "./parts";

/** Attach to the authored meshes so body/head reshaping and the meadow gait
 * carry the outfit with the fox. These meshes use the GLB's local z-up axes. */
export function attachAccessories(nodes: Map<string, THREE.Object3D>, parts: FoxParts): () => void {
  const color = findFurColor(parts.accessoryColor);
  const materials = {
    main: new THREE.MeshStandardMaterial({ color: color.main, roughness: 0.65 }),
    shade: new THREE.MeshStandardMaterial({ color: color.shade, roughness: 0.75 }),
    trim: new THREE.MeshStandardMaterial({ color: "#FFF0CB", roughness: 0.5 }),
  };
  const groups: THREE.Group[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  function mount(name: string, id: string, anchorName = name) {
    const host = nodes.get(name);
    if (!(host instanceof THREE.Mesh) || id === "none") return null;
    const group = new THREE.Group();
    group.name = `Accessory-${id}`;
    host.add(group);
    groups.push(group);
    const anchor = nodes.get(anchorName);
    const geometry = anchor instanceof THREE.Mesh ? anchor.geometry : host.geometry;
    geometry.computeBoundingBox();
    return { group, box: geometry.boundingBox! };
  }
  function mesh(group: THREE.Group, geometry: THREE.BufferGeometry, material: keyof typeof materials,
    at: [number, number, number], scale: [number, number, number] = [1, 1, 1]) {
    geometries.push(geometry);
    const object = new THREE.Mesh(geometry, materials[material]);
    object.position.set(...at);
    object.scale.set(...scale);
    object.castShadow = true;
    group.add(object);
    return object;
  }
  function ball(group: THREE.Group, material: keyof typeof materials, at: [number, number, number], scale: [number, number, number]) {
    return mesh(group, new THREE.SphereGeometry(1, 20, 12), material, at, scale);
  }
  function cylinder(group: THREE.Group, radius: number, height: number, z: number, material: keyof typeof materials) {
    const object = mesh(group, new THREE.CylinderGeometry(radius, radius, height, 32), material, [0, 0, z]);
    object.rotation.x = Math.PI / 2;
  }
  function bow(group: THREE.Group) {
    for (const sign of [-1, 1]) {
      const wing = ball(group, "main", [sign * 0.065, 0, 0], [0.075, 0.035, 0.06]);
      wing.rotation.y = sign * 0.28;
    }
    ball(group, "shade", [0, -0.022, 0], [0.033, 0.036, 0.04]);
  }

  const hat = mount("Head", parts.hat);
  if (hat) {
    const c = hat.box.getCenter(new THREE.Vector3());
    hat.group.position.set(c.x, c.y - 0.015, hat.box.max.z - 0.018);
    if (parts.hat === "party") {
      const cone = mesh(hat.group, new THREE.ConeGeometry(0.11, 0.23, 32), "main", [0, 0, 0.115]);
      cone.rotation.x = Math.PI / 2;
      cylinder(hat.group, 0.113, 0.025, 0.01, "trim");
      ball(hat.group, "trim", [0, 0, 0.235], [0.03, 0.03, 0.03]);
      for (const [x, z] of [[-0.025, 0.06], [0.015, 0.13], [0.025, 0.04]]) {
        ball(hat.group, "trim", [x, -0.11 * (1 - z / 0.23), z], [0.013, 0.009, 0.013]);
      }
    } else if (parts.hat === "tophat") {
      cylinder(hat.group, 0.13, 0.025, 0, "main");
      cylinder(hat.group, 0.1, 0.18, 0.1, "main");
      cylinder(hat.group, 0.102, 0.038, 0.042, "trim");
    } else if (parts.hat === "bow") {
      hat.group.position.set(c.x + 0.07, c.y - 0.08, hat.box.max.z - 0.015);
      hat.group.rotation.y = -0.2;
      bow(hat.group);
    }
  }

  const neck = mount("Body", parts.neckwear, "Chest");
  if (neck) {
    neck.group.position.set(0, neck.box.min.y - 0.018, neck.box.max.z - 0.045);
    const ribbon = mesh(neck.group, new THREE.TorusGeometry(0.11, 0.009, 8, 32), "main", [0, 0.085, 0], [1, 0.8, 1]);
    ribbon.name = "Neck ribbon";
    if (parts.neckwear === "bowtie") bow(neck.group);
    if (parts.neckwear === "bandana") {
      const shape = new THREE.Shape();
      shape.moveTo(-0.115, 0); shape.lineTo(0.115, 0); shape.lineTo(0, -0.17); shape.closePath();
      const cloth = mesh(neck.group, new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 2, steps: 1 }), "main", [0, 0, 0]);
      cloth.rotation.x = Math.PI / 2;
      ball(neck.group, "shade", [0, -0.005, 0], [0.12, 0.015, 0.018]);
      ball(neck.group, "trim", [0, -0.018, -0.07], [0.022, 0.009, 0.022]);
    }
  }

  const pack = mount("Body", parts.bodyAccessory);
  if (pack) {
    const c = pack.box.getCenter(new THREE.Vector3());
    const y = c.y + 0.075;
    const body = nodes.get("Body") as THREE.Mesh;
    body.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(c.x, y, pack.box.max.z + 1), new THREE.Vector3(0, 0, -1));
    // Raycast in the baked local frame; the loaded model has a rotated parent.
    const surface = new THREE.Mesh(body.geometry, body.material);
    const z = ray.intersectObject(surface, false)[0]?.point.z ?? c.z;
    pack.group.position.set(c.x, y, z + 0.04);
    // Two straps hug the back and remain visible beside the bag.
    for (const y of [-0.085, 0.085]) {
      const strap = mesh(pack.group, new THREE.TorusGeometry(0.145, 0.012, 8, 32, Math.PI), "shade", [0, y, -0.025]);
      strap.rotation.x = Math.PI / 2;
    }
    ball(pack.group, "main", [0, 0, 0.045], [0.145, 0.145, 0.1]);
    ball(pack.group, "shade", [0, 0.087, 0.085], [0.12, 0.065, 0.055]);
    mesh(pack.group, new THREE.BoxGeometry(0.035, 0.025, 0.04), "trim", [0, 0.14, 0.085]);
    const handle = mesh(pack.group, new THREE.TorusGeometry(0.038, 0.009, 8, 20, Math.PI), "shade", [0, -0.08, 0.12]);
    handle.rotation.x = Math.PI / 2;
  }

  return () => {
    groups.forEach((group) => group.removeFromParent());
    geometries.forEach((geometry) => geometry.dispose());
    Object.values(materials).forEach((material) => material.dispose());
  };
}
