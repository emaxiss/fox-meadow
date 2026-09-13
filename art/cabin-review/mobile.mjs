import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try {
 const page=await browser.newPage();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.FOX_REVIEW_URL ?? 'http://127.0.0.1:5175',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click('.world-snow');await page.waitForFunction(()=>window.__meadow);
 await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2);});await page.waitForSelector('.cabin-portal');await page.tap('.cabin-portal');
 await page.waitForFunction(()=>window.__meadow?.level().interior);await wait(1200);
 const start=await page.evaluate(()=>window.__meadow.player());
 const cdp=await page.createCDPSession();
 const r=await page.$eval('.meadow-frame',e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};});
 const x=Math.round(r.x+r.w*.25),y=Math.round(r.y+r.h*.68);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-55,id:1}]});await wait(900);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.ok((await page.evaluate(()=>window.__meadow.player())).z>start.z+1);
 await page.screenshot({path:'art/cabin-review/mobile-interior.png'});
 await page.evaluate(()=>window.__meadow.teleport(0,-13,Math.PI));await page.waitForSelector('.cabin-portal');
 await page.screenshot({path:'art/cabin-review/mobile-exit.png'});await page.tap('.cabin-portal');
 await page.waitForFunction(()=>window.__meadow && !window.__meadow.level().interior);
 assert.equal((await page.evaluate(()=>window.__meadow.level())).biome,'snow');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Complete indoors, restart the expedition, and verify both inventories reset.
 await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2);});await page.waitForSelector('.cabin-portal');await page.tap('.cabin-portal');await page.waitForFunction(()=>window.__meadow?.level().interior);
 const oldSeed=await page.evaluate(()=>window.__meadow.level().seed);
 const finds=await page.evaluate(()=>window.__meadow.level().acorns);
 for(const a of finds) {await page.evaluate(a=>window.__meadow.teleport(a.x,a.z),a);await wait(140);}
 await page.waitForSelector('.meadow-overlay-actions .save-btn');await page.tap('.meadow-overlay-actions .save-btn');
 await page.waitForFunction(seed=>window.__meadow && !window.__meadow.level().interior && window.__meadow.level().seed!==seed,{},oldSeed);
 const p=await page.evaluate(()=>window.__meadow.player());assert.ok(Math.hypot(p.x,p.z)<.1);
 assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),'0');
 await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2);});await page.waitForSelector('.cabin-portal');await page.tap('.cabin-portal');await page.waitForFunction(()=>window.__meadow?.level().interior);await wait(250);
 assert.equal(await page.$eval('[role="progressbar"]',e=>e.getAttribute('aria-valuenow')),'0');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({touchEntryMovementExit:true,restartBothAreas:true,errors}));
}finally{await browser.close();}
