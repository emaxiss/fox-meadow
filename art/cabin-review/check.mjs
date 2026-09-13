import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try {
 const page=await browser.newPage();await page.setViewport({width:1400,height:950});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.FOX_REVIEW_URL ?? 'http://127.0.0.1:5175',{waitUntil:'networkidle0'});await page.click('.tile-explore');
 const results=[];
 for(const biome of ['meadow','snow']) {
  await page.click(`.world-${biome}`);await page.waitForFunction(()=>window.__meadow?.level);
  const outside=await page.evaluate(()=>window.__meadow.level());
  const cabin=outside.solids[0], door={x:cabin.x,z:cabin.z-cabin.d/2-1};
  await page.evaluate(()=>{const a=window.__meadow.level().acorns[0];window.__meadow.teleport(a.x,a.z);});await wait(250);
  const outdoorCount=await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow'));
  await page.evaluate(()=>window.__meadow.teleport(-14,-23,0));await wait(1500);
  await page.screenshot({path:`art/cabin-review/${biome}-exterior.png`});
  await page.evaluate(d=>window.__meadow.teleport(d.x,d.z-1,0),door);await page.waitForSelector('.cabin-portal');
  await page.keyboard.press('e');await page.waitForFunction(()=>window.__meadow?.level().interior);await wait(1400);
  const inside=await page.evaluate(()=>window.__meadow.level());
  console.log(biome,'interior finds:',inside.acorns.length);
  assert.equal(inside.acorns.length,24);
  assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),'0');
  const spawned=await page.evaluate(()=>window.__meadow.player());assert.ok(Math.hypot(spawned.x,spawned.z+10.5)<.01);
  await page.screenshot({path:`art/cabin-review/${biome}-interior.png`});
  const start=await page.evaluate(()=>window.__meadow.player());
  await page.keyboard.down('w');await wait(600);await page.keyboard.up('w');
  assert.ok((await page.evaluate(()=>window.__meadow.player())).z>start.z+1);
  await page.keyboard.down(' ');await wait(150);assert.ok((await page.evaluate(()=>window.__meadow.player())).y>.1);await page.keyboard.up(' ');await wait(1000);
  for(const kind of ['fish','acorn']) {const a=inside.acorns.find(a=>a.kind===kind);await page.evaluate(a=>window.__meadow.teleport(a.x,a.z),a);await wait(180);}
  const indoorCount=await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow'));assert.ok(Number(indoorCount)>=2);
  await page.evaluate(()=>window.__meadow.teleport(0,-13,Math.PI));await page.waitForSelector('.cabin-portal');await page.click('.cabin-portal');
  await page.waitForFunction(()=>window.__meadow && !window.__meadow.level().interior);await wait(200);
  assert.equal((await page.evaluate(()=>window.__meadow.level())).seed,outside.seed);
  assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),outdoorCount);
  const returned=await page.evaluate(()=>window.__meadow.player());assert.ok(Math.hypot(returned.x-door.x,returned.z-(door.z-2))<.1);
  await page.evaluate(d=>window.__meadow.teleport(d.x,d.z-1),door);await page.waitForSelector('.cabin-portal');await page.click('.cabin-portal');
  await page.waitForFunction(()=>window.__meadow?.level().interior);await wait(200);
  assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),indoorCount);
  for(const a of inside.acorns) {await page.evaluate(a=>window.__meadow.teleport(a.x,a.z),a);await wait(140);}
  await page.waitForFunction(()=>document.body.innerText.includes('All 24 treasures found!'));
  await page.screenshot({path:`art/cabin-review/${biome}-complete.png`});
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith('Go outside')).click());
  await page.waitForFunction(()=>window.__meadow && !window.__meadow.level().interior);
  assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),outdoorCount);
  await page.keyboard.down('w');await wait(400);await page.keyboard.up('w');
  assert.ok((await page.evaluate(()=>window.__meadow.player())).z<door.z-2.5);
  await page.click('.runner-header .back-btn');await page.waitForSelector('.world-options');
  results.push({biome,interiorFinds:24,outdoorCount,indoorCount,preserved:true});
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync('art/cabin-review/results.json',JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));
} catch(error) {console.error(error);throw error;} finally {await browser.close();}
