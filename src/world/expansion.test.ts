/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACORN_COUNT, WORLD_RADIUS, generateLevel, START_BEAR, stepBear, type BearState, type Biome, type Level } from "./world";
import { START_DOG, stepDog, type DogState } from "./dog";

describe("expanded worlds", () => {
  for (const biome of ["meadow", "snow"] as Biome[]) {
    it(`${biome}: 50 seeds place all three kinds safely, reproducibly, across the expanded area`, () => {
      for (let seed = 0; seed < 50; seed++) {
        const level = generateLevel(seed, biome);
        expect(level).toEqual(generateLevel(seed, biome));
        expect(level.acorns).toHaveLength(ACORN_COUNT);
        expect(new Set(level.acorns.map(a => a.id)).size).toBe(ACORN_COUNT);
        expect(new Set(level.acorns.map(a => a.kind)).size).toBe(3);
        expect(level.acorns.some(a => Math.hypot(a.x,a.z)>46)).toBe(true);
        for (const a of level.acorns) {
          expect(Math.hypot(a.x,a.z)).toBeLessThan(WORLD_RADIUS - 1);
          for (const t of level.trees) expect(Math.hypot(a.x-t.x,a.z-t.z)).toBeGreaterThan(t.r + .9);
          for (const r of level.rocks) expect(Math.hypot(a.x-r.x,a.z-r.z)).toBeGreaterThan(r.s * .9 + .7);
          for (const b of level.bushes) expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeGreaterThan(b.s * .9 + .5);
        }
        if (biome === "snow") expect(level.trees.every(t => t.kind === 1)).toBe(true);
      }
    });
  }
  it("changes the scenery, finds and trail between adventures", () => {
    expect(generateLevel(1).acorns).not.toEqual(generateLevel(2).acorns);
    expect(generateLevel(1).trees).not.toEqual(generateLevel(2).trees);
    expect(generateLevel(1, "snow").path).not.toEqual(generateLevel(1).path);
  });
  it("exports every collectible and polar bear part with a visibly lighter coat", () => {
    const bytes = readFileSync("public/models/meadow_kit.glb");
    const glb = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    const names = new Set(glb.nodes.map((n: {name: string}) => n.name));
    for (const prefix of ["Acorn", "Berry", "Mushroom", "Crystal"]) for (const part of ["Nut", "Cap"]) expect(names.has(`${prefix}_${part}`)).toBe(true);
    for (const part of ["Body", "Snout", "Leg", "Nose", "Eye", "Brow", "Mouth"]) expect(names.has(`Polar_${part}`)).toBe(true);
    const color = (name: string) => {
      const node = glb.nodes.find((n: {name: string})=>n.name === name);
      return glb.materials[glb.meshes[node.mesh].primitives[0].material].pbrMetallicRoughness.baseColorFactor;
    };
    expect(color("Polar_Body")[0]).toBeGreaterThan(.85);
    expect(color("Bear_Body")[0]).toBeLessThan(.3);
  });
});

describe("animal chase regressions", () => {
  const empty = { trees: [], rocks: [] };
  it("dog catches a close fox from every heading at 20, 60 and 120 fps without orbiting", () => {
    for (const fps of [20,60,120]) for (let angle = 0; angle < 16; angle++) {
      let dog: DogState = { ...START_DOG, mode: "chasing", heading: angle * Math.PI/8 };
      let caught = false;
      for (let i = 0; i < fps * 5 && !caught; i++) {
        const r = stepDog(dog, {x: START_DOG.x, z: START_DOG.z+1.6,y:0}, 1/fps, empty);
        dog = r.dog; caught = r.caught;
      }
      expect(caught, `fps=${fps}, heading=${angle}`).toBe(true);
    }
  });
  const obstacles: Pick<Level,"trees"|"rocks"> = {
    trees: [{ x: 15, z: 10, r: 1, h: 8, kind: 0 }, { x: 12, z: 12, r: 1, h: 8, kind: 0 }],
    rocks: [{x:18,z:12,s:1.2,rot:0,kind:0}],
  };
  it("dog routes around trees and rocks, catches the fox, then returns home", () => {
    let dog: DogState = {...START_DOG, mode:"chasing", heading:0};
    let caught = false;
    for (let i=0;i<60*14 && !caught;i++) {
      const r = stepDog(dog,{x:15,z:18,y:0},1/60,obstacles); dog=r.dog; caught=r.caught;
      for (const t of obstacles.trees) expect(Math.hypot(dog.x-t.x,dog.z-t.z)).toBeGreaterThanOrEqual(t.r+.85-1e-8);
    }
    expect(caught).toBe(true);
    for(let i=0;i<60*30 && dog.mode !== "sleeping";i++) dog=stepDog(dog,{x:0,z:0,y:0},1/60,obstacles).dog;
    expect(dog.mode).toBe("sleeping");
    expect(Math.hypot(dog.x-START_DOG.x,dog.z-START_DOG.z)).toBeLessThan(.5);
  });
  it("keeps following when a walking fox changes direction", () => {
    let dog: DogState = {...START_DOG, mode:"chasing",heading:Math.PI};
    let caught=false;
    for(let i=0;i<60*10 && !caught;i++) {
      const t=i/60;
      const r=stepDog(dog,{x:15+Math.sin(t*.8)*5,z:10+t*2,y:0},1/60,empty); dog=r.dog;caught=r.caught;
    }
    expect(caught).toBe(true);
  });
  it("both bear variants navigate a tree between them and the fox", () => {
    for(const biome of ["meadow","snow"] as const) {
      const home=START_BEAR;
      const level={...generateLevel(7,biome), trees:[{x:home.x,z:home.z+5,r:1,h:8,kind:0}],rocks:[]};
      let bear:BearState={...home,mode:"chasing",heading:0};let caught=false;
      for(let i=0;i<60*14 && !caught;i++) {
        const r=stepBear(bear,{x:home.x,z:home.z+10,y:0},1/60,level);bear=r.bear;caught=r.caught;
      }
      expect(caught,biome).toBe(true);
    }
  });
});

it("dog reaches scattered targets and returns through generated scenery across 20 seeds", () => {
  for (let seed = 0; seed < 20; seed++) {
    const level = generateLevel(seed);
    const targets = level.acorns.filter(a => Math.hypot(a.x-START_DOG.x,a.z-START_DOG.z)>8 && Math.hypot(a.x-START_DOG.x,a.z-START_DOG.z)<18).slice(0,3);
    for(const target of targets) {
      let dog: DogState={...START_DOG,mode:"chasing",heading:Math.PI};let caught=false;
      for(let i=0;i<60*14 && !caught;i++) {
        const r=stepDog(dog,{...target,y:0},1/60,level);dog=r.dog;caught=r.caught;
      }
      expect(caught,`seed ${seed}, target ${target.id}, dog ${JSON.stringify(dog)}`).toBe(true);
      for(let i=0;i<60*30 && dog.mode!=="sleeping";i++) dog=stepDog(dog,{x:0,z:0,y:0},1/60,level).dog;
      expect(dog.mode,`return seed ${seed}`).toBe("sleeping");
    }
  }
});

it("all collectibles can be reached from spawn on foot in 20 layouts of each world", () => {
  for(const biome of ["meadow","snow"] as const) for(let seed=0;seed<20;seed++) {
    const level=generateLevel(seed,biome), width=WORLD_RADIUS*2+1;
    const free=new Uint8Array(width*width), seen=new Uint8Array(width*width);
    const obstacles=[...level.trees.map(t=>({...t,radius:t.r+.9})),...level.rocks.map(r=>({...r,radius:r.s*.9+.7})),...level.bushes.map(b=>({...b,radius:b.s*.9+.5})),{...level.landmark,radius:2.6}];
    for(let z=-WORLD_RADIUS;z<=WORLD_RADIUS;z++) for(let x=-WORLD_RADIUS;x<=WORLD_RADIUS;x++) {
      const id=(z+WORLD_RADIUS)*width+x+WORLD_RADIUS;
      free[id]=Number(Math.hypot(x,z)<WORLD_RADIUS-1 && obstacles.every(o=>Math.hypot(x-o.x,z-o.z)>o.radius+.1));
    }
    const start=WORLD_RADIUS*width+WORLD_RADIUS, queue=[start];seen[start]=1;
    for(let i=0;i<queue.length;i++) {
      const id=queue[i];
      for(const next of [id-1,id+1,id-width,id+width]) if(next>=0 && next<free.length && free[next] && !seen[next]) {seen[next]=1;queue.push(next);}
    }
    for(const a of level.acorns) {
      const reachable=queue.some(id=>Math.hypot(id%width-WORLD_RADIUS-a.x,Math.floor(id/width)-WORLD_RADIUS-a.z)<1.7);
      expect(reachable,`${biome} ${seed}, find ${a.id}`).toBe(true);
    }
  }
},30000);

it("dog can leave a collision boundary and resume chasing", () => {
  const level={trees:[{x:15,z:5,r:1,h:8,kind:0}],rocks:[]};
  let dog:DogState={...START_DOG,x:16.85,mode:"chasing",heading:0};let caught=false;
  for(let i=0;i<60*10 && !caught;i++) {
    const r=stepDog(dog,{x:15,z:14,y:0},1/60,level);dog=r.dog;caught=r.caught;
  }
  expect(caught).toBe(true);
});

it("animals can catch a grounded fox sheltering beside a tree", () => {
  for(const radius of [0.85,1.5]) {
    const level={trees:[{x:0,z:10,r:1,h:8,kind:0}],rocks:[]};
    for(let angle=0;angle<8;angle++) {
      const fox={x:Math.sin(angle*Math.PI/4)*1.91,z:10+Math.cos(angle*Math.PI/4)*1.91,y:0};
      let bear:BearState={...START_BEAR,x:0,z:0,heading:0,mode:"chasing"};let caught=false;
      for(let i=0;i<60*14 && !caught;i++) {
        const r=stepBear(bear,fox,1/60,level,{x:0,z:0},radius);bear=r.bear;caught=r.caught;
      }
      expect(caught,`radius ${radius}, angle ${angle}`).toBe(true);
    }
  }
});
