import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try {
 const page=await browser.newPage();await page.setViewport({width:1400,height:950});
 await page.goto(process.env.FOX_REVIEW_URL ?? 'http://127.0.0.1:5175',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click('.world-snow');await page.waitForFunction(()=>window.__meadow);
 await page.evaluate(()=>window.__meadow.teleport(-14,-30,0));await wait(1600);await page.screenshot({path:'art/cabin-review/snow-cabin-wide.png'});
 await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2,0);});await page.waitForSelector('.cabin-portal');await page.click('.cabin-portal');await page.waitForFunction(()=>window.__meadow?.level().interior);
 for(const [name,x,z,heading] of [['hearth',0,3,0],['pantry',-5,9,-.5],['beds',5,4,.5],['door',0,-10,Math.PI]]) {
  await page.evaluate(([x,z,h])=>window.__meadow.teleport(x,z,h),[x,z,heading]);await wait(1600);await page.screenshot({path:`art/cabin-review/${name}.png`});
 }
}finally{await browser.close();}
