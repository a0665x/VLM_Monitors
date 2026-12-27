#!/usr/bin/env node
// Render only the documentation fixture on an ephemeral loopback port.
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const python=process.env.VLM_DOCS_PYTHON || '.venv/bin/python';
const dir=process.env.VLM_DOCS_OUTPUT || 'docs/assets';
fs.mkdirSync(dir,{recursive:true});
const service=spawn(python,['scripts/docs_preview.py','--port','0'],{stdio:['ignore','pipe','pipe']});
service.stderr.on('data',d=>{if(!d.toString().includes('HTTP/1.1'))process.stderr.write(d);});
let browser;
async function main(){
 const ready=await Promise.race([once(service.stdout,'data'),once(service,'exit').then(()=>{throw Error('Missing fixture server dependencies');})]);
 const origin=ready[0].toString().trim();
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error('Expected a loopback fixture');
 browser=await chromium.launch({executablePath:process.env.VLM_CHECK_CHROMIUM||'/usr/bin/chromium',args:['--disable-gpu']});
 const ctx=await browser.newContext({permissions:[],locale:'zh-TW',viewport:{width:1480,height:970},reducedMotion:'reduce'});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const page=await ctx.newPage();
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname]);});
 async function take(name,part){
   await page.locator('.docs-demo-banner').waitFor();
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(450);
   if(errors.length)throw Error(JSON.stringify(errors));
   const opts={path:path.join(dir,name+'.jpg'),type:'jpeg',quality:92,animations:'disabled'};
   if(part)await page.locator(part).screenshot(opts);
   else await page.screenshot({...opts,fullPage:true});
   console.log(name);
 }
 await page.goto(origin);
 await page.locator('.decision-panel canvas').first().waitFor();
 await page.locator('video[poster]').nth(1).waitFor();
 await take('host-dashboard');
 await take('scores-person-pet','.decision-panel');
 const kitchen=page.getByRole('article').filter({hasText:'Kitchen'});
 await kitchen.getByRole('button').click();
 await page.waitForFunction(()=>document.querySelector('#selected-source-label').textContent.includes('Kitchen'));
 await page.waitForTimeout(2150);
 await take('scores-fire-smoke','.decision-panel');
 await page.goto(origin+'/#connect');
 await page.locator('img[data-connect-qr]').waitFor();
 await take('qr-join');
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/join');
 await page.locator('video[poster]:visible').nth(1).waitFor();
 await take('phone-watch');
 await page.goto(origin+'/join?mode=publish');
 await page.locator('#start-publishing').waitFor();
 await page.getByRole('textbox').first().fill('廚房手機');
 await page.getByRole('textbox').first().blur();
 await take('phone-share');
 await page.setViewportSize({width:390,height:1320});
 await page.goto(origin+'/archive');
 await page.locator('#playback-image').waitFor();
 await take('recordings');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(async()=>{
 if(browser)await browser.close();
 service.kill('SIGTERM');
});
