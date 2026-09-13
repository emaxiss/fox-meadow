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
  const enter=async()=>{
   await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2,0);});
   await page.waitForFunction(()=>document.querySelector('.cabin-portal')?.textContent.includes('Enter'));await interact();await page.waitForFunction(()=>window.__meadow?.level().interior);await wait(100);
  };
  const visibleCorrect=async()=>{
   const v=await page.evaluate(()=>({ids:window.__meadow.story().residents.map(r=>r.id),visible:window.__meadow.visibleResidents(),expected:window.__meadow.story().residents.filter(r=>r.area===(window.__meadow.level().interior?'cabin':'outdoor')).map(r=>r.id)}));
   assert.deepEqual(v.ids,[0,1,2]);assert.deepEqual(v.visible,v.expected);
  };
  await page.goto(process.env.FOX_REVIEW_URL??'http://127.0.0.1:5178',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click(`.world-${biome}`);await page.waitForFunction(()=>window.__meadow?.visibleResidents);await wait(300);
  await visibleCorrect();assert.deepEqual(await page.evaluate(()=>window.__meadow.visibleResidents()),[2]);
  await page.evaluate(()=>window.__meadow.teleport(20,-2,0));await wait(900);await page.screenshot({path:`art/population-review/${biome}-outside.png`});
  if(biome==='meadow'){
   await page.evaluate(()=>{const d=window.__meadow.dog();window.__meadow.teleport(d.x-2,d.z);});await page.waitForFunction(()=>window.__meadow.dog().mode==='waking');
   await page.evaluate(()=>{const d=window.__meadow.dog();window.__meadow.teleport(d.x-5,d.z);});await page.waitForFunction(()=>window.__meadow.dog().mode==='chasing');
   assert.ok(await page.evaluate(()=>window.__meadow.story().residents.every(r=>r.mode!=='chasing')));
  }
  await enter();await visibleCorrect();
  const outdoorsBefore=await page.evaluate(()=>({...window.__meadow.story().residents[2]}));
  await page.waitForFunction(before=>{const r=window.__meadow.story().residents[2];return Math.hypot(r.x-before.x,r.z-before.z)>.1;},{timeout:8000},outdoorsBefore);
  const outdoorsAfter=await page.evaluate(()=>({...window.__meadow.story().residents[2]}));
  assert.ok(Math.hypot(outdoorsBefore.x-outdoorsAfter.x,outdoorsBefore.z-outdoorsAfter.z)>.1);
  // Expire visits, not positions: both indoor people must physically find and walk to the door.
  await page.evaluate(()=>{window.__meadow.story().residents.forEach(r=>{r.visitTime=r.area==='cabin'?0:150;});window.__meadow.teleport(3,-7,0);});
  await page.waitForFunction(()=>window.__meadow.story().residents.every(r=>r.area==='outdoor'),{timeout:30000});await wait(200);
  await visibleCorrect();assert.deepEqual(await page.evaluate(()=>window.__meadow.visibleResidents()),[]);
  await page.screenshot({path:`art/population-review/${biome}-empty-cabin.png`});
  // The empty cabin gives the fox time to open and loot the chest without an invisible chase.
  await page.evaluate(()=>{const k=window.__meadow.story().key;window.__meadow.teleport(k.x,k.z);});await page.waitForFunction(()=>window.__meadow.story().keyFound);
  await page.evaluate(()=>window.__meadow.teleport(-10,-12.2,0));await page.waitForFunction(()=>document.body.innerText.includes('Unlock the big chest'));await interact();await page.waitForFunction(()=>window.__meadow.story().chestOpen);
  await page.waitForFunction(()=>document.querySelector('.cabin-portal')?.textContent.includes('Grab valuables'));await interact();await page.waitForFunction(()=>window.__meadow.story().valuablesTaken);
  await wait(1200);assert.ok(await page.evaluate(()=>window.__meadow.story().residents.every(r=>r.mode!=='chasing'&&r.mode!=='startled')));
  // Place the third person's outing at its porch endpoint, then let the real doorway transition run.
  await page.evaluate(()=>{const r=window.__meadow.story().residents[2];Object.assign(r,{x:-14,z:-16.25,target:{x:-14,z:-16.25},intent:'enter',mode:'walking',timer:0,visitTime:100,outdoorRoute:undefined});});
  await page.waitForFunction(()=>window.__meadow.story().residents[2].area==='cabin',{timeout:10000});await wait(200);await visibleCorrect();
  assert.deepEqual(await page.evaluate(()=>window.__meadow.visibleResidents()),[2]);
  await page.waitForFunction(()=>window.__meadow.story().residents[2].mode==='chasing');
  await page.screenshot({path:`art/population-review/${biome}-third-person.png`});
  await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior,{timeout:20000});await wait(150);await visibleCorrect();
  assert.ok(await page.$eval('.chest-valuables',e=>e.textContent.includes('3/3')));
  const shared=await page.evaluate(()=>window.__meadow.story().residents.map(r=>({id:r.id,area:r.area,x:r.x,z:r.z})));
  await enter();await visibleCorrect();const after=await page.evaluate(()=>window.__meadow.story().residents);
  after.forEach((r,i)=>{assert.equal(r.id,shared[i].id);assert.equal(r.area,shared[i].area);assert.ok(Math.hypot(r.x-shared[i].x,r.z-shared[i].z)<2);});
  await page.evaluate(()=>{window.__meadow.story().grace=60;});
  for(const a of await page.evaluate(()=>window.__meadow.level().acorns)){await page.evaluate(a=>window.__meadow.teleport(a.x,a.z),a);await wait(110);}
  await page.waitForSelector('.meadow-overlay-actions .save-btn');
  const paused=await page.evaluate(()=>JSON.stringify(window.__meadow.story()));await wait(250);assert.equal(await page.evaluate(()=>JSON.stringify(window.__meadow.story())),paused);
  await page.click('.meadow-overlay-actions .save-btn');await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior);await wait(150);await visibleCorrect();
  assert.deepEqual(await page.evaluate(()=>window.__meadow.story().residents.map(r=>r.area)),['cabin','cabin','outdoor']);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
  results.push({biome,mobile,threeSharedPeople:true,offscreenMovement:true,emptyCabin:true,doorTravel:true,thirdResidentChase:true,persistenceAndReset:true,dogProximity:biome==='meadow',errors});console.log(results.at(-1));await page.close();
 }
 fs.writeFileSync('art/population-review/results.json',JSON.stringify(results,null,2)+'\n');
}finally{await browser.close();}
