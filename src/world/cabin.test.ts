import { describe, it, expect } from "vitest";
import { CABIN, CABIN_BOUNDS, CABIN_DOOR, CABIN_EXIT, CABIN_FURNITURE, CABIN_RETURN, CABIN_SPAWN, generateCabin, nearDoor, outsideSolid } from "./cabin";
import { generateLevel, stepPlayer, type PlayerState } from "./world";

describe("cabin",()=>{
  it("has 12 fish and 12 acorns, all in reachable aisles, across both biomes and 100 seeds",()=>{
    for(const biome of ["meadow","snow"] as const) for(let seed=0;seed<100;seed++) {
      const level=generateCabin(seed,biome);
      expect(level.acorns).toHaveLength(24);
      expect(level.acorns.filter(a=>a.kind==="fish")).toHaveLength(12);
      expect(level.acorns.filter(a=>a.kind==="acorn")).toHaveLength(12);
      for(const a of level.acorns) {
        expect(CABIN_FURNITURE.every(s=>outsideSolid(a,s,1.1))).toBe(true);
        expect(Math.hypot(a.x-CABIN_SPAWN.x,a.z-CABIN_SPAWN.z)).toBeGreaterThan(3);
      }
    }
  });
  it("reproduces the interior layout from its outdoor seed",()=>{
    expect(generateCabin(5,"meadow")).toEqual(generateCabin(5,"meadow"));
    expect(generateCabin(5,"meadow").acorns).not.toEqual(generateCabin(6,"meadow").acorns);
  });
  it("keeps outdoor scenery and finds clear of the cabin and its return point",()=>{
    for(const biome of ["meadow","snow"] as const) for(let seed=0;seed<30;seed++) {
      const level=generateLevel(seed,biome);
      for(const p of [...level.trees,...level.rocks,...level.bushes,...level.acorns]) expect(outsideSolid(p,CABIN,2)).toBe(true);
      const returned=stepPlayer(CABIN_RETURN,{dx:0,dz:0,run:false},1/60,level);
      expect(returned.x).toBe(CABIN_RETURN.x);expect(returned.z).toBe(CABIN_RETURN.z);
    }
  });
  it("uses nearby grounded interaction and leaves room to step away after a transition",()=>{
    expect(nearDoor({...CABIN_DOOR,y:0},false)).toBe(true);
    expect(nearDoor({...CABIN_EXIT,y:0},true)).toBe(true);
    expect(nearDoor({...CABIN_EXIT,y:1},true)).toBe(false);
    expect(nearDoor(CABIN_SPAWN,true)).toBe(false);
    expect(nearDoor({...CABIN_DOOR,x:CABIN_DOOR.x+3,y:0},false)).toBe(false);
  });
  it("keeps the floor flat, blocks furniture, and contains the fox on every room edge",()=>{
    const level=generateCabin(7,"meadow");
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      let p={...CABIN_SPAWN};
      for(let i=0;i<600;i++) p=stepPlayer(p,{dx,dz,run:true},1/60,level);
      expect(p.x).toBeGreaterThanOrEqual(CABIN_BOUNDS.minX);expect(p.x).toBeLessThanOrEqual(CABIN_BOUNDS.maxX);
      expect(p.z).toBeGreaterThanOrEqual(CABIN_BOUNDS.minZ);expect(p.z).toBeLessThanOrEqual(CABIN_BOUNDS.maxZ);
      expect(p.y).toBe(0);
    }
    const table=CABIN_FURNITURE.find(f=>f.kind==="table")!;
    let p: PlayerState={...CABIN_SPAWN,x:table.x+1.5,z:table.z-table.d/2-2};
    for(let i=0;i<120;i++) p=stepPlayer(p,{dx:0,dz:1,run:true},1/60,level);
    expect(p.z).toBeCloseTo(table.z-table.d/2-.6);
  });
  it("all floor finds and the exit are connected around the furniture",()=>{
    const level=generateCabin(7,"meadow"), step=.5;
    const points=[];
    for(let x=-13;x<=13;x+=step) for(let z=-14;z<=16;z+=step) if(CABIN_FURNITURE.every(s=>outsideSolid({x,z},s,.7))) points.push({x,z});
    const remaining=new Map(points.map(p=>[`${p.x},${p.z}`,p]));
    const queue=[{x:0,z:-10.5}];remaining.delete('0,-10.5');
    for(let i=0;i<queue.length;i++) for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]) {
      const p={x:queue[i].x+dx,z:queue[i].z+dz};const key=`${p.x},${p.z}`;
      if(remaining.has(key)){remaining.delete(key);queue.push(p);}
    }
    for(const a of [...level.acorns,CABIN_EXIT]) expect(queue.some(p=>Math.hypot(p.x-a.x,p.z-a.z)<1)).toBe(true);
  });
});
