// Run via vision-browser.cjs --scene-only on the disposable host. Synthetic MediaStreams only.
const assert=require('node:assert/strict');
module.exports=async({page,context,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    assert.equal((await context.request.post('/seed-profiles',{headers})).status(),200);
    const idle=await (await context.request.get('/api/status')).json();
    delete idle.timestamp;
    let active=true;
    const writes=[];
    await page.route('**/api/status',r=>r.fulfill({json:{...idle,auto_analyze:active}}));
    await page.route('**/api/analysis/auto',r=>{
        active=r.request().postDataJSON().enabled;
        writes.push(active);
        return r.fulfill({json:{success:true,enabled:active}});
    });
    await page.route('**/api/settings/profile',r=>{writes.push('profile');return r.abort();});
    await page.route('**/static/js/media-player.js*',r=>r.fulfill({contentType:'application/javascript',body:`
        window.livePlayer={mount(video,source){
            const c=document.createElement('canvas'), ctx=c.getContext('2d');
            c.width=640;c.height=360;
            video.muted=true;video.playsInline=true;
            const timer=setInterval(()=>{
                ctx.fillStyle=window.dim?'#555':'#aaa';ctx.fillRect(0,0,640,360);
                if(window.box && source.id!=='second'){
                    ctx.fillStyle='#e73517';ctx.fillRect(236,94,110,110);
                }
            },65);
            video.srcObject=c.captureStream(12);video.play();
            return ()=>{clearInterval(timer);video.srcObject.getTracks().forEach(t=>t.stop());};
        }};
    `}));
    await page.goto('/#settings');
    await page.waitForFunction(()=>state.connected && state.loaded && !document.querySelector('#profile-fields').disabled);
    await page.evaluate(()=>{socket.off('status_update');return loadStatus();});
    await page.waitForFunction(()=>state.autoAnalysis);
    const choose=()=>page.locator('label:has(#category-cv)').click();
    await choose();await page.locator('dialog .action-cancel').click();
    assert.deepEqual(writes,[]);
    await choose();await page.locator('dialog .action-confirm').click();
    await page.waitForFunction(()=>scenePreview.running);
    assert.deepEqual(writes,[false]);
    const go=async link=>page.locator('[data-page-link='+link+']').click();
    await go('monitor');
    await page.waitForFunction(()=>document.querySelector('#scene-area').textContent==='0.00%');
    assert.equal(await page.locator('#decision-panel:visible,.scenario-workspace:visible').count(),0);
    await page.evaluate(()=>{window.dim=true;});
    await page.waitForTimeout(1200);
    assert.equal(await page.locator('#scene-area').innerText(),'0.00%');
    await page.evaluate(()=>{window.dim=false;window.box=true;});
    const frame=page.locator('.source-tile-stream').first();
    await page.waitForFunction(()=>document.querySelector('[data-ai-light=alert]'));
    assert.equal(await frame.locator('.scene-contours').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
    assert.equal(await frame.evaluate(e=>getComputedStyle(e,'::after').animationName),'vision-pulse');
    await page.locator('#scene-reset').click();
    await page.waitForFunction(()=>document.querySelector('#scene-area').textContent==='0.00%');
    assert.equal(await frame.getAttribute('data-ai-light'),'detecting');
    assert.equal(await frame.locator('.vision-trace').evaluate(e=>getComputedStyle(e,'::before').animationName),'vision-chase');
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await frame.locator('.vision-trace').evaluate(e=>getComputedStyle(e,'::before').animationName),'none');
    await page.locator('#monitor-toggle').click();
    assert.equal(await page.locator('.scene-contours,[data-ai-light=detecting],[data-ai-light=alert]').count(),0);
    assert.deepEqual(writes,[false]);
    await page.locator('#monitor-toggle').click();
    active=true;
    await page.evaluate(()=>loadStatus());
    await page.waitForFunction(()=>!scenePreview.selected && state.autoAnalysis);
    assert.equal(await page.locator('.scene-contours').count(),0);
    assert.deepEqual(writes,[false]);
    assert.deepEqual(errors,[]);
    console.log('PASS fixed-camera preview, consent, light, reference, real canvas stream, motion and host takeover');
};
