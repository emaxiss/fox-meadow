import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';
const phase=process.argv[2]||'before';
const selected=process.argv[3]?.split(',');
const dir=path.resolve('art/fox-asset-audit',phase);fs.mkdirSync(dir,{recursive:true});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
try {
const page=await browser.newPage();await page.setViewport({width:1200,height:630});page.setDefaultTimeout(20000);
const errors=[];page.on('pageerror',e=>errors.push(e.stack));
await page.goto('http://127.0.0.1:5173/art/fox-asset-audit/index.html',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.foxAudit);
await new Promise(r=>setTimeout(r,1800));
const options=await page.evaluate(()=>window.foxAudit.options);
const previous=selected&&fs.existsSync(path.join(dir,"coverage.json"))?JSON.parse(fs.readFileSync(path.join(dir,"coverage.json"))).entries:[];
const entries=previous.filter(e=>!selected.includes(e.slot));
for(const [slot,opts] of Object.entries(options)) {
 if(selected&&!selected.includes(slot))continue;
 for(const opt of opts) {
  const parts={[slot]:opt.id};
  if(slot==='accessoryColor')Object.assign(parts,{hat:'tophat',neckwear:'bandana',bodyAccessory:'backpack'});
  await page.evaluate(({parts,label})=>window.foxAudit.set(parts,label),{parts,label:`${slot} · ${opt.label}`});
  await new Promise(r=>setTimeout(r,750));
  const file=`${slot}-${opt.id}.png`;
  await page.screenshot({path:path.join(dir,file)});
  entries.push({slot,id:opt.id,label:opt.label,file});
 }
 console.log('Captured',slot,opts.length);
}
fs.writeFileSync(path.join(dir,'coverage.json'),JSON.stringify({entries,errors},null,2));
// Contact sheets keep the 3D views and the independent 2D representations together.
for(const slot of [...new Set(entries.map(e=>e.slot))]) {
 const rows=entries.filter(e=>e.slot===slot);
 for(let start=0;start<rows.length;start+=4) {
  const chunk=rows.slice(start,start+4);
  const board=await browser.newPage();await board.setViewport({width:1200,height:630*chunk.length});
  await board.setContent('<style>body{margin:0}img{display:block;width:1200px;height:630px}</style>'+chunk.map(e=>`<img src="data:image/png;base64,${fs.readFileSync(path.join(dir,e.file)).toString('base64')}">`).join(''));
  await board.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await board.screenshot({path:path.join(dir,`sheet-${slot}-${start/4}.png`)});await board.close();
 }
}
console.log(JSON.stringify({count:entries.length,errors}));if(errors.length)process.exitCode=1;
} finally {await browser.close();}
