// Real pointer and touch actions against a disposable host. Intercept downloads,
// camera selection and export to force races and failures without external effects.
const assert = require('node:assert/strict');
const path = require('node:path');
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
module.exports=async ({browser,baseURL,context})=>{
  const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
  for(const fixture of ['profiles','timeline']){
    assert.equal((await context.request.post('/seed-'+fixture,{headers})).status(),200);
  }
  const signedOut=await browser.newContext({baseURL,locale:'zh-TW'});
  try{
    const page=await signedOut.newPage();
    let attempts=0;
    await page.route('**/auth/status',route=>++attempts===1?route.abort():route.continue());
    await page.goto('/login');
    await page.click('#retry-login');
    await page.waitForSelector('#submit:enabled');
    assert.equal(attempts,2);
    await page.fill('#password','test-only');
    await page.click('#reveal');
    assert.equal(await page.getAttribute('#password','type'),'text');
    console.log('PASS login retry and password visibility');
  }finally{await signedOut.close();}
  const storageState=await context.storageState();
  for(const width of [1440,390,320]){
    const mobile=width<700;
    const ctx=await browser.newContext({storageState,baseURL,locale:'zh-TW',hasTouch:mobile,isMobile:mobile,
      viewport:{width,height:mobile?844:960},reducedMotion:mobile?'reduce':'no-preference'});
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    const pick=selector=>page.locator(selector).first();
    const press=selector=>mobile ? pick(selector).tap() : pick(selector).click();
    const ready=selector=>pick(selector+':enabled').waitFor();
    const shot=async name=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
      const sizes=await page.locator('#install-ollama :is(button,input,a):visible').evaluateAll(items=>
        items.map(node=>[node.id,node.offsetWidth,node.offsetHeight]));
      assert.ok(sizes.length>=3 && sizes.every(([,w,h])=>w>=44 && h>=44),JSON.stringify(sizes));
      if(process.env.RULE_SHOTS)await pick('#profile-engine').screenshot({path:path.join(
        process.env.RULE_SHOTS,name+'-'+width+'.png')});
    };
    try{
      let posts=0,writes=0,installed=false;
      const model='molmo3:4b';
      await page.route('**/proxy/**',route=>route.abort());
      await page.route('**/api/settings/engine?*',route=>route.fulfill({json:{
        backend:'ollama',available:installed,models:installed?[model]:[]
      }}));
      await page.route('**/api/settings/profile',async route=>{
        const body=route.request().postDataJSON();
        assert.equal(body.engine.model,model);
        writes++;
        const status=await (await ctx.request.get('/api/status')).json();
        status.decision_settings.mode=body.mode;
        await route.fulfill({json:{status}});
      });
      await page.route('**/api/settings/ollama/install',async route=>{
        if(route.request().method()==='POST'){
          posts++;
          assert.equal(route.request().postDataJSON().model,model);
          await delay(360);
          return route.fulfill({json:{model,state:posts===1?'failed':'pulling',percent:31}});
        }
        if(posts>1)installed=true;
        return route.fulfill({json:{model,state:installed?'installed':'idle'}});
      });
      let saves=0, soundChanges=0;
      await page.route('**/api/devices/audio',route=>route.fulfill({json:{
        available:true,devices:['Test Mic'],current:'Test Mic'
      }}));
      await page.route('**/api/sound/toggle',async route=>{
        soundChanges++;
        await delay(400);
        return route.fulfill({status:503,json:{success:false,error:'Microphone unavailable'}});
      });
      await page.route('**/api/config/twilio',async route=>{
        saves++;
        await delay(400);
        return route.fulfill({status:400,json:{success:false,error:'Missing required fields'}});
      });
      await page.goto('/#settings');
      await ready('#category-vlm');
      await press('[data-target=notification-settings]');
      await press('#save-twilio-btn');
      assert.ok(await pick('#save-twilio-btn').isDisabled());
      await pick('#save-twilio-btn').evaluate(button=>button.click());
      await press('dialog[open] .action-cancel');
      await ready('#save-twilio-btn');
      assert.equal(saves,1);
      await press('[data-target=device-settings]');
      await press('label[for=sound-detection-toggle]');
      await press('dialog[open] .action-cancel');
      assert.equal(soundChanges,1);
      assert.ok(!await pick('#sound-detection-toggle').isChecked());
      assert.ok(await pick('#sound-detection-toggle').isEnabled());
      console.log('PASS',width,'notification guard and microphone rollback');
      await press('label:has(#category-vlm)');
      const selector=pick('#engine-model');
      await ready('#engine-model');
      assert.equal(await selector.locator('option').last().getAttribute('value'),'@add-ollama');
      assert.ok(await pick('#install-ollama').isHidden());
      await selector.selectOption('@add-ollama');
      await ready('#install-model');
      assert.equal(await selector.inputValue(),'');
      const catalog=pick('#install-catalog');
      assert.equal(await catalog.getAttribute('href'),'https://ollama.com/search?c=vision');
      assert.equal(await catalog.getAttribute('target'),'_blank');
      await press('#install-close');
      assert.ok(await pick('#install-ollama').isHidden());
      await selector.selectOption('@add-ollama');
      await ready('#install-model');
      await pick('#install-model').fill('https://other.invalid/repo');
      assert.ok(await pick('#install-start').isDisabled());
      await pick('#install-model').fill('ollama run '+model);
      await ready('#install-start');
      await shot('setup');
      await press('#install-start');
      assert.ok(await pick('#install-start').isDisabled());
      await pick('#install-start').evaluate(b=>b.click());
      await pick('#install-status.warning').waitFor();
      await ready('#install-start');
      assert.equal(posts,1);
      await press('#install-start');
      await page.waitForFunction(()=>document.querySelector('#install-status').textContent.includes('31%'));
      assert.equal(await pick('#install-progress').evaluate(p=>p.value),31);
      await ready('#install-use');
      assert.equal(await selector.inputValue(),'');
      assert.equal(await selector.locator('option').last().getAttribute('value'),'@add-ollama');
      assert.equal(await selector.locator('option[value="molmo3:4b"]').count(),1);
      assert.ok(await pick('#install-progress').isHidden());
      assert.equal(posts,2);
      assert.equal(writes,0);
      await shot('installed');
      await press('#install-use');
      await page.waitForFunction(()=>!state.switching);
      assert.equal(writes,1);
      assert.equal(await pick('#engine-model').inputValue(),model);
      await selector.selectOption('@add-ollama');
      await ready('#install-model');
      assert.equal(await selector.inputValue(),model);
      assert.equal(writes,1);
      await press('#install-close');
      console.log('PASS',width,'Ollama catalog, tag parsing, failed download, retry, progress, one explicit switch');
      let connected=true;
      await page.route('**/api/share',async route=>{
        await delay(160);
        return connected?route.fulfill({json:{ready:true,url:baseURL+'/join'}}):route.abort();
      });
      await page.route('**/api/share/qr.svg*',route=>route.fulfill({
        contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"/>'}));
      await press('[data-page-link=connect]');
      await pick('[data-connect-link]').waitFor();
      connected=false;
      await press('[data-connect-refresh]');
      await ready('[data-connect-refresh]');
      assert.ok(await pick('[data-connect-qr]').isHidden());
      assert.equal(await pick('[data-connect-link]').getAttribute('href'),null);
      connected=true;
      await press('[data-connect-refresh]');
      await pick('[data-connect-qr]').waitFor();
      let selected, selections=0;
      const source='fixture-second';
      await page.route('**/api/v1/cameras',async route=>{
        const data=await (await route.fetch()).json();
        data.sources.push({...data.sources[0],id:source,label:'測試相機',ready:true});
        if(selected)data.selected_source_id=selected;
        await route.fulfill({json:data});
      });
      await page.route('**/api/v1/sources/select',async route=>{
        selections++;
        await delay(360);
        selected=route.request().postDataJSON().source_id;
        await route.fulfill({json:{success:true}});
      });
      await page.route('**/api/v1/session',route=>route.fulfill({status:503,json:{}}),{times:1});
      await page.goto('/join?mode=watch');
      await press('.optional-ai summary');
      await page.waitForFunction(()=>!checkingSession && !refreshing);
      await page.evaluate(()=>refresh());
      await ready('#client-sources button:last-child');
      // Hold the next poll across a retry and a label change during a touch.
      assert.deepEqual(await page.evaluate(async()=>{
        while(refreshing)await new Promise(resolve=>setTimeout(resolve,20));
        const original=cameraService.cameras;
        const button=document.querySelector('#client-sources button:last-child');
        const retry=document.getElementById('check-connection');
        let release;
        cameraService.cameras=()=>new Promise(resolve=>{release=resolve;});
        const pending=refresh();
        cameraService.cameras=original;
        const enabled=!retry.disabled;
        retry.click();
        const busy=retry.getAttribute('aria-busy');
        const data=await original();
        data.sources[1].label+=' updated';
        release(data);
        await pending;
        return [enabled,busy,button.isConnected,button.textContent.includes('updated'),retry.disabled];
      }),[true,'true',true,true,false]);
      await press('#client-sources button:last-child');
      await ready('#select-ai');
      await press('#select-ai');
      assert.ok(await pick('#select-ai').isDisabled());
      await page.waitForFunction(()=>document.querySelector('#select-ai').getAttribute('aria-busy')==='false');
      assert.equal(selected,source);
      assert.equal(selections,1);
      assert.ok(await pick('#select-ai').isDisabled());
      await press('#client-sources button:first-child');
      await ready('#select-ai');
      console.log('PASS',width,'QR loss, recovery and camera selection');
      let exports=0;
      await page.route('**/api/archive/export',async route=>{
        exports++;
        await delay(360);
        return route.fulfill({status:500,json:{error:'Video export failed'}});
      });
      await page.goto('/archive');
      await press('.storage-settings summary');
      await ready('#export-button');
      await press('#export-button');
      assert.ok(await pick('#export-button').isDisabled());
      await pick('#export-form').evaluate(form=>form.requestSubmit());
      await press('dialog[open] .action-cancel');
      await ready('#export-button');
      assert.equal(exports,1);
      assert.equal(await pick('#export-status').textContent(),await page.evaluate(()=>i18n.t('Video export failed')));
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'export failure, unlock, no duplicate requests');
    }finally{await ctx.close();}
  }
};
