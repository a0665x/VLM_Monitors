// All images, models, accounts and archive data are local disposable fixtures.
const assert=require('node:assert/strict');
module.exports=async({page,context,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    assert.equal((await context.request.post('/seed-cameras',{headers})).status(),200);
    let selects=0;
    page.on('request',r=>{if(r.url().includes('/sources/select'))selects++;});
    await page.route('**/static/js/media-player.js*',r=>r.fulfill({contentType:'application/javascript',body:`
        window.livePlayer={mount(video,source){
            const c=document.createElement('canvas'), ctx=c.getContext('2d');
            c.width=480;c.height=270;
            video.muted=true;video.playsInline=true;
            const timer=setInterval(()=>{
                ctx.fillStyle=source.is_local?'#303c53':window.move?'#c87561':'#395253';
                ctx.fillRect(0,0,480,270);
            },60);
            video.srcObject=c.captureStream(15);video.play();
            return ()=>clearInterval(timer);
        }};`}));
    await page.goto('/');
    const phone='[data-source-id="phone"]', local='[data-source-id="agx-local"]';
    const choose=async (value,expected)=>{
        await page.locator(phone+' .source-mode:enabled').selectOption(value);
        await page.waitForFunction(m=>state.hostStatus.camera_modes.phone===m,expected);
    };
    const click=selector=>page.locator(selector+' .source-tile-stream').click();
    await page.waitForFunction(()=>state.hostStatus?.camera_modes?.phone==='cv' && tiles.size===2);
    await page.selectOption('#ui-language','en');
    await page.click('#monitor-toggle');
    await page.waitForFunction(()=>scenePreview.running && state.results['agx-local']?.fps>0);
    await page.waitForFunction(()=>document.querySelector('[data-source-id="phone"]').dataset.detection==='detecting');
    await click(phone);
    await page.waitForFunction(()=>scenePreview.selected && document.querySelector('#timeline-camera').value==='phone');
    await click(local);
    await page.waitForFunction(()=>!scenePreview.selected && scenePreview.running);
    await page.evaluate(()=>{window.move=true;});
    await page.waitForFunction(()=>document.querySelector('[data-source-id="phone"]').dataset.detection==='alert');
    await choose('jev','smolvlm');
    const score=async (id,value)=>page.waitForFunction(([id,value])=>
        state.selectedSourceId===id && document.querySelector('.decision-distribution')?.getAttribute('aria-label')?.includes(value),[id,value]);
    await score('phone','86.0');
    await page.waitForFunction(()=>state.results.phone?.fps>0);
    const epoch=await page.evaluate(()=>state.analysisEpoch);
    await click(local);
    await score('agx-local','12.0');
    await page.locator(phone+' .source-monitor-button').press('Enter');
    await score('phone','86.0');
    await page.evaluate(async()=>{await loadSources();await loadStatus();});
    assert.equal(await page.evaluate(()=>state.selectedSourceId),'phone');
    assert.equal(await page.evaluate(()=>state.analysisEpoch),epoch);
    assert.match(await page.textContent('#monitor-performance'),/\d\.\d+ FPS · Inference 25 ms/);
    await page.click('#profile-open');
    await page.waitForFunction(()=>!document.getElementById('profile-fields').disabled);
    assert.match(await page.textContent('#profile-performance'),/25 ms/);
    if(process.env.RULE_SHOTS)await page.screenshot({path:process.env.RULE_SHOTS+'/settings.png'});
    await page.click('#back-monitor');
    for(const width of [1440,390,320]){
        await page.setViewportSize({width,height:920});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        if(process.env.RULE_SHOTS)await page.screenshot({path:process.env.RULE_SHOTS+'/cameras-'+width+'.png'});
    }
    await choose('vlm','direct');
    await page.waitForFunction(()=>state.results.phone?.verdict==='no' && state.results['agx-local'].mode==='smolvlm');
    await click(local);
    await score('agx-local','12.0');
    await choose('off','off');
    assert.equal(await page.evaluate(()=>!!state.results.phone),false);
    await choose('cv','cv');
    await page.waitForFunction(()=>scenePreview.running && scenePreview.selected);
    await page.click('#profile-open');
    await page.waitForFunction(()=>!document.querySelector('#profile-fields').disabled);
    await page.locator('label[for=category-jev],label:has(#category-jev)').first().click();
    await page.waitForFunction(()=>state.hostStatus.camera_modes.phone==='smolvlm' && !scenePreview.selected);
    await page.locator('label[for=category-cv],label:has(#category-cv)').first().click();
    await page.waitForFunction(()=>state.hostStatus.camera_modes.phone==='cv' && scenePreview.selected);
    await page.click('[data-page-link=monitor]');
    assert.equal(await page.evaluate(()=>state.autoAnalysis),true);
    await page.selectOption('#timeline-camera','@all');
    await page.waitForFunction(()=>document.querySelectorAll('#timeline-lanes .timeline-lane').length===2);
    assert.ok(await page.locator('#timeline-record').isHidden());
    await click(local);
    assert.equal(await page.inputValue('#timeline-camera'),'@all');
    await page.selectOption('#timeline-camera','phone');
    for(const id of ['agx-local','phone']){
        await page.selectOption('#timeline-camera',id);
        await page.click('#timeline-record');
        await page.click('.action-dialog[open] .action-confirm');
        await page.waitForFunction(id=>document.querySelector('[data-source-id="'+id+'"]').dataset.recording==='waiting',id);
    }
    const status=async()=> (await context.request.get('/api/archive/recording')).json();
    const dual=await status();
    assert.equal(dual.recordings.phone.config.enabled,1);
    assert.equal(dual.recordings['agx-local'].config.enabled,1);
    await page.click('#timeline-record');
    await page.click('.action-dialog[open] .action-confirm');
    await page.waitForFunction(()=>document.querySelector('[data-source-id=phone]').dataset.recording==='off');
    assert.equal((await status()).recordings['agx-local'].motion_session,dual.recordings['agx-local'].motion_session);
    await page.click('#monitor-toggle');
    await page.waitForFunction(()=>!state.autoAnalysis && !scenePreview.running);
    assert.equal(selects,0);
    assert.deepEqual(errors,[]);
    console.log('PASS independent camera modes, background CV, pointer and keyboard scores, FPS, host unchanged');
};
