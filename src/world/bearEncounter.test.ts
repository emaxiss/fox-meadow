import { describe, expect, it } from "vitest";
import { BEAR_DEN, START_BEAR, generateLevel, type BearState } from "./world";
import { generateCabin } from "./cabin";
import { createCabinStory } from "./cabinResidents";
import { stepBearEncounter, type BearTarget } from "./bearEncounter";
import { outdoorResidentCanStand } from "./residentRoaming";
const cabin=generateCabin(1,"meadow");
const outdoor={...generateLevel(1,"meadow"),trees:[],rocks:[],bushes:[],solids:[],landmark:{x:100,z:100}};
const farFox={x:25,z:-25,y:0};
function nearbyPeople(){
  const people=createCabinStory(1).residents;
  Object.assign(people[2],{x:BEAR_DEN.x+1.8,z:BEAR_DEN.z,heading:Math.PI/2,mode:"walking",timer:0});
  return people;
}
describe("bear encounters with people",()=>{
  it("wakes for a person, who flees while the bear chases that person",()=>{
    let people=nearbyPeople(),bear:BearState={...START_BEAR},target:BearTarget|null=null;
    const start={...people[2]};let chased=false,moved=false;
    for(let i=0;i<300;i++){
      const result=stepBearEncounter(bear,target,people,farFox,.05,outdoor,cabin);
      bear=result.bear;target=result.target;people=result.residents;
      expect(result.foxCaught).toBe(false);
      chased ||= bear.mode==="chasing" && target?.kind==="resident";
      moved ||= Math.hypot(people[2].x-start.x,people[2].z-start.z)>3;
      if(result.caughtResident!==null)break;
    }
    expect(chased).toBe(true);expect(moved).toBe(true);
    expect(Math.hypot(bear.x-BEAR_DEN.x,bear.z-BEAR_DEN.z)).toBeGreaterThan(3);
  });
  it("keeps a stable target when the fox or another person passes closer",()=>{
    let result=stepBearEncounter({...START_BEAR},null,nearbyPeople(),farFox,.05,outdoor,cabin);
    expect(result.target).toEqual({kind:"resident",id:2});
    result=stepBearEncounter(result.bear,result.target,result.residents,{...BEAR_DEN,y:0},.05,outdoor,cabin);
    expect(result.target).toEqual({kind:"resident",id:2});expect(result.foxCaught).toBe(false);
  });
  it("chooses the nearest eligible trigger and ignores people inside the cabin",()=>{
    const people=nearbyPeople();
    expect(stepBearEncounter({...START_BEAR},null,people,{x:BEAR_DEN.x+.4,z:BEAR_DEN.z,y:0},.05,outdoor,cabin).target).toEqual({kind:"fox"});
    people[2].area="cabin";
    expect(stepBearEncounter({...START_BEAR},null,people,farFox,.05,outdoor,cabin).target).toBeNull();
  });
  it("sends a caught person home without a fox catch, duplication, or loss of identity",()=>{
    const people=nearbyPeople();Object.assign(people[2],{x:BEAR_DEN.x+.2,heading:Math.PI/2});
    const result=stepBearEncounter({...START_BEAR,mode:"chasing"},{kind:"resident",id:2},people,farFox,.01,outdoor,cabin);
    expect(result.caughtResident).toBe(2);expect(result.foxCaught).toBe(false);
    expect(result.residents.map(r=>r.id)).toEqual([0,1,2]);
    expect(result.residents[2].area).toBe("cabin");expect(result.residents[2].bearCooldown).toBe(20);
    expect(result.bear.mode).toBe("returning");expect(result.target).toBeNull();
    expect(people[2].area).toBe("outdoor");
  });
  it("retains the fox's existing catch and elevated refuge behavior",()=>{
    const people=nearbyPeople();people[2].area="cabin";
    const bear={...START_BEAR,mode:"chasing" as const};
    expect(stepBearEncounter(bear,{kind:"fox"},people,{...BEAR_DEN,y:0},.01,outdoor,cabin).foxCaught).toBe(true);
    expect(stepBearEncounter(bear,{kind:"fox"},people,{...BEAR_DEN,y:2},.01,outdoor,cabin).foxCaught).toBe(false);
  });
  it("continues person encounters with the fox indoors and releases vanished targets",()=>{
    const first=stepBearEncounter({...START_BEAR},null,nearbyPeople(),null,.05,outdoor,cabin);
    expect(first.target).toEqual({kind:"resident",id:2});
    first.residents[2].area="cabin";
    const next=stepBearEncounter(first.bear,first.target,first.residents,null,.05,outdoor,cabin);
    expect(next.target).toBeNull();expect(["returning","sleeping"]).toContain(next.bear.mode);
    expect(next.foxCaught).toBe(false);
  });
  it("can react when a person bumps into it while it is returning home",()=>{
    const result=stepBearEncounter({...START_BEAR,mode:"returning"},null,nearbyPeople(),farFox,.05,outdoor,cabin);
    expect(result.bear.mode).toBe("waking");expect(result.target).toEqual({kind:"resident",id:2});
  });
  it("resumes a normal walk after reaching safety",()=>{
    const people=nearbyPeople();Object.assign(people[2],{mode:"fleeing",x:20,z:0});
    const result=stepBearEncounter({...START_BEAR,mode:"returning"},null,people,null,.05,outdoor,cabin);
    expect(result.residents[2].mode).toBe("walking");expect(result.residents[2].fleeTarget).toBeUndefined();
  });
  it("fleeing navigates obstacles in both biomes without losing people",()=>{
    for(const biome of ["meadow","snow"] as const) for(const seed of [2,7,42]){
      const level=generateLevel(seed,biome);let people=nearbyPeople(),bear:BearState={...START_BEAR},target:BearTarget|null=null;
      for(let i=0;i<400;i++){
        const next=stepBearEncounter(bear,target,people,null,.05,level,cabin);
        people=next.residents;bear=next.bear;target=next.target;
        expect(people).toHaveLength(3);
        for(const p of people)if(p.area==="outdoor")expect(outdoorResidentCanStand(p,level),JSON.stringify(p)).toBe(true);
      }
    }
  },15000);
});
