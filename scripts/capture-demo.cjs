#!/usr/bin/env node
// Render only the documentation fixture on an ephemeral loopback port.
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const python=process.env.VLM_DOCS_PYTHON || '.venv/bin/python';
const language=process.env.VLM_DOCS_LANGUAGE || 'en';
if(!['en','zh-TW'].includes(language))throw Error('Choose en or zh-TW');
const dir=process.env.VLM_DOCS_OUTPUT || (language==='en'?'docs/assets/en':'docs/assets');
fs.mkdirSync(dir,{recursive:true});
const service=spawn(python,['scripts/docs_preview.py','--port','0'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VLM_DOCS_LANGUAGE:language}});
service.stderr.on('data',d=>{if(!d.toString().includes('HTTP/1.1'))process.stderr.write(d);});
let browser;
async function main(){
 const ready=await Promise.race([once(service.stdout,'data'),once(service,'exit').then(()=>{throw Error('Missing fixture server dependencies');})]);
 const origin=ready[0].toString().trim();
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error('Expected a loopback fixture');
 browser=await chromium.launch({executablePath:process.env.VLM_CHECK_CHROMIUM||'/usr/bin/chromium',args:['--disable-gpu']});
 const ctx=await browser.newContext({permissions:[],locale:language==='en'?'en-US':'zh-TW',viewport:{width:1480,height:1050},reducedMotion:'reduce'});
 await ctx.addInitScript(value=>localStorage.setItem('vlm-language',value),language);
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const page=await ctx.newPage();
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname]);});
 async function take(name,part,fullPage=true){
   await page.locator('.docs-demo-banner').waitFor();
   if(await page.locator('html').getAttribute('lang')!==language)throw Error('Unexpected UI language');
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(450);
   if(errors.length)throw Error(JSON.stringify(errors));
   const opts={path:path.join(dir,name+'.jpg'),type:'jpeg',quality:92,animations:'disabled'};
   if(part)await page.locator(part).screenshot(opts);
   else await page.screenshot({...opts,fullPage});
   console.log(language+'/'+name);
 }
 await page.goto(origin);
 await page.locator('.decision-panel canvas').first().waitFor();
 await page.locator('video[poster]').nth(1).waitFor();
 await page.locator('.trigger-bar').first().waitFor();
 await page.locator('.source-mode:visible').first().waitFor();
 await page.waitForFunction(()=>document.querySelector('.decision-panel canvas')?.getAttribute('aria-label')?.includes('97.00%'));
 await page.locator('[data-scenario="user_000000000003"]').waitFor();
 // Focus both sources once after the camera list is loaded, so the score
 // header uses the displayed, localized source label rather than its ID.
 await page.locator('[data-source-id="phone-kitchen"] .source-monitor-button').click();
 await page.waitForFunction(()=>document.querySelector('.decision-panel canvas')?.getAttribute('aria-label')?.includes('94.00%'));
 await page.locator('[data-source-id="host-camera"] .source-monitor-button').click();
 await page.waitForFunction(()=>document.querySelector('.decision-panel canvas')?.getAttribute('aria-label')?.includes('97.00%'));
 const chartBottom=await page.locator('#decision-panel').evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom+scrollY+12));
 await page.setViewportSize({width:1480,height:chartBottom});
 await take('host-dashboard',null,false);
 await take('host-dashboard-full');
 await take('event-timeline','#event-timeline');
 await page.locator('#timeline-camera').selectOption('@all');
 await page.locator('.timeline-lane[data-category="camera:host-camera"] .trigger-bar').first().waitFor();
 await page.locator('.timeline-lane[data-category="camera:phone-kitchen"] .trigger-bar').first().waitFor();
 await take('all-cameras-timeline','#event-timeline');
 await page.locator('#timeline-camera').selectOption('host-camera');
 await take('scores-person-pet','.decision-panel');
 const kitchen=page.locator('[data-source-id="phone-kitchen"]');
 await kitchen.locator('.source-monitor-button').click();
 await page.waitForFunction(()=>document.querySelector('.decision-panel canvas')?.getAttribute('aria-label')?.includes('94.00%'));
 await take('scores-fire-smoke','.decision-panel');
 await page.setViewportSize({width:1480,height:600});
 await page.goto(origin+'/#connect');
 await page.locator('img[data-connect-qr]').waitFor();
 if(await page.locator('[data-connect-link]').getAttribute('href')!=='https://example.com/vlm-monitor-demo')throw Error('Expected non-live demo QR destination');
 await take('qr-join');
 await page.setViewportSize({width:1480,height:1050});
 await page.goto(origin+'/#settings');
 await page.locator('#settings-dialog').waitFor();
 await page.locator('#window-select [data-preset]').first().waitFor();
 await page.locator('#recording-limit').evaluate(el=>new Promise(resolve=>{if(el.value)return resolve();const t=setInterval(()=>{if(el.value){clearInterval(t);resolve();}},50);setTimeout(()=>{clearInterval(t);resolve();},3000);}));
 await take('host-settings');
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/join');
 await page.locator('video[poster]:visible').nth(1).waitFor();
 await take('phone-watch');
 await page.locator('#client-gallery button').first().click();
 await page.locator('#viewer video[poster]').waitFor();
 await take('phone-focus');
 await page.goto(origin+'/join?mode=publish');
 await page.locator('#start-publishing').waitFor();
 await page.getByRole('textbox').first().fill(language==='zh-TW'?'廚房手機':'Kitchen phone');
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
