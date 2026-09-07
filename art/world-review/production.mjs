import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try {
 const page=await browser.newPage();await page.setViewport({width:1200,height:800});
 const errors=[], badAssets=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.url().startsWith('http://127.0.0.1:4174') && r.status()>=400) badAssets.push(r.url());});
 await page.goto('http://127.0.0.1:4174',{waitUntil:'networkidle0'});await page.click('.tile-explore');
 for(const biome of ['meadow','snow']) {
  await page.click(`.world-${biome}`);await page.waitForSelector('canvas');await delay(1800);
  assert.equal(await page.evaluate(()=>typeof window.__meadow),'undefined');
  const turn=biome==='meadow'?'a':'d';
  await page.keyboard.down('w');await page.keyboard.down(turn);await delay(900);await page.keyboard.up(turn);await page.keyboard.up('w');
  await page.waitForFunction(()=>Number(document.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'))>0);
  await page.screenshot({path:`art/world-review/production-${biome}.png`});
  await page.click('.runner-header .back-btn');await page.waitForSelector('.world-options');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(badAssets,[]);
 console.log(JSON.stringify({worlds:['meadow','snow'],productionMovementAndPickups:'passed',devHooksAbsent:true,errors,badAssets}));
}finally{await browser.close();}
