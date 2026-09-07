import { Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useThree } from "@react-three/fiber";
import { MeadowAnimal } from "../../src/world/WorldScene";
import { START_DOG, type DogMode, type DogState } from "../../src/world/dog";
function Camera() { const { camera } = useThree(); useEffect(() => { camera.lookAt(0, 0.7, 0); }, [camera]); return null; }
function Dog({mode}: {mode: DogMode}) { const dog = useRef<DogState>({...START_DOG,x:0,z:0,heading:0}); useEffect(()=>{dog.current={...dog.current,mode,speed:mode==='wandering'?1.3:mode==='chasing'?8.4:0,wakeTime:0.5};},[mode]);return <MeadowAnimal animal={dog} kind="Dog"/>; }
export function Review() { const [mode,setMode]=useState<DogMode>('sleeping');useEffect(()=>{Object.assign(window,{dogReview:setMode});},[]);return <><h1>Dog · {mode}</h1><div id="stage"><Canvas orthographic camera={{position:[0,3.5,14],zoom:115}}><Camera/><ambientLight intensity={1.1}/><directionalLight position={[4,6,5]} intensity={1.8}/><Suspense fallback={null}>{[0,-0.65,-Math.PI/2,Math.PI].map((r,i)=><group key={i} position={[(i-1.5)*3,0,0]} rotation={[0,r,0]}><Dog mode={mode}/></group>)}</Suspense></Canvas></div><div className="labels"><span>Front</span><span>Three-quarter</span><span>Side</span><span>Rear</span></div></>; }
createRoot(document.getElementById('root')!).render(<Review/>);
