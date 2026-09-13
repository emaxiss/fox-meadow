import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];
try {
 for(const [biome,mobile] of [['meadow',false],['snow',false],['snow',true]]) {
  const page=await browser.newPage();await page.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true}:{width:1400,height:950});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const interact=async()=>mobile?await page.tap('.cabin-portal'):await page.keyboard.press('e');
  const enter=async()=>{
   await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2);});
   await page.waitForFunction(()=>document.querySelector('.cabin-portal')?.textContent.includes('Enter'));await interact();await page.waitForFunction(()=>window.__meadow?.level().interior);
  };
  await page.goto(process.env.FOX_REVIEW_URL??'http://127.0.0.1:5176',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click(`.world-${biome}`);await page.waitForFunction(()=>window.__meadow);
  await enter();await wait(300);
  assert.equal((await page.evaluate(()=>window.__meadow.story())).residents.length,3);
  assert.deepEqual((await page.evaluate(()=>window.__meadow.story())).residents.filter(r=>r.area==='cabin').map(r=>r.mode),['sitting','walking']);
  // Grounded contact next to the stool, with enough clearance for the fox.
  await page.evaluate(()=>window.__meadow.teleport(-5.55,-1.1,Math.PI/2));
  await page.waitForFunction(()=>window.__meadow.story().residents[0].mode==='petting');
  await wait(400);await page.screenshot({path:`art/residents-review/${biome}-${mobile?'touch':'desktop'}-pet.png`});
  assert.equal((await page.evaluate(()=>window.__meadow.story())).chestOpen,false);
  const approach=await page.evaluate(()=>{const c=window.__meadow.level().solids.find(s=>s.kind==='chest');return{x:c.x,z:c.z-c.d/2-.8};});
  await page.evaluate(p=>window.__meadow.teleport(p.x,p.z),approach);await page.waitForSelector('.cabin-portal');await interact();
  await page.waitForFunction(()=>document.body.innerText.includes('Locked! Search'));
  assert.equal((await page.evaluate(()=>window.__meadow.story())).chestOpen,false);
  assert.ok((await page.evaluate(()=>window.__meadow.story())).residents.every(r=>r.mode!=='chasing'));
  await page.evaluate(()=>{const k=window.__meadow.story().key;window.__meadow.teleport(k.x,k.z);});await page.waitForFunction(()=>window.__meadow.story().keyFound);
  assert.equal((await page.evaluate(()=>window.__meadow.story())).chestOpen,false);
  // A voluntary round trip must preserve the key without making anyone hostile.
  await page.evaluate(()=>window.__meadow.teleport(0,-13));await page.waitForFunction(()=>document.querySelector('.cabin-portal')?.textContent.includes('Go outside'));await interact();await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior);
  await enter();assert.equal((await page.evaluate(()=>window.__meadow.story())).keyFound,true);
  await page.evaluate(p=>window.__meadow.teleport(p.x,p.z,0),approach);await page.waitForFunction(()=>document.body.innerText.includes('Unlock the big chest'));await interact();
  await page.waitForFunction(()=>window.__meadow.story().chestOpen);await wait(850);
  await page.screenshot({path:`art/residents-review/${biome}-${mobile?'touch':'desktop'}-open.png`});
  await page.waitForFunction(()=>window.__meadow?.story().residents.some(r=>r.area==='cabin' && r.mode==='chasing'));
  const savedCount=await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow'));
  // The doorway must still allow a voluntary escape after opening the chest.
  await page.evaluate(()=>window.__meadow.teleport(0,-13));await page.waitForFunction(()=>document.querySelector('.cabin-portal')?.textContent.includes('Go outside'));await interact();
  await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior);
  await enter();assert.equal((await page.evaluate(()=>window.__meadow.story())).chestOpen,true);
  // Let the chase run normally, without teleporting either resident.
  await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior,{timeout:20000});
  assert.ok(await page.evaluate(()=>document.body.innerText.includes('Your finds are safe')));
  assert.equal((await page.evaluate(()=>window.__meadow.level())).biome,biome);
  const returnPoint=await page.evaluate(()=>window.__meadow.player());assert.ok(Math.hypot(returnPoint.x+14,returnPoint.z+16.25)<.1);
  await enter();await wait(300);assert.equal((await page.evaluate(()=>window.__meadow.story())).chestOpen,true);assert.ok((await page.evaluate(()=>window.__meadow.story())).grace>0);
  assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),savedCount);
  // Complete collection during a review-only extended grace period, then use the real restart UI.
  await page.evaluate(()=>{window.__meadow.story().grace=60;});
  const finds=await page.evaluate(()=>window.__meadow.level().acorns);
  for(const a of finds){await page.evaluate(a=>window.__meadow.teleport(a.x,a.z),a);await wait(110);}
  await page.waitForSelector('.meadow-overlay-actions .save-btn');
  const pausedStory=await page.evaluate(()=>JSON.stringify(window.__meadow.story()));await wait(250);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__meadow.story())),pausedStory);
  const seed=await page.evaluate(()=>window.__meadow.level().seed);
  if(mobile)await page.tap('.meadow-overlay-actions .save-btn');else await page.click('.meadow-overlay-actions .save-btn');
  await page.waitForFunction(seed=>window.__meadow&&!window.__meadow.level().interior&&window.__meadow.level().seed!==seed,{},seed);
  await enter();const fresh=await page.evaluate(()=>window.__meadow.story());assert.equal(fresh.keyFound,false);assert.equal(fresh.chestOpen,false);
  assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),'0');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);results.push({biome,mobile,friendlyPet:true,lockedUntilKey:true,chaseAndCatch:true,roundTrip:true,restart:true,errors});console.log(results.at(-1));await page.close();
 }
 fs.writeFileSync('art/residents-review/results.json',JSON.stringify(results,null,2)+'\n');
} finally {await browser.close();}
