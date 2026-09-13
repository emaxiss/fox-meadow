import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];
try {
 for(const [biome,mobile] of (process.env.FOX_MOBILE_ONLY ? [['snow',true]] : [['meadow',false],['snow',true]])) {
  const page=await browser.newPage();await page.setViewport(mobile?{width:390,height:844,isMobile:true,hasTouch:true}:{width:1400,height:950});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const interact=async()=>mobile?page.tap('.cabin-portal'):page.keyboard.press('e');
  const enter=async()=>{
   await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2,0);});
   await page.waitForSelector('.cabin-portal');await interact();await page.waitForFunction(()=>window.__meadow?.level().interior);await wait(150);
  };
  await page.goto(process.env.FOX_REVIEW_URL??'http://127.0.0.1:5177',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click(`.world-${biome}`);await page.waitForFunction(()=>window.__meadow);
  await enter();
  // The teleport only places the fox on the floor; real controls do the jump.
  await page.evaluate(()=>window.__meadow.teleport(-3.7,3,-Math.PI/2));await wait(500);
  if(mobile){
   const r=await page.$eval('.meadow-frame',e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};});
   await page.touchscreen.tap(r.x+r.w*.8,r.y+r.h*.65);
   const cdp=await page.createCDPSession(),x=Math.round(r.x+r.w*.23),y=Math.round(r.y+r.h*.65);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-54,id:1}]});await wait(600);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.keyboard.down('w');await page.keyboard.down(' ');await wait(650);await page.keyboard.up('w');await page.keyboard.up(' ');
  }
  await page.waitForFunction(()=>Math.abs(window.__meadow.player().y-2.15)<.01,{timeout:5000});await wait(300);
  let p=await page.evaluate(()=>window.__meadow.player());assert.equal(p.ground,2.15);assert.equal(p.vy,0);
  await page.screenshot({path:`art/treasure-review/${biome}-table.png`});
  // Walk off using actual controls and land on the floor.
  if(!mobile){await page.keyboard.down('s');await wait(1300);await page.keyboard.up('s');await wait(500);assert.equal((await page.evaluate(()=>window.__meadow.player())).y,0);}
  await page.evaluate(()=>{const k=window.__meadow.story().key;window.__meadow.teleport(k.x,k.z);});await page.waitForFunction(()=>window.__meadow.story().keyFound);
  const approach=await page.evaluate(()=>{const c=window.__meadow.level().solids.find(s=>s.kind==='chest');return{x:c.x,z:c.z-c.d/2-.8};});
  await page.evaluate(p=>window.__meadow.teleport(p.x,p.z,0),approach);await page.waitForSelector('.cabin-portal');await interact();
  await page.waitForFunction(()=>window.__meadow.story().chestOpen);await wait(550);
  assert.equal((await page.evaluate(()=>window.__meadow.story())).valuablesTaken,false);
  await page.screenshot({path:`art/treasure-review/${biome}-valuables.png`});
  await page.waitForFunction(()=>document.body.innerText.includes('Grab valuables'));await interact();
  await page.waitForFunction(()=>window.__meadow.story().valuablesTaken);
  assert.ok(await page.$eval('.chest-valuables',e=>e.textContent.includes('3/3')));
  await wait(200);await page.screenshot({path:`art/treasure-review/${biome}-empty.png`});
  await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior,{timeout:20000});
  assert.ok(await page.$eval('.chest-valuables',e=>e.textContent.includes('3/3')));
  await enter();assert.equal((await page.evaluate(()=>window.__meadow.story())).valuablesTaken,true);
  // Isolate completion/restart from the already-tested chase.
  await page.evaluate(()=>{window.__meadow.story().grace=60;});
  for(const a of await page.evaluate(()=>window.__meadow.level().acorns)){await page.evaluate(a=>window.__meadow.teleport(a.x,a.z),a);await wait(120);}
  await page.waitForSelector('.meadow-overlay-actions .save-btn');await page.click('.meadow-overlay-actions .save-btn');
  await page.waitForFunction(()=>window.__meadow&&!window.__meadow.level().interior);await enter();
  assert.equal((await page.evaluate(()=>window.__meadow.story())).valuablesTaken,false);
  assert.ok(await page.$eval('.chest-valuables',e=>e.textContent.includes('0/3')));
  if(!mobile){
   await page.evaluate(()=>{const k=window.__meadow.story().key;window.__meadow.teleport(k.x,k.z);});await page.waitForFunction(()=>window.__meadow.story().keyFound);
   await page.evaluate(p=>window.__meadow.teleport(p.x,p.z,0),approach);await page.waitForSelector('.cabin-portal');await interact();await page.waitForFunction(()=>window.__meadow.story().chestOpen);
   await page.keyboard.down('w');await page.keyboard.down(' ');await wait(450);await page.keyboard.up('w');await page.keyboard.up(' ');
   await page.waitForFunction(()=>window.__meadow.story().valuablesTaken);await wait(700);
   const inChest=await page.evaluate(()=>window.__meadow.player());assert.ok(Math.abs(inChest.y-.36)<.01 || Math.abs(inChest.y-1.95)<.01);
   await page.screenshot({path:'art/treasure-review/jump-grab.png'});
   await page.keyboard.down('s');await page.keyboard.down(' ');await wait(700);await page.keyboard.up('s');await page.keyboard.up(' ');await wait(500);
   const escaped=await page.evaluate(()=>window.__meadow.player());assert.equal(escaped.y,0);assert.ok(escaped.z < approach.z);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);results.push({biome,mobile,furnitureJump:true,grabValuables:true,caughtKeepsValuables:true,returnAndReset:true,errors});console.log(results.at(-1));await page.close();
 }
 fs.writeFileSync('art/treasure-review/results.json',JSON.stringify(results,null,2)+'\n');
}finally{await browser.close();}
