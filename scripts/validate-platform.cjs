#!/usr/bin/env node
/**
 * Acceptance runner. It only uses browser-visible behavior and network outcomes.
 * Credentials belong to an isolated, local deployment. Only the synthetic source
 * is recorded. No page state, credentials, frames, or response bodies in reports.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {auditProblems, playbackSample, reviewRuns} = require('./acceptance-policy.cjs');
const cfg = name => process.env['VLM_CHECK_' + name];
const {chromium} = require(cfg('PLAYWRIGHT') || 'playwright');
const base = new URL(cfg('URL') || 'http://127.0.0.1:15050');
const out = path.resolve(cfg('OUTPUT') || 'temp/verification');
const cycles = Number(cfg('ROUNDS') || 2);
const attempts = Number(cfg('ATTEMPTS') || cycles + 1);
const args = ['--disable-dev-shm-usage', '--disable-background-networking', '--disable-gpu',
  '--use-fake-device-for-media-stream'];
const monitoring = (page,enabled) => page.locator('#monitor-toggle[role=switch][aria-checked="'+enabled+'"]');
const button = (p,name) => p.getByRole('button',{name,exact:typeof name==='string'});
const link = (p,name) => p.getByRole('link',{name,exact:true});
const tab = (p,name) => p.getByRole('tab',{name,exact:true});
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
const label = 'QA mobile';
const consent = 'Use only with VLM_CHECK_TEST_SERVER=1 on a dedicated local test server.';

async function accessible(page, stage, problems) {
  // Run independent WCAG checks against the rendered UI, never persist HTML or form values.
  if (!await page.evaluate(()=>Boolean(window.axe))) {
    await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  }
  const audit=await page.evaluate(async()=>{
    const result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    return {passed:result.passes.length, manualRules:result.incomplete.map(rule=>rule.id),
      issues:result.violations.map(v=>({id:v.id,impact:v.impact,
        nodes:v.nodes.map(n=>n.target.join(' ').replace(/[^a-zA-Z0-9#._ >:-]/g,'').slice(0,72))}))};
  });
  for (const issue of audit.issues) {
    console.warn('Accessibility',stage,issue.id,issue.impact,issue.nodes);
  }
  problems.push(...auditProblems(stage,audit.issues));
  return {stage,passed:audit.passed,manual:audit.manualRules.length,manualRules:audit.manualRules,
    issues:audit.issues.map(i=>i.id)};
}

async function login(page,target='/') {
  await page.goto(new URL(target,base).href);
  await page.getByLabel(/^(Language|語言|言語|언어)$/).first().selectOption('en');
  const email=page.locator('input[type=email]');
  await email.waitFor();
  await page.getByRole('button',{name:/^(Sign in|Create administrator)$/}).waitFor();
  if (!await page.getByLabel('Setup code').isVisible() && cfg('SETUP')) {
    // The setup form becomes visible only after account discovery.
    await page.getByLabel('Setup code').waitFor({timeout:500}).catch(()=>{});
  }
  if (await page.getByLabel('Setup code').isVisible()) {
    if (!cfg('SETUP')) throw new Error('First run needs VLM_CHECK_SETUP');
    await page.getByLabel('Setup code').fill(cfg('SETUP'));
  }
  await email.fill(cfg('EMAIL'));
  await page.getByLabel('Password',{exact:true}).fill(cfg('PASSWORD'));
  await button(page,/^(Sign in|Create administrator)$/).click();
  await page.waitForURL(url=>url.pathname===target.split('?')[0]);
}

async function capture(page,name) {
  if (cfg('CAPTURE_UI')!=='1' || page.isClosed() || !['/','/join','/archive'].includes(new URL(page.url()).pathname)) return;
  const hide=page.locator('video:visible,iframe:visible,img:visible,canvas:visible,input:visible,textarea:visible,.sidebar-bottom p,.explanation-box,code:visible');
  await page.screenshot({path:path.join(out,name+'.png'),mask:[hide],maskColor:'#243541',fullPage:true});
}

async function moving(video, webRTC=true) {
  const start=performance.now();
  await video.waitFor({timeout:15000});
  const node=await video.elementHandle();
  const page=video.page();
  await page.waitForFunction(([v,rtc])=>v.isConnected && v.videoWidth>0 && !v.paused && v.readyState>=2 &&
    (rtc ? v.srcObject?.getVideoTracks()?.some(t=>t.readyState==='live') : !v.srcObject),[node,webRTC],{timeout:12000});
  const read=()=>node.evaluate(playbackSample);
  const first=await read();
  const firstFrameMs=Math.round(performance.now()-start);
  assert.ok(firstFrameMs<8000,'First moving frame took more than 8 s');
  await delay(1050);
  const last=await read();
  const frames=last.frames-first.frames;
  assert.ok(last.t-first.t>.4,'Playback clock stalled');
  assert.ok(frames>=3,'Less than three presented frames in one second');
  return {width:last.width,height:last.height,firstFrameMs,frames,dropped:last.dropped-first.dropped,
    transport:webRTC?'WebRTC':'HLS'};
}

async function layout(page) {
  const detail=await page.evaluate(()=>{
    const width=window.innerWidth;
    const visible=e=>e.checkVisibility({checkVisibilityCSS:true}) && e.getBoundingClientRect().width>0;
    const items=[...document.querySelectorAll('button,select,summary,a[href],input:not([type=checkbox])')].filter(visible);
    const cut=items.filter(e=>{
      const r=e.getBoundingClientRect();
      return !e.closest('details:not([open]) > :not(summary)') &&
        (r.right>width+2 || r.left< -2 || e.tagName==='BUTTON' && e.scrollWidth>e.clientWidth+2);
    });
    const small=items.filter(e=>e.matches('button,summary,select') && e.getBoundingClientRect().height<39);
    return {width,overflow:document.documentElement.scrollWidth-width,cut:cut.length,small:small.length};
  });
  assert.ok(detail.overflow<=1 && detail.cut===0, 'Clipped controls '+JSON.stringify(detail));
  assert.equal(detail.small,0,'Small controls '+JSON.stringify(detail));
  return detail;
}

async function startMonitoring(server) {
  const start=performance.now();
  assert.equal(await server.locator('#analyze-once-btn').count(),0);
  await monitoring(server,false).click();
  await monitoring(server,true).waitFor();
  await server.locator('#monitor-chart .score-meta').filter({hasText:/\d+:\d+/}).waitFor({timeout:30000});
  await server.getByRole('img',{name:/Person/}).waitFor({timeout:10000});
  return {elapsedMs:Math.round(performance.now()-start)};
}

async function continuousPlayback(page,video) {
  async function cadence(enabled) {
    await button(page,'Settings').click();
    const section=page.locator('[data-target=analysis-settings]');
    if(await section.getAttribute('aria-expanded')!=='true')await section.click();
    const toggle=page.getByRole('checkbox',{name:'Continuous analysis'});
    assert.equal(await toggle.evaluate(input=>input.labels.length),1,'The analysis switch needs one label');
    const bounds=await toggle.boundingBox();
    assert.ok(bounds?.height>=44 && bounds.width>=44,'The analysis switch is too small to tap');
    if(await toggle.isChecked()!==enabled) {
      if(enabled) await toggle.press('Space');
      else await toggle.click();
    }
    await page.getByText('No wait',{exact:true}).waitFor({state:enabled?'visible':'hidden'});
    assert.equal(await toggle.isChecked(),enabled);
    assert.equal(await page.getByRole('slider',{name:'Interval (s)'}).isDisabled(),enabled);
    await button(page,'Monitor').click();
  }
  await cadence(true);
  await moving(video);
  await monitoring(page,false).click();
  const pause=monitoring(page,true);
  await pause.waitFor();
  const score=page.locator('#monitor-chart .score-meta').filter({hasText:/\d+:\d+/});
  await score.waitFor({timeout:15000});
  const displayed=new Set();
  const start=performance.now();
  let first, last, previous=start, longestWait=0;
  while (performance.now()-start<6000) {
    const snapshot=await video.evaluate(playbackSample);
    assert.ok(snapshot.playing,'Lost WebRTC while AI was analyzing');
    if(!first)first=snapshot;
    if(last && snapshot.frames>last.frames) {
      const now=performance.now();
      longestWait=Math.max(longestWait,now-previous);
      previous=now;
    }
    last=snapshot;
    displayed.add(await score.innerText({timeout:2000}));
    await delay(200);
  }
  const end=performance.now();
  const elapsed=last.sampledAt-first.sampledAt;
  const frameRate=(last.frames-first.frames)*1000/elapsed;
  const fps=Math.round(frameRate*10)/10;
  const dropped=last.dropped-first.dropped;
  const gapMs=Math.round(Math.max(longestWait,end-previous));
  assert.ok(displayed.size>=2,'No new AI result while continuous mode was on');
  assert.ok(elapsed>0 && frameRate>=5 && gapMs<1500,'Video stalled under load '+JSON.stringify({fps,gapMs}));
  const clicked=performance.now();
  await pause.click();
  await monitoring(page,false).waitFor();
  const pauseMs=Math.round(performance.now()-clicked);
  assert.ok(pauseMs<2000,'Pause control took longer than two seconds');
  await delay(1100);
  await score.waitFor({state:'hidden',timeout:2000});
  await cadence(false);
  return {displayedUpdates:displayed.size,fps,dropped,gapMs,pauseMs};
}

async function recordSynthetic(context,audit) {
  const page=await context.newPage();
  try {
    await page.goto(new URL('/archive',base).href);
    await page.getByRole('option',{name:label,exact:true}).waitFor({state:'attached'});
    const camera=page.getByRole('combobox',{name:/Choose camera/});
    await camera.selectOption({label});
    assert.equal(await camera.locator('option:checked').innerText(),label);
    const recording = page.getByRole('checkbox',{name:'Record',exact:true});
    // This scenario checks the existing sampled JPEG and daily timelapse export.
    await page.getByLabel('Recording mode').selectOption('timelapse');
    const frame=page.getByRole('img',{name:'Recorded frame'});
    await recording.click();
    await page.locator('.action-confirm').click();
    try {
      await page.locator('#recording-state').filter({hasText:label}).waitFor();
      await frame.waitFor({timeout:12000});
      await delay(1600);
    } finally {
      await recording.click();
      await page.locator('.action-confirm').click();
      await page.getByText('Recording is off',{exact:true}).waitFor();
    }
    await frame.waitFor();
    assert.ok(await frame.evaluate(async i=>{await i.decode();return i.naturalWidth>0;}),'No decoded recording');
    await button(page,'Play').click();
    await page.getByText('Storage & downloads',{exact:true}).click();
    await button(page,'Create MP4').click();
    await page.getByText('Video ready',{exact:true}).waitFor({timeout:30000});
    const [download]=await Promise.all([page.waitForEvent('download'),link(page,'Download MP4').click()]);
    const file=await download.path();
    assert.ok(file && fs.statSync(file).size>1000,'Empty video export');
    const header=Buffer.alloc(12), fd=fs.openSync(file,'r');
    try {fs.readSync(fd,header,0,12,0);} finally {fs.closeSync(fd);}
    assert.equal(header.toString('ascii',4,8),'ftyp');
    // Play the downloaded file in a separate browser document, without access to the service.
    const viewer=await context.newPage();
    let decoded;
    try {
      await viewer.setContent('<input type="file"><video muted playsinline></video>');
      await viewer.locator('input').setInputFiles(file);
      decoded=await viewer.evaluate(async()=>{
        const media=document.querySelector('video');
        const blob=URL.createObjectURL(document.querySelector('input').files[0]);
        try {
          media.src=blob;
          await Promise.race([media.play(),new Promise((_,reject)=>setTimeout(()=>reject(Error('MP4 timeout')),6000))]);
          return {width:media.videoWidth,height:media.videoHeight,duration:media.duration};
        } finally {URL.revokeObjectURL(blob);}
      });
      assert.ok(decoded.width>0 && decoded.height>0 && decoded.duration>0,'Downloaded file does not play');
    } finally {await viewer.close();await download.delete();}
    const [metadata]=await Promise.all([page.waitForEvent('download'),link(page,'Frame timestamps (JSON)').click()]);
    const manifest=JSON.parse(fs.readFileSync(await metadata.path(),'utf8'));
    await metadata.delete();
    assert.ok(manifest.frames.length>0 && manifest.frames.every(f=>f.source_id.startsWith('phone-')),'Unexpected camera in export');
    assert.ok(Math.abs(manifest.frames.length/manifest.fps-decoded.duration)<.1,'Missing video frames');
    const date=page.getByLabel('Recording date');
    const today=await date.inputValue();
    const nextDay=button(page,'Next day');
    assert.ok(await nextDay.isDisabled(),'Cannot advance to a future recording');
    await button(page,'Previous day').click();
    assert.ok((await date.inputValue())<today && await nextDay.isEnabled());
    await nextDay.click();
    assert.equal(await date.inputValue(),today);
    await frame.waitFor();
    await layout(page);
    await page.setViewportSize({width:390,height:844});
    await layout(page);
    await capture(page,'recordings');
    await audit(page,'recordings');
    return {...decoded,frames:manifest.frames.length};
  } catch(error){
    await capture(page,'recording-failure').catch(()=>{});
    throw error;
  } finally {
    await page.close();
  }
}

async function languages(page, mobile) {
  const sizes=mobile?[320,390,430]:[375,768,1024,1440];
  for (const language of ['zh-TW','ja','ko','en']) {
    await page.setViewportSize({width:mobile?390:1440,height:920});
    await page.getByRole('combobox',{name:/^(Language|語言|言語|언어)$/}).first().selectOption(language);
    assert.equal(await page.locator('html').getAttribute('lang'),language);
    for (const width of sizes) {
      await page.setViewportSize({width,height:mobile?844:920});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      try {await layout(page);} catch(error) {throw Error(language+' '+error.message);}
      if (language==='zh-TW' && (width===390 || width===375 || width===1440)) await capture(page,(mobile?'client':'server')+width);
    }
  }
}

async function round(browser, number) {
  const steps=[],problems=[],contexts=[],accessibility=[];
  const audit=async(page,stage)=>accessibility.push(await accessible(page,stage,problems));
  const check=async (name,action)=>{
    const step={name,ok:false};
    steps.push(step);
    const start=performance.now();
    try {
      const result=await action();
      if (result) step.result=result;
      step.ok=true;
    } finally {
      step.ms=Math.round(performance.now()-start);
      console.log(number,name,step.ok?'PASS':'FAIL',step.ms+' ms');
    }
  };
  async function open(mobile=false) {
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:930},
      isMobile:mobile,hasTouch:mobile,locale:'en-US',timezoneId:'Asia/Taipei'});
    contexts.push(context);
    context.setDefaultTimeout(9500);
    context.on('page',page=>{
      page.on('pageerror',e=>problems.push('Uncaught '+e.name));
      page.on('console',msg=>{if(msg.text().startsWith('HLS playback failure '))console.warn(msg.text().replace(/[^a-zA-Z0-9 ]/g,'').slice(0,120));});
      page.on('response',r=>{
        if(r.status()>=400)problems.push(r.request().method()+' '+r.request().resourceType()+' HTTP '+r.status());
      });
    });
    return context.newPage();
  }

  const server=await open(),phone=await open(true);
  const desktopVideo=server.locator('video:visible').first();
  const remote=server.getByRole('article').filter({hasText:label});
  let failure;
  try {
    await check('Server sign-in',async()=>{
      await server.goto(new URL('/login',base).href);
      await server.locator('input[type=email]').waitFor();
      await audit(server,'login');
      await login(server);
      await server.getByRole('heading',{name:'Server console'}).waitFor();
      await server.getByRole('link',{name:/SigLIP 2/}).waitFor();
      await capture(server,'host');
    });
    await check('USB camera playback',()=>moving(desktopVideo));
    await check('Scenario selection and reload',async()=>{
      const person=button(server,/Person/);
      if(await person.getAttribute('aria-pressed')==='false'){await person.click();await server.getByRole('button',{name:/Person/,pressed:true}).waitFor();}
      await person.click();
      await server.getByRole('button',{name:/Person/,pressed:false}).waitFor();
      await server.reload();
      await server.getByRole('button',{name:/Person/,pressed:false}).waitFor();
      await person.click();
      await server.getByRole('button',{name:/Person/,pressed:true}).waitFor();
      await moving(desktopVideo);
    });
    await check('Start monitoring',()=>startMonitoring(server));
    await check('Inspect scores',async()=>{
      await server.getByText('Full distribution',{exact:true}).click();
      assert.equal(await server.getByRole('row').count(),6);
      await capture(server,'analyzed');
      await audit(server,'analyzed');
    });
    await check('Pause monitoring',async()=>{
      await monitoring(server,true).click();
      await monitoring(server,false).waitFor();
      await server.locator('#monitor-chart .score-meta').filter({hasText:'Turn on AI monitoring'}).waitFor();
    });
    await check('Continuous analysis keeps WebRTC responsive',()=>continuousPlayback(server,desktopVideo));
    await check('Server responsive layout',()=>languages(server,false));
    await check('Provider settings and privacy',async()=>{
      await button(server,'Settings').click();
      const engine=server.locator('#decision-mode');
      await server.waitForFunction(()=>!document.getElementById('profile-fields').disabled);
      assert.ok(await server.locator('#category-jev').isChecked());
      assert.match(await engine.locator('option:checked').innerText(),/SigLIP 2/);
      assert.match(await engine.locator('option[value=jev]').innerText(),/Needs setup/,'Test deployment must have cloud off');
      await capture(server,'settings');
      await audit(server,'settings');
      await layout(server);
    });
    await check('Camera settings reflect microphone availability',async()=>{
      const devices=button(server,'Camera & audio');
      await devices.click();
      assert.equal(await devices.getAttribute('aria-expanded'),'true');
      await server.getByText('No microphone available to the host.',{exact:true}).waitFor();
      assert.ok(await server.getByRole('checkbox',{name:'Audio level detection'}).isDisabled());
      await layout(server);
      await audit(server,'devices');
      await devices.click();
      assert.equal(await devices.getAttribute('aria-expanded'),'false');
      await devices.press('Tab');
      assert.ok(await server.getByRole('checkbox',{name:'Audio level detection'}).isHidden());
      assert.ok(await server.evaluate(()=>document.activeElement.getBoundingClientRect().height>0),'Focus moved into a collapsed panel');
    });
    await check('Private share entry',async()=>{
      await button(server,'Connect phones').click();
      const qr=server.getByRole('img').first();
      const placeholder=server.getByText('Enable private HTTPS on the server to create a QR code.');
      await qr.or(placeholder).first().waitFor();
      const shared=await qr.isVisible();
      if(shared)await qr.evaluate(img=>img.decode());
      await capture(server,'connect');
      await audit(server,'connect');
      await button(server,'Monitor').click();
      return {qrReady:shared};
    });
    await check('Client sign-in and WebRTC',async()=>{
      await login(phone,'/join');
      const info=await moving(phone.locator('video:visible').first());
      await capture(phone,'phone');
      await audit(phone,'phone');
      return info;
    });
    await check('Keyboard navigation and connection help',async()=>{
      const guide=button(phone,'Connection help');
      await guide.click();
      assert.equal(await guide.getAttribute('aria-expanded'),'true');
      await layout(phone);
      await audit(phone,'help');
      await guide.click();
      await tab(phone,'All cameras').press('ArrowRight');
      assert.equal(await tab(phone,'Share my camera').getAttribute('aria-selected'),'true');
      await tab(phone,'Share my camera').press('Home');
      assert.equal(await tab(phone,'All cameras').getAttribute('aria-selected'),'true');
    });
    await check('Client layout and translations',()=>languages(phone,true));
    await check('Enlarge and HLS playback',async()=>{
      await button(phone,/Enlarge/).click();
      await moving(phone.locator('video:visible').first());
      await phone.getByRole('combobox',{name:/Playback/}).selectOption({label:'HLS compatibility'});
      const info=await moving(phone.locator('video:visible').first(),false);
      await phone.getByText('Enlarge & playback options',{exact:true}).click();
      return info;
    });
    await check('Client reports lost network and recovers',async()=>{
      await moving(phone.locator('video:visible').first());
      try {
        await phone.context().setOffline(true);
        await phone.getByText('Host unavailable. Check Tailscale.',{exact:true}).waitFor({timeout:12000});
      } finally {
        await phone.context().setOffline(false);
      }
      await phone.getByText('Connected to host',{exact:true}).waitFor({timeout:14000});
      return moving(phone.locator('video:visible').first());
    });
    await check('Denied camera permission',async()=>{
      await tab(phone,'Share my camera').click();
      await phone.context().grantPermissions([],{origin:base.origin});
      try {
        await button(phone,'Start sharing').click();
        await phone.locator('.action-dialog').getByText('Allow camera access in browser settings, then start again.',{exact:true}).waitFor();
        await phone.locator('.action-cancel').click();
        assert.equal(await phone.locator('video:visible').count(),0);
        assert.ok(await button(phone,'Start sharing').isEnabled());
      } finally {
        await phone.context().grantPermissions(['camera'],{origin:base.origin});
      }
    });
    await check('Publish simulated mobile camera',async()=>{
      await tab(phone,'Share my camera').click();
      await phone.getByLabel('Camera name').fill(label);
      await capture(phone,'mobile-publish');
      await audit(phone,'mobile-publish');
      await button(phone,'Start sharing').click();
      await phone.getByText(/Sharing via WebRTC/).waitFor({timeout:20000});
      await capture(phone,'mobile-live');
      await audit(phone,'mobile-live');
      return moving(phone.locator('video:visible').first());
    });
    await check('Receive mobile WebRTC on server',()=>moving(remote.locator('video')));
    await check('Keep sharing while watching cameras',async()=>{
      await tab(phone,'All cameras').click();
      await button(phone,/QA mobile.*Enlarge/).waitFor({timeout:12000});
      await phone.getByText(/Sharing via WebRTC/).waitFor();
      assert.ok(await button(phone,'Stop sharing').isVisible());
      await phone.getByText(/Mic off/).waitFor();
      await tab(phone,'Share my camera').click();
      assert.ok(await button(phone,'Stop sharing').isVisible());
    });
    await check('Change AI camera',async()=>{
      await button(remote,'Use for AI analysis').click();
      await button(remote,'AI source').waitFor();
      await capture(server,'multi');
      const result=await startMonitoring(server);
      await monitoring(server,true).click();
      await monitoring(server,false).waitFor();
      return result;
    });
    await check('Record, play and export simulated stream',()=>recordSynthetic(server.context(),audit));
    const recordings=await server.context().newPage();
    const recording=recordings.getByRole('checkbox',{name:'Record',exact:true});
    const input=recordings.getByRole('combobox',{name:/Choose camera/});
    await check('Resume recording only the synthetic phone',async()=>{
      await recordings.goto(new URL('/archive',base).href);
      await recordings.getByRole('option',{name:label,exact:true}).waitFor({state:'attached'});
      await input.selectOption({label});
      assert.equal(await input.locator('option:checked').innerText(),label);
      await recording.click();
      await recordings.locator('.action-confirm').click();
      await recordings.locator('#recording-state').filter({hasText:label}).waitFor();
    });
    await check('Return to USB after client stops',async()=>{
      await button(phone,'Stop sharing').click();
      await phone.getByText('Stopped. Camera and microphone are off.',{exact:true}).waitFor();
      await remote.waitFor({state:'detached'});
      assert.equal(await phone.locator('video:visible').count(),0);
      return moving(desktopVideo);
    });
    await check('Stop recording after the publisher disappears',async()=>{
      await input.locator('option:checked').filter({hasText:/QA mobile.*Offline/}).waitFor({state:'attached'});
      assert.ok(await recording.isChecked() && await recording.isEnabled());
      await recording.click();
      await recordings.locator('.action-confirm').click();
      await recordings.getByText('Recording is off',{exact:true}).waitFor();
      await recording.click();
      await recordings.locator('.action-dialog').getByText(/Connect this camera first/).waitFor();
      await recordings.locator('.action-cancel').click();
      assert.ok(!await recording.isChecked());
      await recordings.close();
    });
    await check('Sign out while sharing releases the camera',async()=>{
      await button(phone,'Start sharing').click();
      await phone.getByText(/Sharing via WebRTC/).waitFor({timeout:20000});
      await moving(remote.locator('video'));
      await button(phone,'Sign out').click();
      await phone.waitForURL(url=>url.pathname==='/login');
      await remote.waitFor({state:'detached',timeout:5000});
      await phone.goto(new URL('/join',base).href);
      await phone.getByRole('heading',{name:'Sign in'}).waitFor();
    });
    await check('Sign out on server',async()=>{
      await button(server,'Sign out').click();
      await server.waitForURL(url=>url.pathname==='/login');
      await server.goto(new URL('/join',base).href);
      await server.getByRole('heading',{name:'Sign in'}).waitFor();
    });
    await check('Browser and network errors',async()=>assert.deepEqual(problems,[]));
  } catch (error) {
    // Include only the failed step and a short reason, never HTML, generated IDs or credentials.
    const reason=String(error.message).split('Call log:')[0].split('\n')[0].slice(0,160);
    failure=steps.at(-1).name+' · '+reason;
    for(const [i,page] of [server,phone].entries())await capture(page,'failure-'+i).catch(()=>{});
    console.error('Check failed:',failure,problems);
  } finally {
    // Restore test controls via the UI, even if a later assertion failed.
    for(const [page,action] of [[phone,button(phone,'Stop sharing')],[server,monitoring(server,true)]]){
      if(!page.isClosed() && await action.isVisible().catch(()=>false)) {
        await action.click({timeout:2500}).catch(()=>{});
      }
    }
    for(const context of contexts)await context.close();
  }
  return {number,ok:!failure && problems.length===0,steps,accessibility,problems,failure};
}

function writeReport(report){
  const outcomes={running:'驗證中',passed:'驗證通過','repeated-failure':'相同失敗連續發生兩次，請修正後重跑',exhausted:'已達重試上限，未達連續通過目標'};
  const rows=['# VLM Monitor 操作驗證','',
    outcomes[report.outcome]+' · 最後更新 '+report.finished+' · Chromium '+report.browser,
    '', '連續通過 '+report.streak+' / '+report.goal+' 輪。實體主機相機與模擬手機相機均經瀏覽器操作。','',
    '| 輪次 | 操作 | 結果 | 總耗時 ms | 第一幀 ms |','| --- | --- | --- | ---: | ---: |'];
  for(const run of report.runs){
    for(const step of run.steps) rows.push('| '+[run.number,step.name,step.ok?'通過':'失敗',step.ms,step.result?.firstFrameMs??''].join(' | ')+' |');
  }
  const failures=report.runs.filter(run=>!run.ok);
  if(failures.length){
    rows.push('','## 需要檢查的操作','');
    for(const run of failures){
      const step=run.steps.find(s=>!s.ok);
      rows.push('- 第 '+run.number+' 輪 · '+(step?.name||'Browser checks')+
        (run.problems.length?' · '+run.problems.join('、'):''));
    }
  }
  const measurements=report.runs.flatMap(run=>run.steps.filter(s=>s.result?.displayedUpdates).map(s=>[run.number,s.result]));
  if(measurements.length) {
    rows.push('','## 連續推論中的 WebRTC','',
      '| 輪次 | 不同分數時間或耗時 | 播放 fps | 丟棄幀 | 最長觀測間隔 ms | 暫停回應 ms |','| --- | ---: | ---: | ---: | ---: | ---: |');
    for (const [round,m] of measurements)rows.push('| '+[round,m.displayedUpdates,m.fps,m.dropped,m.gapMs,m.pauseMs].join(' | ')+' |');
  }
  rows.push('','## 無障礙檢查','',
    '| 輪次 | 畫面 | 通過規則 | 需人工判讀 | 違規規則 |','| --- | --- | ---: | --- | --- |');
  for(const run of report.runs){
    for(const a of run.accessibility)rows.push('| '+[run.number,a.stage,a.passed,a.manualRules.join(', ')||'無',a.issues.join(', ')||'無'].join(' | ')+' |');
  }
  rows.push('','## 驗證範圍','',
    'QR 入口只檢查目前可用的頁面狀態。實體手機、遠端 VPN、雲端模型、麥克風與辨識準確率需另驗。',
    '詳細檢查值及失敗位置見 [JSON](acceptance.json)。');
  fs.writeFileSync(path.join(out,'acceptance.md'),rows.join('\n')+'\n',{mode:0o600});
  fs.writeFileSync(path.join(out,'acceptance.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
}

(async()=>{
  if (!cfg('EMAIL') || !cfg('PASSWORD') || cfg('TEST_SERVER')!=='1') throw Error(consent);
  if (!['127.0.0.1','localhost'].includes(base.hostname) || !['http:','https:'].includes(base.protocol)) throw Error(consent);
  const initial=reviewRuns([],cycles,attempts);
  fs.mkdirSync(out,{recursive:true,mode:0o700});
  const browser=await chromium.launch({executablePath:cfg('CHROMIUM'),args,headless:true});
  const report={started:new Date().toISOString(),browser:browser.version(),goal:cycles,attempts,...initial,runs:[]};
  try {
    while (report.outcome==='running') {
      const result=await round(browser,report.runs.length+1);
      report.runs.push(result);
      Object.assign(report,reviewRuns(report.runs,cycles,attempts));
      report.finished=new Date().toISOString();
      writeReport(report);
    }
    if (report.outcome!=='passed') throw Error('Acceptance '+report.outcome+'. Inspect acceptance.json, repair, then rerun.');
    console.log(report.streak+' consecutive browser journeys passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1;});
