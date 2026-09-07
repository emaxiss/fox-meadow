import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';
const dir=path.resolve('art/fox-asset-audit/mixed');fs.mkdirSync(dir,{recursive:true});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
try {
const page=await browser.newPage();await page.setViewport({width:1200,height:630});
const errors=[];page.on('pageerror',e=>errors.push(e.stack));
await page.goto('http://127.0.0.1:5173/art/fox-asset-audit/index.html',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.foxAudit);
await new Promise(r=>setTimeout(r,1500));
const options=await page.evaluate(()=>window.foxAudit.options);const cases=[];
for(const [bi,body] of options.body.entries())for(const [ti,tail] of options.tail.entries())cases.push({
 label:`Moving · ${body.label} body / ${tail.label} tail`, group:'moving',
 parts:{body:body.id,tail:tail.id,legs:options.legs[bi%3].id,tailColor:'ocean',pawColor:'snow'},
 motion:{phase:Math.PI/2,stride:0.8,bob:0,wag:0.5,air:ti%2},
});
for(const [hi,head] of options.head.entries())for(const [ei,ears] of options.ears.entries())cases.push({
 label:`Outfit · ${head.label} head / ${ears.label} ears`,group:'outfits',
 parts:{body:options.body[hi].id,head:head.id,ears:ears.id,legs:options.legs[ei%3].id,hat:options.hat[ei].id,neckwear:options.neckwear[(hi+ei)%3].id,bodyAccessory:'backpack',nose:options.nose[hi].id,mouth:options.mouth[ei].id,eyes:options.eyes[(hi*4+ei)%8].id,blush:options.blush[(hi+ei)%6].id,fur:hi%2?'smooth':'fluffy',furColor:'mint',earColor:'rose',tailColor:'ocean',accessoryColor:'berry'},
 motion:null,
});
for(const [i,entry] of cases.entries()) {
 await page.evaluate(e=>window.foxAudit.set(e.parts,e.label,e.motion),entry);await new Promise(r=>setTimeout(r,800));
 entry.file=`${entry.group}-${i}.png`;await page.screenshot({path:path.join(dir,entry.file)});
}
fs.writeFileSync(path.join(dir,'coverage.json'),JSON.stringify({cases,errors},null,2));
for(let i=0;i<cases.length;i+=4) {
 const board=await browser.newPage();const chunk=cases.slice(i,i+4);await board.setViewport({width:1200,height:630*chunk.length});
 await board.setContent('<style>body{margin:0}img{display:block;width:1200px;height:630px}</style>'+chunk.map(e=>`<img src="data:image/png;base64,${fs.readFileSync(path.join(dir,e.file)).toString('base64')}">`).join(''));
 await board.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await board.screenshot({path:path.join(dir,`sheet-${i/4}.png`)});await board.close();
}
console.log(JSON.stringify({cases:cases.length,errors}));if(errors.length)process.exitCode=1;
}finally{await browser.close();}
