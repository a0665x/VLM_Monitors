// This integration run uses installed local models and a synthetic red circle only.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const run=async()=>{
  const py=spawn(process.env.VLM_CHECK_PYTHON||path.join(root,'.venv/bin/python'),
    [path.join(__dirname,'vision_host.py')],{cwd:root,stdio:['ignore','pipe','inherit'],
      env:{...process.env,VLM_TEST_OLLAMA:process.argv.includes('--ollama-only')?'1':'0',VLM_UI_FIXTURE:process.argv.some(arg=>
        ['--ollama-only','--prompts-only','--scores-only','--cameras-only','--controls-only','--locale-only','--actions-only','--layout-only','--profile-only','--scene-only','--intervals-only'].includes(arg))?'1':'0'}});
  let browser;
  try {
    const line=await Promise.race([once(createInterface({input:py.stdout}),'line').then(([l])=>l),
      once(py,'exit').then(()=>{throw Error('Fixture failed to start');})]);
    const [port,code]=line.split(' ');
    assert.match(port,/^\d+$/);
    const baseURL='http://127.0.0.1:'+port;
    browser=await chromium.launch({executablePath:process.env.VLM_CHECK_CHROMIUM||'/usr/bin/chromium',headless:true});
    const context=await browser.newContext({baseURL,locale:'zh-TW',viewport:{width:1440,height:960}});
    const welcome=await context.newPage();
    await welcome.goto('/setup');
    await welcome.locator('#submit:enabled').waitFor();
    assert.equal(await welcome.locator('html').getAttribute('lang'),'en');
    assert.equal(await welcome.locator('#submit').textContent(),'Create administrator');
    await welcome.selectOption('[data-language-select]','zh-TW');
    await welcome.reload();
    await welcome.locator('#submit:enabled').waitFor();
    assert.equal(await welcome.locator('html').getAttribute('lang'),'zh-TW');
    assert.match(await welcome.locator('#submit').textContent(),/管理員/);
    await welcome.close();
    const {csrf}=await (await context.request.get('/auth/status')).json();
    const auth=await context.request.post('/auth/setup',{headers:{'X-CSRF-Token':csrf},
      data:{email:'local-ai@example.invalid',password:crypto.randomUUID(),code}});
    assert.equal(auth.status(),200);
    const page=await context.newPage();
    await page.route('**/proxy/**', route => route.abort());
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error('page failure',e.message);});
    page.setDefaultTimeout(14000);
    const sel=id=>page.locator('#'+id);
    const onMonitor=async()=>{
      await page.locator('[data-page-link="monitor"]').click();
      await page.waitForFunction(()=>document.body.dataset.page==='monitor');
    };
    const ready=()=>page.waitForFunction(()=>!document.querySelector('#profile-fields').disabled);
    const settled=async()=>{
      await page.waitForFunction(()=>!state.switching);
      assert.equal(await sel('profile-retry').isVisible(),false);
    };
    const pickEngine=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#engine-model').matches(':disabled'));
      await sel('engine-model').selectOption('qwen3.5:latest');
    };
    if(process.argv.includes('--ollama-only')){
      await require('./ollama.cjs')({page,context,errors,ready,settled});
      return;
    }
    if(process.argv.includes('--prompts-only')){
      await require('./prompts.cjs')({page,context,errors,ready,settled,onMonitor,pickEngine});
      return;
    }
    if(process.argv.includes('--scores-only')){
      await require('./scores.cjs')({page,context,errors});
      return;
    }
    if(process.argv.includes('--cameras-only')){
      await require('./cameras.cjs')({page,context,errors});
      return;
    }
    if(process.argv.includes('--controls-only')){
      await require('./controls.cjs')({page,context,errors});
      return;
    }
    if(process.argv.includes('--locale-only')){
      await require('./locale.cjs')({page,context,errors});
      return;
    }
    if(process.argv.includes('--intervals-only')){
      await require('./intervals.cjs')({page,context,errors});
      return;
    }
    if(process.argv.includes('--actions-only')){
      await require('./actions.cjs')({browser,baseURL,context});
      return;
    }
    if(process.argv.includes('--scene-only')){
      await require('./scene-preview.cjs')({page,context,errors});
      return;
    }
    if(process.argv.includes('--layout-only')){
      await require('./layout.cjs')({browser,baseURL,context});
      return;
    }
    if(process.argv.includes('--describe-only')){
      // Local model, generated test image and disposable account only.
      await page.goto('/#settings');
      await ready();
      await sel('category-vlm').check();
      await page.waitForFunction(()=>!document.querySelector('#engine-model').matches(':disabled'));
      await sel('engine-model').selectOption('qwen3-vl:2b');
      await sel('decision-mode').selectOption('describe');
      await sel('profile-prompt').fill('Name the shape and color you see in one short English sentence.');
      await settled();
      await page.waitForFunction(()=>state.decisionMode==='describe' && !state.switching);
      const locked=['threshold-slider','enable-sms-toggle','enable-webhook-toggle','twilio-sid','webhook-url',
        'sound-detection-toggle','sound-threshold-slider','audio-device-select'];
      for(const id of locked)assert.equal(await sel(id).isDisabled(),true,id);
      assert.ok(await page.locator('[data-target=notification-settings]').isDisabled());
      assert.ok(await sel('profile-add-scenario').isDisabled());
      assert.ok(await sel('profile-prompt').isEnabled());
      assert.ok(await sel('show-inference-overlay-toggle').isEnabled());
      assert.equal(await sel('show-inference-overlay-toggle').isChecked(),true);
      await page.click('label[for=show-inference-overlay-toggle]');
      await page.waitForFunction(()=>!state.inferenceOverlayEnabled);
      await sel('monitor-toggle').click();
      await page.waitForFunction(()=>state.results?.[state.selectedSourceId]?.description ||
        !!state.analysisError,null,{timeout:100000});
      const overlay=page.locator('.source-tile .description-caption.active').first();
      await overlay.waitFor();
      const caption=await overlay.innerText();
      assert.match(caption,/red/i);
      assert.match(caption,/circle/i);
      const result=await (await context.request.get('/api/status')).json();
      assert.equal(result.risk,false);
      assert.deepEqual(result.source_results[result.source_id].triggers,[]);
      assert.equal(result.source_results[result.source_id].description,caption);
      await onMonitor();
      assert.ok(await sel('timeline-plot').isHidden());
      assert.ok(await sel('timeline-record').isEnabled());
      assert.ok(await sel('describe-question').isEditable());
      for (const width of [1440,390,320]) {
        await page.setViewportSize({width,height:860});
        const bounds=await page.locator('.source-tile-stream').first().boundingBox();
        const rect=await overlay.boundingBox();
        assert.ok(rect.y>=bounds.y && rect.y<bounds.y+20 && rect.x>=bounds.x && rect.x+rect.width<=bounds.x+bounds.width+1);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        if(process.env.RULE_SHOTS)await page.screenshot({path:process.env.RULE_SHOTS+'/describe-'+width+'.png'});
      }
      await page.setViewportSize({width:1440,height:900});
      const user=await context.newPage();
      await user.route('**/proxy/**',route=>route.abort());
      await user.goto('/join?mode=watch');
      await user.locator('.description-caption').first().waitFor({timeout:10000});
      assert.equal(await user.locator('.description-caption').first().textContent(),caption);
      await user.close();
      const dual=await page.evaluate(data=>{
        delete data.timestamp;
        const sources=state.sources;
        state.sources=sources.concat({id:'phone',label:'Phone',ready:true,status:'online'});
        renderSourceGrid();
        data.source_results.phone={mode:'describe',description:'<b>Second camera</b>',triggers:['pet']};
        data.sound_risk=data.risk=true;
        updateRiskStatus(data);
        const captions=[...document.querySelectorAll('.source-stream-overlay-text')].map(n=>n.textContent);
        const alerts=document.querySelectorAll('[data-detection=alert],.source-stream-overlay-text b').length;
        state.sources=sources;
        renderSourceGrid();
        return {captions,alerts};
      },result);
      assert.deepEqual(dual,{captions:[caption,'<b>Second camera</b>'],alerts:0});
      await sel('monitor-toggle').click();
      await page.waitForFunction(()=>!state.autoAnalysis);
      await sel('profile-open').click();
      await ready();
      await sel('decision-mode').selectOption('direct');
      await settled();
      await page.waitForFunction(()=>state.decisionMode==='direct' && !state.switching);
      assert.equal(await page.locator('.description-caption.active').count(),0);
      assert.ok(await sel('threshold-slider').isEnabled());
      assert.ok(await page.locator('[data-target=notification-settings]').isEnabled());
      await onMonitor();
      assert.ok(await sel('timeline-plot').isVisible());
      assert.ok(await sel('timeline-handle').isEnabled());
      assert.ok(await page.locator('#prompt-library .prompt-add').isEnabled());
      assert.deepEqual(errors,[]);
      console.log('PASS Qwen3-VL generated description, camera-specific captions, host and client, event lockout, recording and return to direct');
      return;
    }
    if(process.argv.includes('--match-only')){
      // Exercise actual local Ollama on the fixture's generated red circle. Never point at production.
      await page.goto('/#settings');
      await ready();
      await sel('category-vlm').check();
      await page.waitForFunction(()=>!document.querySelector('#engine-model').matches(':disabled'));
      await sel('engine-model').selectOption('qwen3-vl:2b');
      await sel('profile-prompt').fill('Is a red circle visible?');
      await settled();
      await page.waitForFunction(()=>state.decisionMode==='direct');
      const frame=page.locator('.source-tile').first();
      const verdict=async expected=>{
        await page.waitForFunction(v=>state.results?.[state.selectedSourceId]?.verdict===v ||
          !!state.analysisError,expected,{timeout:100000});
        const info=await page.evaluate(()=>({result:state.results?.[state.selectedSourceId],
          text:document.getElementById('explanation-text').textContent,auto:state.autoAnalysis}));
        console.log('Local VLM',JSON.stringify(info));
        assert.ok(info.auto);
        assert.equal(info.result.verdict,expected);
        assert.equal(await frame.getAttribute('data-detection'),expected==='yes'?'alert':'detecting');
        if(process.env.RULE_SHOTS){
          await page.evaluate(()=>window.scrollTo(0,0));
          await page.screenshot({path:process.env.RULE_SHOTS+'/local-'+expected+'.png'});
        }
      };
      await sel('monitor-toggle').click();
      await verdict('yes');
      const start=Date.now();
      await sel('profile-prompt').fill('Is a green triangle visible?');
      await settled();
      console.log('Prompt update with debounce (ms)',Date.now()-start);
      await verdict('no');
      await onMonitor();
      await sel('prompt-textarea').fill('畫面中有紅色圓形嗎？');
      await verdict('yes');
      await sel('monitor-toggle').click();
      await page.waitForFunction(()=>!state.autoAnalysis);
      assert.equal(await frame.getAttribute('data-detection'),'idle');
      await sel('profile-open').click();
      await ready();
      assert.equal(await sel('profile-prompt').inputValue(),'畫面中有紅色圓形嗎？');
      assert.deepEqual(errors,[]);
      console.log('PASS continuous local VLM, YES → NO → YES, two editors, stop');
      return;
    }
    if(process.argv.includes('--profile-only')){
      const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
      assert.equal((await context.request.post('/seed-profiles',{headers})).status(),200);
      const writes=[];
      await page.addInitScript(()=>{
        // Browser-local recognition only. No live microphone is used.
        window.SpeechRecognition=class {
          static async available(options){return options.processLocally?'available':'unavailable';}
          set processLocally(v){this.local=v;}
          start(){
            if(!this.local)throw new Error('Network speech is forbidden');
            this.onresult({results:[[{transcript:'門口有包裹嗎？'}]]});
          }
          abort(){}
        };
      });
      page.on('request',req=>{
        if(req.method()==='POST' && /\/api\/(settings|prompt)\//.test(req.url()))writes.push(req.postDataJSON());
      });
      const shot=async name=>{
        if(process.env.PROFILE_ARTIFACTS)
          await sel('analysis-profile').screenshot({path:'temp/layers/'+name+'.png'});
      };
      const fit=async()=>{
        for(const width of [1440,390,320]){
          await page.setViewportSize({width,height:880});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
          if(process.env.RULE_SHOTS && await sel('profile-class-field').isVisible() && await sel('decision-panel').isVisible()){
            await sel('decision-panel').screenshot({path:process.env.RULE_SHOTS+'/chart-'+width+'.png'});
            await sel('profile-class-field').screenshot({path:process.env.RULE_SHOTS+'/rules-'+width+'.png'});
          }
          await shot(await sel('decision-mode').inputValue()+'-'+width);
        }
        await page.setViewportSize({width:1440,height:900});
      };
      await page.goto('/#monitor');
      await page.waitForFunction(()=>state.loaded && document.querySelectorAll('.scenario-card').length===6);
      assert.equal(await sel('monitor-mode').count(),0);
      await page.waitForSelector('#source-grid video');
      const snapshot=async name=>{if(process.env.RULE_SHOTS)await page.screenshot({path:process.env.RULE_SHOTS+'/'+name+'.png'});};
      const checkStates=async()=>{
        const status=await (await context.request.get('/api/status')).json();
        const phases=await page.evaluate(data=>{
          delete data.timestamp;
          const id=state.selectedSourceId;
          const cameras=state.sources;
          state.sources=cameras.concat({id:'phone',label:'Phone',ready:true,status:'online'});
          renderSourceGrid();
          const phase=id=>tiles.get(id).dataset.detection;
          const light=id=>tiles.get(id).querySelector('.source-tile-stream');
          const tick=()=>{
            updateRiskStatus(data);
            return [id,'phone'].map(key=>[phase(key),light(key).dataset.aiLight]);
          };
          const ready={mode:'siglip2',timestamp:new Date().toISOString(),latency_ms:540,triggers:[]};
          data.auto_analyze=true;
          data.analysis_running=true;
          data.source_results={[id]:ready,phone:{...ready,triggers:['pet']}};
          const result=[tick()];
          const alertPaint=getComputedStyle(light('phone'),'::before').backgroundImage;
          if(!alertPaint.includes('linear-gradient'))throw Error('Alert needs its own red light, '+alertPaint);
          if(!getComputedStyle(light(id),'::before').backgroundImage.includes('conic-gradient'))
            throw Error('Missing monitoring glow');
          if(getComputedStyle(light(id),'::after').pointerEvents!=='none' && !matchMedia('(prefers-reduced-motion:reduce)').matches)
            throw Error('The moving highlight must not intercept taps');
          const animation=getComputedStyle(tiles.get(id).querySelector('.source-tile-stream'),'::after').animationName;
          data.source_results={[id]:{...ready,triggers:['fire']},phone:{error:'offline'}};
          result.push(tick());
          tiles.get(id).resultAt-=120000;
          result.push(tick());
          data.auto_analyze=false;
          data.analysis_running=false;
          data.source_results={};
          result.push(tick());
          state.sources=cameras;
          renderSourceGrid();
          return {result,animation};
        },status);
        assert.deepEqual(phases.result,[
          [['detecting','detecting'],['alert','alert']],
          [['alert','alert'],['waiting','']],
          [['waiting',''],['waiting','']],
          [['idle',''],['idle','']]
        ]);
        return phases.animation;
      };
      assert.equal(await checkStates(),'vision-orbit');
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await checkStates(),'none');
      await page.emulateMedia({reducedMotion:'no-preference'});
      console.log('PASS per-camera signals, stale results, pause, next-frame priority and reduced motion');
      await page.evaluate(()=>window.testPlayer=document.querySelector('#source-grid video'));
      await sel('profile-open').click();
      await ready();
      assert.ok(await page.evaluate(()=>testPlayer===document.querySelector('#source-grid video')));
      assert.equal(await sel('profile-apply').count(),0);
      assert.ok(await sel('category-jev').isChecked());
      assert.equal(await sel('decision-mode').inputValue(),'siglip2');
      assert.ok(await sel('profile-engine').isHidden());
      await snapshot('jev');
      assert.equal(await page.locator('[data-rule], #trigger-settings, #event-rules-open').count(),0);
      assert.equal(await page.locator('#window-select [aria-pressed=true]').getAttribute('data-preset'),'standard');
      const steps=sel('window-select').locator('button');
      assert.deepEqual(await steps.allTextContents(),Array(5).fill(''));
      assert.deepEqual(await steps.evaluateAll(items=>items.map(b=>b.dataset.preset)),['five','steady','standard','quick','one']);
      assert.deepEqual(await steps.evaluateAll(items=>items.map(b=>b.getAttribute('aria-label'))),['極低','低','中','高','極高']);
      assert.deepEqual(await page.locator('#frame-settings .sensitivity-scale span').allTextContents(),['低敏','敏感']);
      assert.equal(await page.locator('#required-hits,#analysis-profile #threshold-slider').count(),0);
      assert.ok(await sel('direct-threshold').isHidden());
      assert.ok(await sel('show-inference-overlay-toggle').isChecked());
      assert.equal(await sel('window-select').evaluate(group=>getComputedStyle(group).backgroundImage),
        await sel('scene-levels').evaluate(group=>getComputedStyle(group).backgroundImage));
      assert.ok(await page.locator('#settings-chart canvas').isVisible());
      await steps.nth(2).press('ArrowRight');
      await settled();
      assert.equal(writes.at(-1).smoothing,'quick');
      assert.equal(writes.at(-1).trigger_rules,undefined);
      assert.equal(await sel('window-label').textContent(),'靈敏度');
      assert.equal(await page.locator('#settings-chart .window-summary').count(),0);
      assert.equal(await page.locator('#window-select [aria-pressed=true]').getAttribute('aria-label'),'高');
      for(const [level,preset] of [[1,'one'],[5,'five'],[2,'quick']]){
        await page.locator('#window-select [data-level="'+level+'"]').click();
        await settled();
        assert.equal(writes.at(-1).smoothing,preset);
      }
      await fit();
      await page.locator('#window-select [data-preset=standard]').click();
      await settled();
      const cap=sel('recording-limit'),unit=sel('recording-unit');
      await page.waitForFunction(()=>!document.getElementById('recording-limit').disabled);
      const capacity=async()=> (await (await context.request.get('/api/archive/capacity')).json()).limit_bytes;
      const originalCap=await capacity();
      await unit.selectOption('1073741824');
      assert.equal(await capacity(),originalCap);
      await cap.fill('0.5');
      const saved=page.waitForResponse(r=>r.url().includes('/api/archive/capacity') && r.request().method()==='POST');
      await cap.press('Enter');
      assert.equal((await saved).status(),200);
      assert.equal(await capacity(),512*1024**2);
      await unit.selectOption('1048576');
      assert.equal(await cap.inputValue(),'512');
      console.log('PASS five inference choices, live chart, autosave and recording capacity');
      await sel('category-vlm').check();
      await pickEngine();
      assert.match(await sel('engine-status').innerText(),/qwen3-vl:2b/);
      await sel('engine-model').selectOption('qwen3-vl:2b');
      assert.equal(await sel('engine-status').textContent(),'');
      await page.locator('#profile-text .voice-entry button').click();
      assert.equal(await sel('profile-prompt').inputValue(),'門口有包裹嗎？');
      await sel('profile-prompt').fill('Count red circles');
      assert.ok(await sel('profile-class-field').isHidden());
      assert.equal(await sel('decision-mode').locator('option').count(),2);
      await sel('decision-mode').selectOption('describe');
      assert.notEqual(await sel('profile-prompt').inputValue(),'Count red circles');
      await sel('decision-mode').selectOption('direct');
      assert.equal(await sel('profile-prompt').inputValue(),'Count red circles');
      await sel('engine-select').selectOption('vllm');
      await page.waitForFunction(()=>!!document.querySelector('#engine-status').textContent && document.querySelector('#engine-model option:disabled')?.value==='');
      assert.ok(await sel('install-ollama').isHidden());
      assert.equal(await page.locator('#engine-model option[value="@add-ollama"]').count(),0);
      assert.ok(await sel('vllm-help').isVisible());
      assert.ok(await sel('decision-service-status').evaluate(el=>el.classList.contains('warning')));
      await sel('engine-select').selectOption('ollama');
      await pickEngine();
      await fit();
      await sel('category-jev').check();
      assert.equal(await sel('decision-mode').locator('option').count(),6);
      await sel('decision-mode').selectOption('parallel_decision');
      await pickEngine();
      assert.ok(await sel('profile-text').isHidden());
      assert.ok(await sel('profile-class-field').isVisible());
      await sel('engine-model').selectOption('llama3.2-vision:11b');
      await settled();
      assert.equal(writes.at(-1).mode,'parallel_decision');
      assert.equal(writes.at(-1).engine.model,'llama3.2-vision:11b');
      await sel('decision-mode').selectOption('ollama_laya');
      await pickEngine();
      assert.match(await sel('decision-service-status').innerText(),/0.21.0.*0.40/);
      assert.ok(await sel('decision-service-status').evaluate(el=>el.classList.contains('warning')));
      await sel('decision-mode').selectOption('jev');
      assert.ok(await sel('profile-engine').isHidden());
      assert.match(await sel('decision-service-status').innerText(),/ALLOW_JEV_IMAGES/);
      await sel('profile-reset').click();
      await sel('category-jev').check();
      await sel('decision-mode').selectOption('smolvlm');
      await page.locator('#question-list summary').click();
      assert.match(await sel('question-list').textContent(),/puppy.*kitten/);
      await fit();
      await sel('decision-mode').selectOption('laya');
      assert.ok((await sel('question-list').textContent()).includes('Is a cat or dog visible?'));
      await sel('decision-mode').selectOption('smolvlm');
      await page.locator('#profile-classes [data-class-id=smoke]').click();
      assert.equal(await page.locator('#window-select [aria-pressed=true]').getAttribute('data-preset'),'standard');
      await settled();
      assert.doesNotMatch(await page.locator('#settings-chart canvas').getAttribute('aria-label'),/煙霧/);
      await fit();
      await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      const violations=await page.evaluate(async()=>(await axe.run('#analysis-profile')).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(violations,[]);
      await settled();
      await sel('decision-mode').selectOption('siglip2');
      await settled();
      await page.route('**/api/settings/profile',route=>route.fulfill({status:503,json:{error:'Fixture unavailable'}}),{times:1});
      await sel('decision-mode').selectOption('smolvlm');
      await sel('profile-retry').waitFor();
      assert.match(await sel('decision-service-status').innerText(),/Fixture unavailable/);
      assert.match(await sel('profile-active').innerText(),/SigLIP/);
      await sel('profile-retry').click();
      await settled();
      assert.equal(writes.at(-1).mode,'smolvlm');
      assert.equal(writes.at(-1).engine,undefined);
      assert.equal(writes.at(-1).smoothing,'standard');
      await onMonitor();
      await page.waitForFunction(()=>document.getElementById('analysis-provider').textContent.includes('SmolVLM'));
      await sel('profile-open').click();
      await ready();
      assert.equal(await page.locator('#window-select [aria-pressed=true]').getAttribute('data-preset'),'standard');
      await onMonitor();
      await sel('edit-single-prompt').click();
      await ready();
      await pickEngine();
      assert.equal(await sel('decision-mode').inputValue(),'direct');
      await settled();
      assert.match(await sel('profile-active').innerText(),/YES/);
      // Slow acknowledgement while typing. Retain focus and write the newest value on the next epoch.
      await page.route('**/api/settings/profile', async route=>{
        await new Promise(resolve=>setTimeout(resolve,950));await route.continue();
      }, {times:1});
      const pending=page.waitForRequest(r=>r.url().endsWith('/api/settings/profile'));
      await page.evaluate(()=>scrollTo(0,0));
      await snapshot('vlm');
      await sel('profile-prompt').evaluate(el=>{
        el.value='輸';
        el.dispatchEvent(new InputEvent('input',{isComposing:true,bubbles:true}));
      });
      const composing=writes.length;
      await page.waitForTimeout(710);
      assert.equal(writes.length,composing);
      await sel('profile-prompt').fill('First phrase');
      await pending;
      await sel('profile-prompt').fill('Count red circles');
      await settled();
      assert.ok(await sel('profile-prompt').evaluate(el=>el===document.activeElement));
      assert.equal(writes.at(-1).prompt,'Count red circles');
      assert.equal(writes.at(-1).epoch,writes.at(-2).epoch+1);
      const savedCount=writes.length;
      await onMonitor();
      assert.equal(await sel('prompt-textarea').inputValue(),'Count red circles');
      assert.ok(await page.evaluate(()=>testPlayer===document.querySelector('#source-grid video')));
      await page.reload();
      await page.waitForFunction(()=>state.loaded && document.querySelector('#prompt-textarea').value==='Count red circles');
      // Prompt cards are separate from the named, multi-scenario decision model.
      assert.equal(await sel('save-prompt-scenario').count(),0);
      await page.locator('#prompt-library .prompt-add').click();
      assert.equal(await sel('prompt-content').inputValue(),'Count red circles');
      await page.locator('.prompt-card-form .action-cancel').click();
      assert.equal(writes.length,savedCount);
      await sel('profile-open').click();
      await ready();
      await sel('category-jev').check();
      await sel('decision-mode').selectOption('laya');
      await settled();
      await onMonitor();
      const beforeAdd=writes.length;
      const addCard=page.locator('[data-scenario=custom]');
      const form=page.locator('.action-dialog[open] .scenario-form');
      const confirm=form.locator('.action-confirm');
      const cancel=form.locator('.action-cancel');
      await addCard.click();
      await confirm.click();
      assert.ok((await form.locator('[role=alert]').innerText()).length);
      await sel('scenario-name').fill('有人出現');
      await sel('scenario-condition').fill('Is a red circle visible?');
      await confirm.click();
      assert.match(await form.locator('[role=alert]').innerText(),/同名/);
      assert.equal(await sel('scenario-model').count(),0);
      assert.equal(writes.length,beforeAdd);
      await sel('scenario-name').fill('紅色圓圈');
      await page.setViewportSize({width:320,height:720});
      assert.ok(await form.evaluate(f=>f.scrollWidth<=f.clientWidth+1));
      const added=page.waitForResponse(r=>r.url().endsWith('/api/settings/profile')&&r.request().method()==='POST');
      await confirm.click();
      const info=await (await added).json();
      const row=info.settings.custom_scenarios[0];
      assert.equal(info.settings.mode,'laya');
      assert.equal(row.name,'紅色圓圈');
      assert.equal(info.status.decision_settings.custom_scenarios[0].prompt,undefined);
      const card=page.locator('[data-scenario="'+row.id+'"]');
      await card.waitFor();
      assert.equal(await card.getAttribute('aria-pressed'),'true');
      await page.reload();
      await card.waitFor();
      assert.equal(await page.locator('.decision-table tr').count(),7);
      assert.equal(await page.locator('.timeline-lane[data-category="custom:紅色圓圈"]').count(),1);
      assert.match(await page.locator('.decision-distribution').getAttribute('aria-label'),/紅色圓圈/);
      const preview=await (await context.request.get('/api/status')).json();
      // Read the injected score in this turn, before the test host publishes its next empty status.
      const rendered=await page.evaluate(({preview,key})=>{
        delete preview.timestamp;
        const probabilities={present:.798,absent:.2,unknown:.002};
        preview.decision_result={timestamp:Date.now(),frame_id:64,total_ms:416,results:{[key]:{state:'present',probabilities}},
          triggers:{[key]:{active:false,hits:1,window:5,required:3,history:['present']}}};
        updateRiskStatus(preview);
        return {chart:document.querySelector('.decision-distribution').getAttribute('aria-label'),
          cell:document.querySelectorAll('.decision-table tr:last-child td')[1].textContent};
      },{preview,key:row.id});
      assert.match(rendered.chart,/紅色圓圈: 79.8/);
      assert.doesNotMatch(rendered.chart,/\d+\s*\/\s*5/);
      assert.equal(rendered.cell,'79.80');
      await page.evaluate(()=>document.fonts.ready);
      const measure=()=>sel('event-timeline').evaluate(el=>el.getBoundingClientRect().top+scrollY);
      const sameTop=await measure();
      await card.click();
      await page.evaluate(()=>window.flushDecisionEdits());
      assert.equal(await card.getAttribute('aria-pressed'),'false');
      assert.doesNotMatch(await page.locator('.decision-distribution').getAttribute('aria-label'),/紅色圓圈/);
      assert.equal(await measure(),sameTop);
      assert.equal(await page.locator('.decision-table tr').count(),7);
      assert.equal(await page.locator('.timeline-lane[data-category="custom:紅色圓圈"]').count(),1);
      await page.setViewportSize({width:1440,height:960});
      await sel('profile-open').click();
      await ready();
      assert.equal(await page.locator('#window-select [aria-pressed=true]').getAttribute('data-preset'),'standard');
      const option=page.locator('[data-class-id="'+row.id+'"]');
      await option.click();
      if(!await sel('question-list').evaluate(el=>el.open))await page.locator('#question-list summary').click();
      assert.ok((await sel('question-list').textContent()).includes(row.prompt));
      await page.locator('.custom-class button').nth(1).click();
      assert.equal(await sel('scenario-condition').inputValue(),row.prompt);
      await sel('scenario-name').fill('門口包裹');
      await sel('scenario-condition').fill('Is a package visible?');
      await confirm.click();
      assert.ok((await sel('question-list').textContent()).includes('Is a package visible?'));
      await settled();
      await onMonitor();
      assert.match(await card.innerText(),/門口包裹/);
      await addCard.click();
      assert.equal(await sel('scenario-model').count(),0);
      await sel('scenario-name').fill('車庫');
      await sel('scenario-condition').fill('Is the garage open?');
      await confirm.click();
      await page.locator('.decision-table tr').nth(7).waitFor({state:'attached'});
      await sel('profile-open').click();
      await ready();
      assert.equal(await page.locator('#window-select [aria-pressed=true]').getAttribute('data-preset'),'standard');
      console.log('PASS smoothing, autosave, custom rename and persistence');
      for(let i=0;i<2;i++){
        await page.locator('.custom-class').first().locator('button').last().click();
        await page.locator('.action-dialog[open] .action-confirm').click();
      }
      await sel('profile-add-scenario').click();
      await sel('scenario-name').fill('草稿');
      await sel('scenario-condition').fill('Is the door open?');
      await confirm.click();
      assert.equal(await page.locator('.custom-class').count(),1);
      await page.locator('.custom-class button').last().click();
      await page.locator('.action-dialog[open] .action-confirm').click();
      await page.locator('.custom-class').waitFor({state:'detached'});
      await settled();
      await onMonitor();
      assert.equal(await card.count(),0);
      assert.equal(await page.locator('.decision-table tr').count(),6);
      assert.equal((await (await context.request.get('/api/settings/decisions')).json()).prompt,'Count red circles');
      console.log('PASS scenario create, cancel, duplicate, VLM separation, persistence, score, lane, toggle, edit, remove and settings editor');
      await sel('edit-single-prompt').click();
      await ready();
      await pickEngine();
      await settled();
      await onMonitor();
      await sel('profile-open').click();
      await ready();
      assert.ok(await sel('category-vlm').isChecked());
      await sel('category-jev').check();
      await sel('decision-mode').selectOption('laya');
      await settled();
      await onMonitor();
      await sel('event-timeline').waitFor();
      const offset=()=>sel('event-timeline').evaluate(el=>el.getBoundingClientRect().top+scrollY);
      await page.evaluate(()=>document.fonts.ready);
      const before=await offset();
      const posted=page.waitForResponse(r=>r.url().endsWith('/api/settings/decisions')&&r.request().method()==='POST');
      await page.locator('.scenario-card[data-scenario=pet]').click();
      assert.equal((await posted).status(),200);
      await page.evaluate(()=>window.flushDecisionEdits());
      assert.equal(await offset(),before);
      const data=await (await context.request.get('/api/status')).json();
      for (const width of [1440,390,320]) {
        await page.setViewportSize({width,height:880});
        for (const expanded of [false,true]){
          const outcome=await page.evaluate(async ({data,expanded})=>{
            const node=s=>document.querySelector(s);
            const vals={state:'absent',probabilities:{present:.12,absent:.80,unknown:.08}};
            const names=['person','baby','fire','smoke','pet'];
            delete data.timestamp;data.auto_analyze=true;
            function render(scenarios,result){
              data.decision_settings={mode:'laya',scenarios};
              data.decision_result=result?{model:'fixture',timestamp:Date.now(),frame_id:1,total_ms:564,results:Object.fromEntries(scenarios.map(k=>[k,vals]))}:null;
              updateRiskStatus(data);
            }
            render(names,true);
            const canvas=node('.decision-distribution'), details=node('#decision-panel details');
            details.open=expanded;
            const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            await tick();
            const measure=()=>Math.round(node('#event-timeline').getBoundingClientRect().top+scrollY);
            const top=measure();
            render(names.slice(0,3),false); await tick();
            const delta=measure()-top;
            const hidden=node('.decision-distribution').hidden;
            const keptDetails=node('#decision-panel details').open===expanded;
            const reduced=node('.decision-distribution').getAttribute('aria-label');
            render(names.slice(0,3),true); await tick();
            return {delta,hidden,keptDetails,stable:canvas===node('.decision-distribution'),after:measure()-top,
              onlyThree:reduced.split(' · ').length===3};
          },{data,expanded});
          const scores=await sel('decision-panel').boundingBox(),timeline=await sel('event-timeline').boundingBox();
          assert.equal(scores.width,timeline.width);
          assert.equal(scores.x,timeline.x);
          if(!expanded && process.env.RULE_SHOTS)await sel('decision-panel').screenshot({path:path.join(root,process.env.RULE_SHOTS,'chart-'+width+'.png')});
          console.log(width,expanded,JSON.stringify(outcome));
          assert.deepEqual(outcome,{delta:0,hidden:false,keptDetails:true,stable:true,after:0,onlyThree:true});
        }
      }
      assert.deepEqual(errors,[]);
      console.log('PASS instant switching, same player, prerequisites, retry, latest edit, prompt persistence and layout');
      let readyShare=false;
      await page.route('**/api/share',route=>route.fulfill({json:readyShare?
        {ready:true,url:'https://fixture.example.ts.net:15443/join'}:{ready:false,message:'Private HTTPS is not configured.'}}));
      await page.route('**/api/share/qr.svg*',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'}));
      await page.evaluate(()=>navigateHost('connect'));
      await page.locator('#phone-connect [data-share-setup]').waitFor();
      readyShare=true;
      await page.locator('#phone-connect [data-connect-link]').waitFor({timeout:7500});
      assert.ok(await page.locator('#phone-connect [data-share-setup]').isHidden());
      console.log('PASS automatic QR refresh on an already open page');
      return;
    }
    if(process.argv.includes('--timeline-only')){
      const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
      const seeded=await context.request.post('/seed-timeline',{headers});
      assert.equal(seeded.status(),200);
      const {stamp}=await seeded.json();
      const calls=[], media=[], writes=[];
      page.on('request',r=>{
        if(r.url().includes('/api/archive/clip/'))media.push(r.url());
        if(r.url().includes('/api/archive/config'))writes.push(r.postDataJSON());
      });
      const box=page.locator('.event-review[open]'), accept=page.locator('.action-dialog[open] .action-confirm');
      const cancel=page.locator('.action-dialog[open] .action-cancel');
      page.on('request',r=>{if(/\/api\/monitor\/timeline\/\d+$/.test(r.url()))calls.push(r.url());});
      await page.goto('/#monitor');
      const plot=sel('timeline-plot'), detail=sel('timeline-detail');
      const bar=page.locator('[data-category="person"] .trigger-bar').first();
      await bar.waitFor({state:'visible'});
      assert.equal(await page.locator('.timeline-lane').count(),5);
      assert.equal(await page.locator('#timeline-footage span').count(),1);
      assert.match(await sel('timeline-available').innerText(),/可回放/);
      assert.equal(await detail.isVisible(),false);
      assert.equal(calls.length,0);
      assert.equal(await sel('timeline-now').evaluate(n=>getComputedStyle(n).borderLeftStyle),'dashed');
      await sel('event-timeline').scrollIntoViewIfNeeded();
      const snap=async name=>{if(process.env.TIMELINE_ARTIFACTS)await sel('event-timeline').screenshot({path:path.join(root,'temp','timeline-'+name+'.png')});};
      await snap('desktop');
      const elapsed=[];
      for(const h of [3,8,24,168,1]){
        const boot=await page.evaluate(()=>performance.now());
        const control=page.locator('[data-hours="'+h+'"]');
        const updated=page.waitForResponse(r=>r.url().includes('/api/monitor/timeline?') &&
            Math.abs(+new URL(r.url()).searchParams.get('end')-new URL(r.url()).searchParams.get('start')-h*3600)<.01);
        await control.click();
        assert.equal(await control.getAttribute('aria-pressed'),'true');
        elapsed.push(Math.round(await page.evaluate(()=>performance.now())-boot));
        await updated;
      }
      const rect=await plot.boundingBox();
      const marker=await sel('timeline-now').boundingBox();
      assert.ok(Math.abs((marker.x-rect.x)/rect.width-.75)<.012);
      const x=rect.x+rect.width*.35,y=rect.y+17;
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x+rect.width*.34,y,{steps:9});await page.mouse.up();
      assert.equal(await sel('timeline-live').getAttribute('aria-pressed'),'false');
      assert.equal(await sel('timeline-now').isVisible(),false);
      await sel('timeline-handle').focus();
      const before=await sel('timeline-period').innerText();
      await page.keyboard.press('ArrowLeft');
      assert.notEqual(await sel('timeline-period').innerText(),before);
      await sel('timeline-live').click();
      await page.mouse.move(x,y); await page.mouse.down();
      await page.mouse.move(x-rect.width*.15,y,{steps:6}); await page.mouse.up();
      assert.ok((await sel('timeline-now').boundingBox()).x<marker.x-rect.width*.12);
      await sel('timeline-live').click();
      await bar.click();
      const thumb=box.locator('.event-thumb');
      const loaded=()=>page.waitForFunction(()=>document.querySelector('.event-review[open] .event-thumb img')?.naturalWidth===480);
      await loaded();
      await detail.locator('summary').click();
      await detail.getByText(/Fixture/).waitFor({state:'visible'});
      await box.waitFor();
      assert.equal(calls.length,1);
      assert.equal(media.length,0,'No video until confirmed');
      await page.keyboard.press('Escape');
      await box.waitFor({state:'detached'});
      assert.equal(media.length,0);
      await bar.click();
      await loaded();
      if(process.env.TIMELINE_ARTIFACTS)await box.screenshot({path:path.join(root,'temp','timeline-confirm.png')});
      await thumb.click();
      const reviewVideo=box.locator('video');
      await page.waitForFunction(()=>{const v=document.querySelector('.event-review video');return v && !v.paused && v.currentTime>=4;});
      const seek=box.locator('input');
      assert.equal(+await seek.getAttribute('min'),stamp-10);
      assert.equal(+await seek.getAttribute('max'),stamp+13);
      await box.locator('.review-toggle').click();
      assert.equal(await reviewVideo.evaluate(v=>v.paused),true);
      await box.locator('.review-jump').click();
      await page.waitForFunction(ts=>+document.querySelector('.event-review input').value>=ts,stamp);
      if(process.env.TIMELINE_ARTIFACTS)await box.screenshot({path:path.join(root,'temp','timeline-playing.png')});
      await cancel.click();
      await box.waitFor({state:'detached'});
      await snap('selected');
      assert.equal(await detail.isVisible(),false);
      await bar.click();
      await detail.getByText('下一個事件').click();
      await detail.getByText('2 / 2').waitFor({state:'visible'});
      await page.waitForFunction(()=>document.querySelector('.event-review[open] .event-thumb img')?.naturalWidth===960);
      await detail.getByText('上一個事件').click();
      await detail.locator('summary').click();
      await detail.locator('a').waitFor();
      assert.equal(+new URL(await detail.locator('a').getAttribute('href'),baseURL).searchParams.get('at'),stamp);
      await cancel.click();
      assert.equal(await detail.isVisible(),false);
      for(const width of [390,320]){
        await page.setViewportSize({width,height:860});
        await sel('event-timeline').scrollIntoViewIfNeeded();
        await snap(width);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
      await page.setViewportSize({width:1300,height:940});
      await sel('timeline-record').click();
      await cancel.click();
      assert.equal(writes.length,0);
      await sel('timeline-record').click();
      await accept.click();
      await page.waitForFunction(()=>document.querySelector('#timeline-record').dataset.state==='waiting');
      assert.equal(writes.length,1);
      assert.equal(writes[0].enabled,true);
      await sel('timeline-record').click();
      await cancel.click();
      assert.equal(writes.length,1);
      await page.locator('[data-category=fire] button').first().click();
      await box.locator('.review-notice').waitFor();
      assert.equal(await accept.count() && await accept.isVisible(),false);
      await cancel.click();
      await sel('timeline-record').click();
      await accept.click();
      await page.waitForFunction(()=>document.querySelector('#timeline-record').dataset.state==='off');
      assert.equal(writes[1].enabled,false);
      const future=/\/api\/monitor\/timeline\/\d+$/;
      let attempts=0;
      await page.route(future,async route=>{
        const response=await route.fetch(), data=await response.json();
        if(++attempts===1)Object.assign(data.review,{pending:true,clips:[],recording:true});
        await route.fulfill({response,json:data});
      });
      await bar.click();
      await accept.click();
      await page.waitForFunction(()=>!!document.querySelector('.event-review video')?.videoWidth);
      assert.equal(attempts,2,'Retry when a file closes, without a second confirmation');
      await cancel.click();
      await page.unroute(future);
      assert.equal(await sel('monitor-mode').count(),0);
      const cards=page.locator('.scenario-card');
      await cards.first().waitFor();
      const changes=page.waitForResponse(r=>r.url().includes('/api/settings/decisions')&&r.request().method()==='POST');
      await page.evaluate(()=>{for(const key of ['fire','baby'])document.querySelector('[data-scenario="'+key+'"]').click();});
      const changed=await changes;
      assert.equal(changed.status(),200);
      assert.deepEqual((await changed.json()).settings.scenarios,['person','smoke','pet']);
      await page.evaluate(()=>window.flushDecisionEdits());
      const status=await (await context.request.get('/api/status')).json();
      const actions=[];
      await page.route('**/api/analysis/auto',async route=>{
        actions.push('auto:'+route.request().postDataJSON().enabled);
        await route.fulfill({json:{success:true,enabled:false}});
      });
      await page.evaluate(d=>{delete d.timestamp;updateRiskStatus({...d,analysis_running:true,auto_analyze:true});},status);
      await sel('monitor-toggle').click();
      await page.waitForFunction(()=>!state.autoAnalysis && !state.savingAuto);
      assert.deepEqual(actions,['auto:false']);
      assert.equal(await page.locator('[data-ai-light=detecting],[data-ai-light=alert]').count(),0);
      await sel('profile-open').click();
      await ready();
      await page.locator('#inference-tools summary').click();
      assert.equal(await page.locator('#inference-tools button').count(),0);
      assert.equal(await page.locator('#analyze-once-btn').count(),0);
      await onMonitor();
      await bar.click();
      await detail.locator('summary').click();
      await detail.locator('a').click();
      await sel('playback-video').waitFor({state:'visible'});
      await page.waitForFunction(ts=>Math.abs(Date.parse(document.querySelector('#playback-time').dateTime)/1000-ts)<.1,stamp);
      assert.deepEqual(errors,[]);
      console.log('PASS timeline ranges, drag, keyboard, lazy event disclosure, grouped navigation, replay, late segment, pause + read-only results, rapid scenario edits, mobile; clicks ms including driver',elapsed);
      return;
    }
    if(process.argv.includes('--metrics-only')){
      // Keep the camera and real classifier out of this UI regression.
      const response = await context.request.get('/api/metrics');
      assert.equal(response.status(),200);
      const actual = (await response.json()).gpu;
      if(actual)assert.ok(actual.utilization_percent>=0 && actual.utilization_percent<=100);
      const status = await (await context.request.get('/api/status')).json();
      status.active_model = 'Laya · Qwen3.5-0.8B';
      status.decision_settings = {mode:'laya',scenarios:['person']};
      status.continuous_analysis = false;
      status.analysis_interval = 5;
      let sample;
      await page.route('**/api/metrics', r=>r.fulfill({json:{gpu:sample}}));
      await page.route('**/api/status',r=>r.fulfill({json:status}));
      for(const [device,dtype,gpu,text,expected] of [
        ['cpu','float32',{utilization_percent:54.7},'54.7%','CPU · FP32'],
        ['cuda:0','bfloat16',{utilization_percent:0},'0%','GPU (CUDA) · BF16'],
        [undefined,undefined,null,'N/A','主機處理'],
        [undefined,undefined,{},'N/A','主機處理']
      ]){
        sample=gpu;
        status.decision_result={device,dtype,frame_id:'test',timestamp:new Date().toISOString(),
          total_ms:21000,results:{person:{state:'unknown',abstained:true,probabilities:null}}};
        await page.goto('/?metrics='+encodeURIComponent(text+expected+String(!!gpu))+'#monitor');
        await page.waitForFunction(([value,label])=>document.getElementById('gpu-usage').textContent===value &&
          document.getElementById('monitor-summary')?.textContent.includes(label),[text,expected]);
        assert.match(await sel('monitor-summary').textContent(),/每次分析後等待 5 s/);
        assert.ok(await sel('monitor-summary').isHidden());
        for(const width of [1440,390,320]){
          await page.setViewportSize({width,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        }
      }
      assert.deepEqual(errors,[]);
      console.log('PASS system GPU, missing vs idle, CPU and CUDA labels, post-analysis wait, mobile. Actual API',actual?.source,actual?.utilization_percent);
      return;
    }
    const mode=async value=>{
      await sel('profile-open').click();
      await ready();
      await sel(['direct','describe'].includes(value)?'category-vlm':'category-jev').check();
      await sel('decision-mode').selectOption(value);
      if(await sel('profile-engine').isVisible())await pickEngine();
      await settled();
      await onMonitor();
    };
    await page.goto('/#monitor');
    await page.waitForFunction(()=>state.loaded && document.body.classList.contains('parallel-decisions'));
    await sel('edit-single-prompt').click();
    await ready();
    await pickEngine();
    await settled();
    await onMonitor();
    await sel('prompt-textarea').waitFor({state:'visible'});
    const prompt='Is a red circle visible?';
    await sel('prompt-textarea').fill(prompt);
    await sel('prompt-textarea').press('Tab');
    await page.waitForFunction(p=>document.querySelector('#prompt-library .prompt-recent')?.title===p,prompt);
    await page.reload();
    await sel('prompt-textarea').waitFor({state:'visible'});
    await page.waitForFunction(p=>document.getElementById('prompt-textarea').value===p,prompt);
    await mode('describe');
    await sel('describe-question').fill('What shape and color are visible? Answer in English.');
    const saved=page.waitForResponse(r=>r.url().endsWith('/api/settings/decisions')&&r.request().method()==='POST');
    const trigger=page.waitForResponse(r=>r.url().endsWith('/api/analysis/auto'));
    await sel('profile-open').click();
    await ready();
    await page.locator('#inference-tools summary').click();
    const [savedResponse,triggerResponse]=await Promise.all([saved,trigger,sel('monitor-toggle').click()]);
    assert.equal(savedResponse.status(),200);
    assert.equal(triggerResponse.status(),200);
    await page.waitForFunction(()=>document.querySelector('#status-text').textContent==='已完成畫面解說',
      null,{timeout:135000});
    const answer=await sel('explanation-text').innerText();
    assert.match(answer,/red/i);assert.match(answer,/circle/i);
    console.log('description',answer.slice(0,100));
    await sel('monitor-toggle').click();
    await page.waitForFunction(()=>!state.autoAnalysis);
    await onMonitor();
    await mode('direct');
    assert.equal(await sel('prompt-textarea').inputValue(),prompt);
    await mode('describe');
    assert.match(await sel('describe-question').inputValue(),/shape and color/);
    await mode('laya');
    await mode('parallel_decision');
    await sel('analysis-provider').click();
    await sel('engine-model').waitFor({state:'visible'});
    await page.waitForFunction(()=>document.getElementById('engine-model').value==='qwen3.5:latest');
    assert.equal(await sel('engine-model').locator('option').last().getAttribute('value'),'@add-ollama');
    await sel('decision-mode').selectOption('jev');
    assert.ok(await sel('decision-service-status').evaluate(el=>el.classList.contains('warning')));
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS prompt, history, description, Laya, classifier, engine, install menu, cloud guard and viewport');
  } finally {
    await browser?.close();
    py.kill();
  }
};
run().catch(error=>{console.error(error);process.exitCode=1;});
