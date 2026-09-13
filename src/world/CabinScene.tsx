import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CABIN, CABIN_EXTERIOR_SCALE, CABIN_FURNITURE } from "./cabin";
import type { CabinStory } from "./cabinResidents";
import { groundHeight, type Level } from "./world";

type Vec = [number, number, number];
function Box({ at, size, color, rotation = [0,0,0] }: { at: Vec; size: Vec; color: string; rotation?: Vec }) {
  return <mesh position={at} rotation={rotation} castShadow receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={.85} /></mesh>;
}
function Log({ at, length, alongZ = false, color = "#885337" }: { at: Vec; length: number; alongZ?: boolean; color?: string }) {
  return <mesh position={at} rotation={alongZ ? [Math.PI/2,0,0] : [0,0,Math.PI/2]} castShadow receiveShadow>
    <cylinderGeometry args={[.3,.3,length,10]} /><meshStandardMaterial color={color} roughness={1} />
  </mesh>;
}
function Window({ at, snow = false }: { at: Vec; snow?: boolean }) {
  return <group position={at}>
    <Box at={[0,0,0]} size={[2.4,2.3,.2]} color="#513823" />
    <mesh position={[0,0,-.12]}><planeGeometry args={[2,1.9]} /><meshBasicMaterial color={snow ? "#B7DCEC" : "#D9E9B7"} side={THREE.DoubleSide} /></mesh>
    <Box at={[0,0,-.2]} size={[.12,2.1,.12]} color="#E7C998" />
    <Box at={[0,0,-.2]} size={[2.2,.12,.12]} color="#E7C998" />
  </group>;
}
function Lamp({ at }: { at: Vec }) {
  return <group position={at}>
    <Box at={[0,0,0]} size={[.55,.8,.5]} color="#634D35" />
    <mesh position={[0,0,-.27]}><planeGeometry args={[.36,.54]} /><meshBasicMaterial color="#FFE1A0" /></mesh>
  </group>;
}

export function CabinExterior({ snow }: { snow: boolean }) {
  const {x,z}=CABIN;
  const w = CABIN.w / CABIN_EXTERIOR_SCALE, d = CABIN.d / CABIN_EXTERIOR_SCALE;
  return <group position={[x,groundHeight(x,z),z]} scale={CABIN_EXTERIOR_SCALE}>
    <Box at={[0,-.2,0]} size={[12.6,.9,10.6]} color="#9A9587" />
    <Box at={[0,-.05,-6.1]} size={[5,.22,2]} color="#BA8A52" />
    {Array.from({length:8},(_,i)=><group key={i}>
      <Log at={[-4,.4+i*.55,-5]} length={4.4} color={i%2 ? "#8F5B3B" : "#A06A45"} />
      <Log at={[4,.4+i*.55,-5]} length={4.4} />
      <Log at={[0,.4+i*.55,5]} length={12.5} />
      {[-1,1].map(side=><Log key={side} at={[side*6,.4+i*.55,0]} length={10.8} alongZ />)}
    </group>)}
    <Box at={[0,1.65,-5.12]} size={[3.4,3.3,.2]} color="#302820" />
    <Box at={[0,1.6,-5.27]} size={[2.7,3.1,.13]} color="#476B62" />
    {[ -.95,-.48,0,.48,.95 ].map(v=><Box key={v} at={[v,1.6,-5.35]} size={[.035,3,.035]} color="#314E46" />)}
    <mesh position={[.9,1.55,-5.45]}><sphereGeometry args={[.12,12,8]} /><meshStandardMaterial color="#E5B95E" metalness={.5} roughness={.4} /></mesh>
    <Window at={[-4,2.5,-5.4]} /><Window at={[4,2.5,-5.4]} />
    <Lamp at={[2.1,2.7,-5.55]} />
    <Box at={[0,4.5,0]} size={[12.5,.4,10.8]} color="#6D4230" />
    {[-5,5].map(end=><mesh key={end} position={[0,4.5,end]} castShadow>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array([-6,0,0,6,0,0,0,2.55,0]),3]} /></bufferGeometry>
      <meshStandardMaterial color="#9F714A" side={THREE.DoubleSide} flatShading />
    </mesh>)}
    {[-1,1].map(side=><group key={side}>
      <Box at={[side*3.25,5.8,0]} size={[7.5,.35,d+2]} color={snow ? "#E8F1F5" : "#48675A"} rotation={[0,0,-side*.37]} />
      {[ -5.7,5.7 ].map(end=><Box key={end} at={[side*3.25,5.65,end]} size={[7.5,.3,.3]} color="#D7B37B" rotation={[0,0,-side*.37]} />)}
    </group>)}
    <Box at={[3.4,6.2,2.8]} size={[1.3,3,1.4]} color="#8C8880" />
    <Box at={[3.4,7.75,2.8]} size={[1.7,.3,1.8]} color={snow ? "#F2F6F8" : "#B5AA98"} />
    <Box at={[0,3.65,-5.4]} size={[2.8,.4,.25]} color="#E8C58B" />
    {/* A little fish emblem over the door. */}
    <mesh position={[0,3.65,-5.58]} scale={[.43,.12,.05]}><sphereGeometry args={[1,16,8]} /><meshStandardMaterial color="#537F7D" /></mesh>
    <Box at={[0,-.15,-8.3]} size={[w*.28,.08,2]} color={snow ? "#B5CDDA" : "#D8C094"} />
  </group>;
}

function Furniture({ item, story }: { item: typeof CABIN_FURNITURE[number]; story?: RefObject<CabinStory> }) {
  const {kind,x,z,w,d}=item;
  return <group position={[x,0,z]}>
    {kind === "table" && <>
      <Box at={[0,2,0]} size={[w,.3,d]} color="#BD8B50" />
      {[-1,1].flatMap(s=>[-1,1].map(t=><Box key={`${s},${t}`} at={[s*(w/2-.4),1,t*(d/2-.4)]} size={[.35,2,.35]} color="#705038" />))}
      <Box at={[0,2.18,0]} size={[1.2,.04,d-.2]} color="#648577" />
      {[-1,1].map(s=><mesh key={s} position={[s*1.1,2.22,0]}><cylinderGeometry args={[.47,.47,.06,20]} /><meshStandardMaterial color="#EEE0BA" /></mesh>)}
      <mesh position={[0,2.45,.4]}><sphereGeometry args={[.34,16,10]} /><meshStandardMaterial color="#CA784D" /></mesh>
    </>}
    {kind === "bed" && <>
      <Box at={[0,.55,0]} size={[w,1,d]} color="#805638" />
      <Box at={[0,1.15,0]} size={[w-.25,.4,d-.25]} color="#F2DFBC" />
      <Box at={[0,1.4,-.8]} size={[w-.2,.18,d-1.8]} color={z>5 ? "#A76652" : "#5F8F8A"} />
      <Box at={[0,1.48,d/2-1]} size={[w-1,.35,1.3]} color="#FFF0D1" />
      <Box at={[0,1.1,d/2]} size={[w,.9,.22]} color="#6F4C31" />
    </>}
    {kind === "hearth" && <>
      <Box at={[0,.15,0]} size={[w,.3,d]} color="#81796D" />
      {[-1,1].map(s=><Box key={s} at={[s*2,1.65,.6]} size={[1.2,3.2,2]} color="#979083" />)}
      <Box at={[0,3.4,.6]} size={[5.4,.7,2.5]} color="#B5A38A" />
      <Box at={[0,1.5,1.1]} size={[3,3,.3]} color="#403B33" />
      <Log at={[0,.55,-.2]} length={2.7} color="#59402C" />
      <mesh position={[0,1,-.2]}><coneGeometry args={[.6,1.6,7]} /><meshBasicMaterial color="#F5AD45" /></mesh>
      <mesh position={[.35,.7,-.5]}><coneGeometry args={[.35,1.1,7]} /><meshBasicMaterial color="#FFE3A0" /></mesh>
      <pointLight position={[0,2,-1]} color="#FFC578" intensity={12} distance={13} decay={2} />
    </>}
    {(kind === "pantry" || kind === "books") && <>
      <Box at={[0,1.8,d/2]} size={[w,3.6,.22]} color="#715037" />
      {[-1,1].map(s=><Box key={s} at={[s*w/2,1.8,0]} size={[.2,3.6,d]} color="#8F643E" />)}
      {[.25,1.5,2.75,3.65].map((y,i)=><group key={y}>
        <Box at={[0,y,0]} size={[w,.15,d]} color="#BC8B54" />
        {i<3 && [-.7,0,.7].map((v,j)=><Box key={v} at={[v,y+.38,-d/2+.45]} size={[.45,.6,.65]} color={["#638C80","#D7B276","#B46B51"][(i+j)%3]} />)}
      </group>)}
    </>}
    {kind === "chair" && <>
      <Box at={[0,.8,0]} size={[w,1,d]} color="#BD8E57" />
      <Box at={[0,1.4,-.15]} size={[w,.3,d]} color="#859B74" />
      <Box at={[0,2,d/2-.2]} size={[w,1.4,.5]} color="#859B74" />
    </>}
    {kind === "stool" && <>
      <mesh position={[0,.95,0]} castShadow><cylinderGeometry args={[.65,.65,.2,16]} /><meshStandardMaterial color="#C99961" /></mesh>
      {[-1,1].flatMap(x=>[-1,1].map(z=><Box key={`${x}${z}`} at={[x*.38,.45,z*.38]} size={[.16,.9,.16]} color="#795435" />))}
    </>}
    {kind === "chest" && <TreasureChest w={w} d={d} story={story} />}
  </group>;
}

function TreasureChest({w,d,story}:{w:number;d:number;story?:RefObject<CabinStory>}) {
  const lid=useRef<THREE.Group>(null), lock=useRef<THREE.Group>(null), valuables=useRef<THREE.Group>(null);
  useFrame((_,delta)=>{
    if(lid.current)lid.current.rotation.x=THREE.MathUtils.damp(lid.current.rotation.x,story?.current.chestOpen?1.3:0,5,Math.min(delta,.05));
    if(lock.current)lock.current.visible=!story?.current.chestOpen;
    if(valuables.current)valuables.current.visible=!!story?.current.chestOpen && !story.current.valuablesTaken;
  });
  return <>
    <Box at={[0,.18,0]} size={[w-.3,.36,d-.3]} color="#755033" />
    {[-1,1].map(s=><group key={s}>
      <Box at={[s*(w/2-.13),1.05,0]} size={[.26,1.8,d]} color="#A6753F" />
      <Box at={[0,1.05,s*(d/2-.13)]} size={[w,1.8,.26]} color="#A6753F" />
      <Box at={[s*w*.3,1,-d/2-.03]} size={[.22,1.8,.08]} color="#D2AE60" />
    </group>)}
    <group ref={valuables} visible={false}>
      {Array.from({length:7},(_,i)=><mesh key={i} position={[-1.15+(i%3)*.14,.5+i*.085,(i%2)*.1]} castShadow>
        <cylinderGeometry args={[.38,.38,.085,20]} /><meshStandardMaterial color="#FFD364" metalness={.65} roughness={.25} emissive="#D79921" emissiveIntensity={.2} />
      </mesh>)}
      {["#E85A73","#63B9F5"].map((color,i)=><mesh key={color} position={[.1+i*1.15,.94,0]} rotation={[.15,i*.6,.12]} scale={[.55,.65,.45]} castShadow>
        <octahedronGeometry args={[1]} /><meshStandardMaterial color={color} metalness={.25} roughness={.15} emissive={color} emissiveIntensity={.25} />
      </mesh>)}
    </group>
    <group ref={lid} position={[0,1.95,d/2]}>
      <Box at={[0,.16,-d/2]} size={[w+.12,.32,d+.12]} color="#B98748" />
      {[-1,1].map(s=><Box key={s} at={[s*w*.3,.34,-d/2]} size={[.24,.07,d+.14]} color="#D2AE60" />)}
    </group>
    <group ref={lock} position={[0,1.72,-d/2-.1]}>
      <Box at={[0,0,0]} size={[.5,.65,.14]} color="#E2BC60" />
      <Box at={[0,-.05,-.085]} size={[.07,.19,.03]} color="#56472F" />
    </group>
  </>;
}

export function CabinInterior({ snow, story }: { snow: boolean; story?: RefObject<CabinStory> }) {
  return <group>
    <Box at={[0,-.25,1]} size={[29,.5,33]} color="#B68753" />
    {Array.from({length:33},(_,i)=><Box key={i} at={[0,.015,i-15]} size={[28.7,.035,.035]} color="#91633D" />)}
    {/* Open ceiling and low near wall keep the room readable from the follow camera. */}
    {Array.from({length:8},(_,i)=><group key={i}>
      <Log at={[0,.3+i*.55,17]} length={29} color={i%2 ? "#9F714A" : "#AB7B50"} />
      {[-1,1].map(side=><Log key={side} at={[side*14,.3+i*.55,1]} length={32} alongZ color="#9F714A" />)}
    </group>)}
    {[-1,1].map(s=><Log key={s} at={[s*8,.3,-15]} length={12} />)}
    <Box at={[0,.025,-13.5]} size={[4,.04,2.6]} color="#6C8F7D" />

    {[-1,1].map(s=><Box key={s} at={[s*1.85,1.8,-15]} size={[.3,3.6,.4]} color="#6D4C33" />)}
    <Box at={[0,3.6,-15]} size={[4,.35,.4]} color="#6D4C33" />
    <Lamp at={[-2.7,2.6,-14.8]} />
    <Box at={[0,.035,3]} size={[6,.06,12]} color="#778F79" />
    <Box at={[0,.075,3]} size={[5.5,.015,11.5]} color="#8EA088" />
    {[-7,7].map(x=><Window key={x} at={[x,2.8,16.55]} snow={snow} />)}
    {CABIN_FURNITURE.map(item=><Furniture key={`${item.kind}${item.z}`} item={item} story={story} />)}
    <hemisphereLight args={["#FFE5B5","#B38A60",1.5]} />
  </group>;
}

export function FishFinds({ level, collected }: { level: Level; collected: RefObject<Set<number>> }) {
  const groups=useRef<(THREE.Group|null)[]>([]);
  const finds=level.acorns.filter(a=>a.kind==="fish");
  useFrame(({clock})=>{
    finds.forEach((a,i)=>{
      const g=groups.current[i];if(!g) return;
      g.visible=!collected.current.has(a.id);
      g.position.set(a.x,.6+Math.sin(clock.elapsedTime*2+i)*.12,a.z);
      g.rotation.y=clock.elapsedTime*.8+i;
    });
  });
  return <>{finds.map((a,i)=><group key={a.id} ref={el=>{groups.current[i]=el;}}>
    <mesh scale={[.65,.3,.24]} castShadow><sphereGeometry args={[1,16,10]} /><meshStandardMaterial color="#62BBC5" roughness={.45} /></mesh>
    <mesh position={[-.65,0,0]} rotation={[0,0,Math.PI/2]} scale={[1,1,.35]} castShadow><coneGeometry args={[.4,.5,3]} /><meshStandardMaterial color="#E8AB68" /></mesh>
    {[-1,1].map(s=><mesh key={s} position={[.34,.1,s*.21]}><sphereGeometry args={[.065,10,8]} /><meshStandardMaterial color="#243E3B" /></mesh>)}
    <mesh position={[0,.3,0]} scale={[1,1,.25]}><coneGeometry args={[.22,.3,3]} /><meshStandardMaterial color="#E8AB68" /></mesh>
  </group>)}</>;
}
