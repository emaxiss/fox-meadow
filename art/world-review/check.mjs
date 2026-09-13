import puppeteer from 'puppeteer';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const results=[];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try {
 const page=await browser.newPage(); await page.setViewport({width:1400,height:900});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.FOX_REVIEW_URL ?? 'http://127.0.0.1:5173',{waitUntil:'networkidle0'});
 await page.click('.tile-explore'); await page.waitForSelector('.world-options');
 await page.screenshot({path:'art/world-review/world-picker.png'});
 for(const biome of ['meadow','snow']) {
  await page.click(`.world-${biome}`); await page.waitForFunction(()=>window.__meadow?.level);
  await delay(1800);await page.screenshot({path:`art/world-review/${biome}-spawn.png`});
  const level=await page.evaluate(()=>window.__meadow.level());
  assert.equal(level.biome,biome); assert.equal(level.acorns.length,36);
  // Real keyboard movement and jump are independent of the teleport hook.
  const start=await page.evaluate(()=>window.__meadow.player());
  await page.keyboard.down('w');await delay(600);await page.keyboard.up('w');
  const walked=await page.evaluate(()=>window.__meadow.player()); assert.ok(Math.hypot(walked.x-start.x,walked.z-start.z)>1);
  await page.keyboard.down(' ');await delay(180);const jumped=await page.evaluate(()=>window.__meadow.player());await page.keyboard.up(' ');assert.ok(jumped.y>.2);await delay(800);
  await page.mouse.move(700,460);await page.mouse.down();await page.mouse.move(900,490,{steps:12});await page.mouse.up();await page.mouse.wheel({deltaY:-150});
  // Get-up, chase and caught feedback in the real render loop.
  if(biome==='meadow') {
   await page.evaluate(()=>{const d=window.__meadow.dog();window.__meadow.teleport(d.x-2,d.z,Math.PI/2);});
   await page.waitForFunction(()=>window.__meadow.dog().mode==='waking');
   await page.evaluate(()=>{const d=window.__meadow.dog();window.__meadow.teleport(d.x-5,d.z,Math.PI/2);});
   await page.waitForFunction(()=>window.__meadow.dog().mode==='chasing');
   await page.screenshot({path:'art/world-review/dog-chase.png'});
   await page.waitForFunction(()=>document.body.innerText.includes('The dog caught you'),{timeout:20000});
  } else {
   await page.evaluate(()=>window.__meadow.teleport(-21,10,Math.PI/2));await delay(1500);
   await page.screenshot({path:'art/world-review/polar-sleeping.png'});
   await page.evaluate(()=>window.__meadow.teleport(-19,10,Math.PI/2));
   await page.waitForFunction(()=>window.__meadow.bear().mode==='waking');
   await page.evaluate(()=>window.__meadow.teleport(-22,10,Math.PI/2));
   await page.waitForFunction(()=>window.__meadow.bear().mode==='chasing');
   await page.screenshot({path:'art/world-review/polar-chasing.png'});
   await page.waitForFunction(()=>document.body.innerText.includes('polar bear got you'),{timeout:20000});
   assert.equal((await page.evaluate(()=>window.__meadow.dog())).idleTime,0);
  }
  // Every find, actual collision/pickup loop, dynamic totals and completion.
  for(const item of level.acorns) {
   await page.evaluate(a=>window.__meadow.teleport(a.x,a.z),item);
   await delay(130);
  }
  await page.waitForFunction(()=>document.body.innerText.includes('All 36 treasures found!'));
  assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),'36');
  await page.screenshot({path:`art/world-review/${biome}-complete.png`});
  await page.click('.meadow-overlay-actions .save-btn');
  await page.waitForFunction(old=>window.__meadow && window.__meadow.level().seed!==old,{},level.seed);
  const fresh=await page.evaluate(()=>({level:window.__meadow.level(),player:window.__meadow.player(),bear:window.__meadow.bear(),dog:window.__meadow.dog()}));
  assert.notDeepEqual(fresh.level.acorns,level.acorns);
  assert.ok(Math.hypot(fresh.player.x,fresh.player.z)<.01);
  assert.equal(fresh.bear.mode,'sleeping');assert.equal(fresh.dog.mode,'sleeping');
  assert.ok(Number(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')))<=1);
  await page.keyboard.down('w');await delay(600);await page.keyboard.up('w');
  assert.ok(Math.hypot(...await page.evaluate(()=>{const p=window.__meadow.player();return[p.x,p.z];}))>1);
  await page.click('.runner-header .back-btn');await page.waitForSelector('.world-options');
  results.push({biome,seed:level.seed,finds:36,checks:['keyboard walk','jump','camera drag and zoom','animal warning/chase/catch','all pickups','completion','fresh layout and reset','keyboard movement after restart']});
 }
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await page.waitForSelector('.tile-explore');await page.click('.tile-explore');await page.waitForSelector('.world-options');
 await page.screenshot({path:'art/world-review/mobile-picker.png'});
 for(const biome of ['meadow','snow']) {
  await page.click(`.world-${biome}`);await page.waitForFunction(()=>window.__meadow?.level);await delay(1500);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const box=await page.$eval('.meadow-frame',e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};});
  const client=await page.createCDPSession();const x=Math.round(box.width*.25), y=Math.round(box.y+box.height*.65);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-50,id:1}]});
  await delay(800);await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(Math.hypot(...await page.evaluate(()=>{const p=window.__meadow.player();return[p.x,p.z];}))>1);
  await page.screenshot({path:`art/world-review/mobile-${biome}.png`});
  await page.click('.runner-header .back-btn');await page.waitForSelector('.world-options');
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync('art/world-review/results.json',JSON.stringify({results,mobile:['meadow','snow'],errors},null,2));console.log(JSON.stringify({results,errors}));
}finally{await browser.close();}
