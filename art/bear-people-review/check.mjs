import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];
try {
 for(const [biome,mobile] of [['meadow',false],['snow',true]]) {
  const page=await browser.newPage();await page.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true}:{width:1400,height:950});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const interact=async()=>mobile?page.tap('.cabin-portal'):page.keyboard.press('e');
  await page.goto(process.env.FOX_REVIEW_URL??'http://127.0.0.1:5179',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click(`.world-${biome}`);await page.waitForFunction(()=>window.__meadow?.bearTarget);
  await page.evaluate(()=>{
   const b=window.__meadow.bear(),r=window.__meadow.story().residents[2];
   window.__meadow.teleport(b.x+6,b.z-6,0);
   Object.assign(r,{x:b.x+1.8,z:b.z,area:'outdoor',mode:'walking',heading:Math.PI/2,timer:0,bearCooldown:0,visitTime:100,target:{x:b.x+4,z:b.z},intent:'wander',outdoorRoute:undefined});
  });
  await page.waitForFunction(()=>window.__meadow.bearTarget()?.kind==='resident');
  assert.equal(await page.evaluate(()=>window.__meadow.bearTarget().id),2);
  await page.waitForFunction(()=>window.__meadow.bear().mode==='chasing');
  await page.waitForFunction(()=>window.__meadow.story().residents[2].mode==='fleeing'&&window.__meadow.story().residents[2].speed>1);
  assert.ok(await page.evaluate(()=>document.body.innerText.includes('chasing a visitor')));
  // Face along the chase so both actors fit in the narrow touch viewport.
  await page.evaluate(()=>{
   const b=window.__meadow.bear(),r=window.__meadow.story().residents[2];
   const angle=Math.atan2(r.x-b.x,r.z-b.z),dx=Math.sin(angle),dz=Math.cos(angle);
   window.__meadow.teleport(b.x-dx*6+dz*3,b.z-dz*6-dx*3,angle);
  });
  await wait(500);
  await page.screenshot({path:`art/bear-people-review/${biome}-chase.png`});
  const fox=await page.evaluate(()=>window.__meadow.player());
  // Put the existing target in contact during the real chase to exercise catch routing.
  await page.evaluate(()=>{const b=window.__meadow.bear(),r=window.__meadow.story().residents[2];r.x=b.x+.15;r.z=b.z;});
  await page.waitForFunction(()=>window.__meadow.story().residents[2].area==='cabin');
  assert.deepEqual(await page.evaluate(()=>window.__meadow.story().residents.map(r=>r.id)),[0,1,2]);
  const after=await page.evaluate(()=>window.__meadow.player());assert.ok(Math.hypot(after.x-fox.x,after.z-fox.z)<.1);
  assert.equal(await page.evaluate(()=>window.__meadow.bearTarget()),null);
  assert.ok(await page.evaluate(()=>document.body.innerText.includes('visitor fled back to the cabin')));
  // Trigger a new encounter outdoors while the fox is inside, then return mid-chase.
  await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2);});
  await page.waitForFunction(()=>document.querySelector('.cabin-portal')?.textContent.includes('Enter'));await interact();await page.waitForFunction(()=>window.__meadow?.level().interior);
  await page.evaluate(()=>{
   const b=window.__meadow.bear(),r=window.__meadow.story().residents[2];
   Object.assign(b,{x:-17,z:10,mode:'sleeping',speed:0,chaseTime:0,wakeTime:0,navigation:undefined});
   Object.assign(r,{x:-15.2,z:10,area:'outdoor',mode:'walking',heading:Math.PI/2,timer:0,bearCooldown:0,visitTime:100,target:{x:-13,z:10},intent:'wander',outdoorRoute:undefined});
  });
  await page.waitForFunction(()=>window.__meadow.bearTarget()?.kind==='resident' && window.__meadow.bear().mode==='chasing');
  assert.ok(await page.evaluate(()=>window.__meadow.level().interior));
  await page.evaluate(()=>window.__meadow.teleport(0,-13));await page.waitForFunction(()=>document.querySelector('.cabin-portal')?.textContent.includes('Go outside'));await interact();
  await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior);
  await page.waitForFunction(()=>document.body.innerText.includes('chasing a visitor'));
  assert.equal(await page.evaluate(()=>window.__meadow.bearTarget()?.kind),'resident');
  assert.equal(await page.evaluate(()=>window.__meadow.story().residents[2].mode),'fleeing');
  await page.waitForFunction(()=>window.__meadow.bearTarget()===null,{timeout:20000});
  assert.deepEqual(await page.evaluate(()=>window.__meadow.story().residents.map(r=>r.id)),[0,1,2]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
  results.push({biome,mobile,personFlees:true,bearChasesPerson:true,catchDoesNotResetFox:true,offscreenEncounter:true,targetSurvivesDoorway:true,errors});console.log(results.at(-1));await page.close();
 }
 fs.writeFileSync('art/bear-people-review/results.json',JSON.stringify(results,null,2)+'\n');
}finally{await browser.close();}
