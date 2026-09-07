import puppeteer from 'puppeteer';
import fs from 'node:fs';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();await page.setViewport({width:1400,height:900});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173',{waitUntil:'networkidle0'});await page.click('.tile-explore');await page.click('.world-meadow');
 await page.waitForFunction(()=>window.__meadow?.dog);
 // View from in front of the dog, safely outside its warning radius.
 await page.evaluate(()=>window.__meadow.teleport(10,5,Math.PI/2));
 await new Promise(r=>setTimeout(r,1800));await page.screenshot({path:'art/dog-review/sleeping.png'});
 await page.waitForFunction(()=>window.__meadow.dog().mode==='wandering',{timeout:30000});
 await new Promise(r=>setTimeout(r,1500));await page.screenshot({path:'art/dog-review/wandering.png'});
 await page.evaluate(()=>{const d=window.__meadow.dog();window.__meadow.teleport(d.x-2,d.z,Math.PI/2);});
 await page.waitForFunction(()=>window.__meadow.dog().mode==='waking');
 await new Promise(r=>setTimeout(r,300));await page.screenshot({path:'art/dog-review/warning.png'});
 await page.evaluate(()=>{const d=window.__meadow.dog();window.__meadow.teleport(d.x-6,d.z,Math.PI/2);});
 await page.waitForFunction(()=>window.__meadow.dog().mode==='chasing');await page.screenshot({path:'art/dog-review/chasing.png'});
 await page.waitForFunction(()=>document.body.innerText.includes('The dog caught you'),{timeout:15000});await page.screenshot({path:'art/dog-review/caught.png'});
 await page.waitForFunction(()=>window.__meadow.dog().mode==='sleeping',{timeout:30000});
 console.log(JSON.stringify({dog:await page.evaluate(()=>window.__meadow.dog()),errors}));
 fs.writeFileSync('art/dog-review/results.json',JSON.stringify({errors,checked:['sleeping','wandering','warning','chasing','caught','returned home']},null,2));
}finally{await browser.close();}
