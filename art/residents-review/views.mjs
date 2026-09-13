import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage();await page.setViewport({width:1400,height:950});
page.on('pageerror',e=>console.error(e));
await page.goto(process.env.FOX_REVIEW_URL??'http://127.0.0.1:5176',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click('.world-meadow');await page.waitForFunction(()=>window.__meadow);
await page.evaluate(()=>{const c=window.__meadow.level().solids[0];window.__meadow.teleport(c.x,c.z-c.d/2-2);});await page.waitForSelector('.cabin-portal');await page.keyboard.press('e');await page.waitForFunction(()=>window.__meadow?.level().interior);
await new Promise(r=>setTimeout(r,1200));await page.screenshot({path:'art/residents-review/entry.png'});
await page.evaluate(()=>window.__meadow.teleport(-3,-5,0));await new Promise(r=>setTimeout(r,1000));await page.screenshot({path:'art/residents-review/residents.png'});
console.log(await page.evaluate(()=>window.__meadow.story()));await browser.close();
