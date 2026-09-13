import { describe, it, expect } from "vitest";
import { CABIN_DOOR, CABIN_EXIT, generateCabin } from "./cabin";
import { generateLevel, type Point } from "./world";
import { createCabinStory, stepCabinStory, CHEST_APPROACH, type CabinStory } from "./cabinResidents";
import { outdoorResidentCanStand } from "./residentRoaming";
import { residentCanStand } from "./residentNavigation";
const distance = (a: Point,b: Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const levels = (seed:number,biome:"meadow"|"snow"="meadow")=>({cabin:generateCabin(seed,biome),outdoor:generateLevel(seed,biome)});

describe("one shared roaming population",()=>{
  it("keeps exactly three identities, visits both areas through the door, and sometimes leaves the cabin empty",()=>{
    for(const seed of [1,2,7,42]) for(const biome of ["meadow","snow"] as const) {
      const worlds=levels(seed,biome);let story=createCabinStory(seed),empty=false;
      const visits=[new Set<string>(),new Set<string>(),new Set<string>()],crossings=[0,0,0];
      for(let frame=0;frame<360*20;frame++) {
        const prev=story;
        // Alternate visible area; offscreen residents must keep moving.
        const active=frame%800<400?worlds.outdoor:worlds.cabin;
        const result=stepCabinStory(story,{x:45,z:-40,y:0},.05,active,false,worlds);story=result.story;
        expect(story.residents.map(r=>r.id)).toEqual([0,1,2]);
        empty ||= story.residents.every(r=>r.area==="outdoor");
        for(const r of story.residents){
          visits[r.id].add(r.area);
          expect(r.area==="cabin"?residentCanStand(r,worlds.cabin):outdoorResidentCanStand(r,worlds.outdoor),JSON.stringify(r)).toBe(true);
          if(r.area!==prev.residents[r.id].area){
            crossings[r.id]++;
            expect(distance(prev.residents[r.id],r.area==="cabin"?CABIN_DOOR:CABIN_EXIT)).toBeLessThan(.5);
          }else expect(distance(r,prev.residents[r.id])).toBeLessThan(.3);
        }
        expect(result.events).not.toContain("caught");
      }
      expect(empty,`empty cabin seed ${seed} ${biome}`).toBe(true);
      visits.forEach(v=>expect(v.size).toBe(2));
      crossings.forEach(n=>expect(n).toBeGreaterThanOrEqual(2));
    }
  }, 45000);
  it("is deterministic per expedition, with independent, varied routes",()=>{
    const worlds=levels(8);
    function run(seed:number){let story=createCabinStory(seed);for(let i=0;i<600;i++)story=stepCabinStory(story,{x:40,z:40,y:0},.05,worlds.cabin,false,worlds).story;return story;}
    expect(run(8)).toEqual(run(8));expect(run(8).residents).not.toEqual(run(9).residents);
    expect(new Set(run(8).residents.map(r=>r.randomState)).size).toBe(3);
  });
  it("does not pick up the hidden key, open the chest, or catch the fox from another area",()=>{
    const worlds=levels(1);let story=createCabinStory(1);
    const outsideKey=stepCabinStory(story,{...story.key,y:0},.05,worlds.outdoor,false,worlds);
    expect(outsideKey.story.keyFound).toBe(false);
    story={...story,keyFound:true};
    expect(stepCabinStory(story,{...CHEST_APPROACH,y:0},.05,worlds.outdoor,true,worlds).story.chestOpen).toBe(false);
    story.chestOpen=true;
    for(let i=0;i<60;i++){
      const r=story.residents[0];
      const result=stepCabinStory(story,{x:r.x,z:r.z,y:0},.05,worlds.outdoor,false,worlds);story=result.story;
      expect(result.events).not.toContain("caught");expect(story.residents.every(r=>r.mode!=="chasing")).toBe(true);
    }
  });
  it("an empty cabin stays empty when the chest opens; returning residents react only on arrival",()=>{
    const worlds=levels(2);let story=createCabinStory(2);
    story.residents.forEach((r,i)=>Object.assign(r,{area:"outdoor",x:15+i,z:8,mode:"walking",timer:0,target:{x:17,z:8},intent:"wander",visitTime:100}));
    story.keyFound=true;
    const opened=stepCabinStory(story,{...CHEST_APPROACH,y:0},.05,worlds.cabin,true,worlds);story=opened.story;
    expect(story.chestOpen).toBe(true);expect(story.residents.every(r=>r.area==="outdoor" && r.mode!=="chasing" && r.mode!=="startled")).toBe(true);
    Object.assign(story.residents[0],{...CABIN_DOOR,area:"outdoor",intent:"door",target:{...CABIN_DOOR},timer:0});
    story=stepCabinStory(story,{...CHEST_APPROACH,y:0},.05,worlds.cabin,false,worlds).story;
    expect(story.residents[0].area).toBe("cabin");
    story=stepCabinStory(story,{...CHEST_APPROACH,y:0},.05,worlds.cabin,false,worlds).story;
    expect(story.residents[0].mode).toBe("startled");
  });
  it("pets outdoors and retains the same people across view switches",()=>{
    const worlds=levels(4);let story:CabinStory=createCabinStory(4);
    const person=story.residents[2];
    const result=stepCabinStory(story,{x:person.x,z:person.z+1,y:0},.05,worlds.outdoor,false,worlds);
    expect(result.events).toContain("pet");story=result.story;
    const before=story.residents.map(r=>({...r}));
    const next=stepCabinStory(story,{x:0,z:-10.5,y:0},.05,worlds.cabin,false,worlds).story;
    next.residents.forEach((r,i)=>{expect(r.id).toBe(before[i].id);expect(distance(r,before[i])).toBeLessThan(.3);});
  });
});
