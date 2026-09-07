import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader']});
try {const page=await browser.newPage();await page.setViewport({width:1440,height:680});await page.goto('http://127.0.0.1:5173/art/dog-review/index.html');await page.waitForFunction(()=>window.dogReview);for(const mode of ['sleeping','wandering','waking','chasing','returning']){await page.evaluate(m=>window.dogReview(m),mode);await new Promise(r=>setTimeout(r,1500));await page.screenshot({path:`art/dog-review/pose-${mode}.png`});}}finally{await browser.close();}
