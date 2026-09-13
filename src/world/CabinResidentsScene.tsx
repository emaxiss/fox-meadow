import { groundHeight } from "./world";
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CabinStory } from "./cabinResidents";

type Vec = [number,number,number];
function Ball({at,size,color}:{at:Vec;size:Vec;color:string}) {
  return <mesh position={at} scale={size} castShadow><sphereGeometry args={[1,16,12]} /><meshStandardMaterial color={color} roughness={.85} /></mesh>;
}
function Limb({length,color,width=.16}:{length:number;color:string;width?:number}) {
  return <mesh position={[0,-length/2,0]} castShadow><capsuleGeometry args={[width,length-width*2,4,10]} /><meshStandardMaterial color={color} /></mesh>;
}
function ResidentModel({story,id,paused,indoor}:{story:RefObject<CabinStory>;id:number;paused:boolean;indoor:boolean}) {
  const root=useRef<THREE.Group>(null), body=useRef<THREE.Group>(null);
  const hips=useRef<(THREE.Group|null)[]>([]), knees=useRef<(THREE.Group|null)[]>([]), arms=useRef<(THREE.Group|null)[]>([]);
  const heart=useRef<THREE.Group>(null), alert=useRef<THREE.Group>(null);
  const phase=useRef(0);
  const skin=["#D49A72","#945D42","#DDBA93"][id], shirt=["#4B8B83","#B95542","#537DA8"][id], hair=["#603E2D","#30251F","#C3BCAC"][id];
  useFrame((_,delta)=>{
    const r=story.current.residents.find(r=>r.id===id),g=root.current,b=body.current;if(!g||!b)return;
    g.visible=!!r && r.area===(indoor?"cabin":"outdoor");if(!r||!g.visible)return;
    const dt=paused?0:Math.min(delta,.05);phase.current+=dt*(r.speed>.1?r.speed*2.4:3);
    const sitting=r.mode==="sitting" || r.mode==="petting" && r.resume==="sitting";
    const pet=r.mode==="petting", fleeing=r.mode==="fleeing", chasing=r.mode==="chasing", stride=r.speed>.1?Math.sin(phase.current)*.6:0;
    g.position.set(r.x,indoor?0:groundHeight(r.x,r.z),r.z);g.rotation.y=r.heading;
    b.position.y=THREE.MathUtils.damp(b.position.y,sitting?1.12:pet?.87:1.28,12,dt);
    b.rotation.x=THREE.MathUtils.damp(b.rotation.x,pet?.3:(chasing||fleeing)?.13:0,12,dt);
    hips.current.forEach((leg,i)=>{if(leg)leg.rotation.x=THREE.MathUtils.damp(leg.rotation.x,sitting?-Math.PI/2:pet?-.45:stride*(i?1:-1),14,dt);});
    knees.current.forEach(k=>{if(k)k.rotation.x=THREE.MathUtils.damp(k.rotation.x,sitting?Math.PI/2:pet?1.1:0,14,dt);});
    arms.current.forEach((arm,i)=>{if(arm)arm.rotation.x=THREE.MathUtils.damp(arm.rotation.x,pet?(i===0?-.8+Math.sin(phase.current*2)*.2:-.2):sitting?-.65:fleeing?-2.1+stride*.3:chasing?-1:stride*(i?-1:1)*.7,14,dt);});
    if(heart.current){heart.current.visible=pet;heart.current.position.y=3.5+Math.sin(phase.current)*.1;}
    if(alert.current)alert.current.visible=r.mode==="startled"||chasing||fleeing;
  });
  return <group ref={root} visible={false} name={`resident-${id}`}>
    <group ref={body} position={[0,1.28,0]}>
      <Ball at={[0,.57,0]} size={[.49,.68,.3]} color={shirt} />
      <Ball at={[0,.06,0]} size={[.42,.22,.28]} color="#344757" />
      <Ball at={[0,1.49,0]} size={[.4,.46,.37]} color={skin} />
      <Ball at={[0,1.73,-.075]} size={[.41,.28,.34]} color={hair} />
      {id===0 ? <><mesh position={[0,1.88,0]}><cylinderGeometry args={[.34,.43,.22,16]} /><meshStandardMaterial color="#D4AE66" /></mesh><Ball at={[0,1.78,.03]} size={[.59,.06,.5]} color="#D4AE66" /></> : id===1 ? <Ball at={[0,1.58,-.35]} size={[.27,.27,.2]} color={hair} /> : <Ball at={[0,1.84,0]} size={[.43,.2,.39]} color="#71835D" />}
      <Ball at={[0,1.43,.38]} size={[.095,.1,.1]} color={skin} />
      <Ball at={[0,1.27,.337]} size={[.12,.025,.035]} color="#684438" />
      {[-1,1].map((s,i)=><group key={s}>
        <Ball at={[s*.15,1.54,.335]} size={[.045,.057,.035]} color="#302A24" />
        <Ball at={[s*.39,1.45,0]} size={[.09,.14,.1]} color={skin} />
        <group position={[s*.25,0,0]} ref={el=>{hips.current[i]=el;}}>
          <Limb length={.59} color="#344757" width={.18} />
          <group position={[0,-.59,0]} ref={el=>{knees.current[i]=el;}}>
            <Limb length={.53} color="#344757" />
            <Ball at={[0,-.53,.1]} size={[.22,.16,.34]} color="#574335" />
          </group>
        </group>
        <group position={[s*.49,.96,0]} rotation={[0,0,s*.13]} ref={el=>{arms.current[i]=el;}}>
          <Limb length={.5} color={shirt} width={.18} />
          <group position={[0,-.47,0]} rotation={[-.22,0,0]}><Limb length={.48} color={skin} width={.13} /><Ball at={[0,-.5,0]} size={[.15,.18,.13]} color={skin} /></group>
        </group>
      </group>)}
      {[.3,.6,.9].map(y=><Ball key={y} at={[0,y,.3]} size={[.035,.035,.025]} color="#F1D7A1" />)}
    </group>
    <group ref={heart} visible={false}>
      <Ball at={[-.1,.07,0]} size={[.16,.16,.08]} color="#EB7E8A" /><Ball at={[.1,.07,0]} size={[.16,.16,.08]} color="#EB7E8A" />
      <mesh position={[0,-.07,0]} rotation={[0,0,Math.PI]}><coneGeometry args={[.23,.3,4]} /><meshBasicMaterial color="#EB7E8A" /></mesh>
    </group>
    <group ref={alert} position={[0,3.65,0]} visible={false}>
      <Ball at={[0,-.2,0]} size={[.08,.08,.08]} color="#F4C159" />
      <mesh position={[0,.07,0]}><capsuleGeometry args={[.075,.25,4,8]} /><meshBasicMaterial color="#F4C159" /></mesh>
    </group>
  </group>;
}
export function CabinResidentsScene({story,paused,indoor=true}:{story:RefObject<CabinStory>;paused:boolean;indoor?:boolean}) {
  const key=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(key.current){key.current.visible=indoor && !story.current.keyFound;key.current.position.set(story.current.key.x,.28,story.current.key.z);key.current.rotation.y=Math.sin(clock.elapsedTime)*.12;}});
  return <>
    {[0,1,2].map(id=><ResidentModel key={id} id={id} story={story} paused={paused} indoor={indoor} />)}
    <group ref={key} rotation={[-Math.PI/2,0,.4]}>
      <mesh><torusGeometry args={[.24,.07,8,20]} /><meshStandardMaterial color="#FFD46B" metalness={.6} roughness={.3} emissive="#AD7220" emissiveIntensity={.25} /></mesh>
      <mesh position={[.48,0,0]}><boxGeometry args={[.6,.1,.1]} /><meshStandardMaterial color="#FFD46B" metalness={.5} roughness={.3} /></mesh>
      {[.58,.76].map(x=><mesh key={x} position={[x,-.12,0]}><boxGeometry args={[.09,.22,.1]} /><meshStandardMaterial color="#FFD46B" /></mesh>)}
    </group>
  </>;
}
