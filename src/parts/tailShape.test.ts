import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { TAIL_ALONG, TAIL_LENGTH, TAIL_SIDE, shapeTail } from "./tailShape";

const tip = TAIL_ALONG.clone().multiplyScalar(TAIL_LENGTH);
const side = TAIL_SIDE.clone().multiplyScalar(0.05);

describe("shapeTail", () => {
  it("keeps every style attached at the root", () => {
    for (const style of ["bushy", "thin", "curl"]) {
      expect(shapeTail(new THREE.Vector3(), style).length()).toBeLessThan(1e-9);
    }
  });
  it("makes the wispy tail longer and much thinner than bushy", () => {
    const bushy = shapeTail(tip.clone(), "bushy");
    const thin = shapeTail(tip.clone(), "thin");
    expect(thin.dot(TAIL_ALONG)).toBeGreaterThan(bushy.dot(TAIL_ALONG) * 1.2);
    const mid = tip.clone().multiplyScalar(0.5).add(side);
    const widthBushy = shapeTail(mid, "bushy").sub(shapeTail(tip.clone().multiplyScalar(0.5), "bushy")).length();
    const widthThin = shapeTail(mid, "thin").sub(shapeTail(tip.clone().multiplyScalar(0.5), "thin")).length();
    expect(widthThin).toBeLessThan(widthBushy * 0.4);
  });
  it("curls the tip up and forward over the back", () => {
    const curled = shapeTail(tip.clone(), "curl");
    const straight = shapeTail(tip.clone(), "bushy");
    // coiled: the tip sits high above the root and well short of a straight tail
    expect(curled.z).toBeGreaterThan(0.1);
    expect(curled.y).toBeLessThan(straight.y * 0.6);
    expect(curled.length()).toBeLessThan(straight.length() * 0.7);
  });
});
