import puppeteer from 'puppeteer';
import fs from 'node:fs';
const dir='art/fox-asset-audit/screens';fs.mkdirSync(dir,{recursive:true});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
 const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.stack));await page.setViewport({width:1440,height:1000});
 await page.goto('http://127.0.0.1:5173',{waitUntil:'networkidle0'});
 await page.evaluate(async()=>{
  const {DEFAULT_PARTS}=await import('/src/parts/parts.ts');
  const tall={...DEFAULT_PARTS,name:'Tall party fox',body:'tall',legs:'long',head:'heart',ears:'big',hat:'party',neckwear:'bandana',bodyAccessory:'backpack',tail:'curl',furColor:'mint',earColor:'rose',tailColor:'ocean',accessoryColor:'berry'};
  const puff={...DEFAULT_PARTS,name:'Round puff fox',head:'chubby',body:'chunky',ears:'round',tail:'stub',hat:'tophat',nose:'heart',mouth:'tongue'};
  localStorage.setItem('create-your-own-fox:parts',JSON.stringify(tall));
  localStorage.setItem('create-your-own-fox:foxes',JSON.stringify([tall,puff].map((parts,i)=>({id:`audit-${i}`,parts,savedAt:Date.now(),best:0}))));
 });
 await page.reload({waitUntil:'networkidle0'});
 const pause=()=>new Promise(r=>setTimeout(r,1800));
 const snap=async(name)=>{await pause();await page.screenshot({path:`${dir}/${name}.png`,fullPage:true});};
 await snap('lobby-desktop');await page.click('.tile-customize');await snap('builder-full-desktop');
 const face=async()=>page.evaluate(()=>[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent.includes('Face')).click());
 await face();await snap('builder-face-desktop');
 await page.setViewport({width:390,height:844});await snap('builder-face-mobile');
 await page.click('[role=tab]');await snap('builder-full-mobile');
 await page.click('.gallery-link');await snap('gallery-mobile');
 await page.setViewport({width:1440,height:1000});await snap('gallery-desktop');
 await page.click('.gallery-header .back-btn').catch(()=>page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Lobby')).click()));
 await page.click('.tile-explore');await snap('meadow-idle');
 await page.keyboard.down('w');await new Promise(r=>setTimeout(r,1200));await page.keyboard.up('w');await snap('meadow-after-moving');
 await page.reload({waitUntil:'networkidle0'});await page.click('.tile-play');await snap('runner');
 fs.writeFileSync(`${dir}/coverage.json`,JSON.stringify({errors},null,2));console.log(JSON.stringify({errors}));
}finally{await browser.close();}
