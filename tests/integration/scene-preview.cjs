// Run via vision-browser.cjs --scene-only on the disposable host. Synthetic MediaStreams only.
const assert=require('node:assert/strict');
module.exports=async({page,context,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    assert.equal((await context.request.post('/seed-profiles',{headers})).status(),200);
    const idle=await (await context.request.get('/api/status')).json();
    delete idle.timestamp;
    assert.equal((await context.request.post('/seed-timeline?live=1',{headers})).status(),200);
    const source=idle.source_id;
    const config=await context.request.post('/api/archive/config',{headers,
        data:{source_id:source,enabled:true,mode:'loop'}});
    assert.equal(config.status(),200);
    const saved=[];
    page.on('request',r=>{if(r.url().endsWith('/api/archive/motion'))saved.push(r.postDataJSON());});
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
                ctx.fillStyle='#aaa';ctx.fillRect(0,0,640,360);
                if(window.newView && source.id!=='second'){
                    ctx.fillStyle='#455566';ctx.fillRect(0,0,640,360);
                    for(let x=18;x<640;x+=104){
                        ctx.fillStyle='#96bbcb';ctx.fillRect(x,20,85,219);
                        ctx.fillStyle='#688293';ctx.fillRect(x,129,85,8);
                        ctx.fillStyle='#263443';ctx.fillRect(x,265,85,64);
                    }
                    if(window.visitor){
                        ctx.save();ctx.translate(window.walking?Math.sin(performance.now()/600)*120:0,0);
                        ctx.fillStyle='#e99b57';ctx.beginPath();ctx.arc(338,97,24,0,2*Math.PI);ctx.fill();
                        ctx.fillRect(302,124,72,100);
                        ctx.fillRect(306,224,26,90);ctx.fillRect(344,224,26,90);ctx.restore();
                    }
                }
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
    const capture=async name=>{
        if(process.env.RULE_SHOTS)await page.screenshot({path:process.env.RULE_SHOTS+'/'+name+'.png'});
    };
    const levels=page.locator('#scene-levels button');
    assert.deepEqual(await levels.allTextContents(),Array(5).fill(''));
    assert.deepEqual(await levels.evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-label'))),['極低','低','中','高','極高']);
    assert.deepEqual(await page.locator('#scene-settings .sensitivity-scale span').allTextContents(),['低敏','敏感']);
    assert.match(await page.locator('#scene-levels').evaluate(group=>getComputedStyle(group).backgroundImage),/linear-gradient/);
    await levels.first().press('ArrowRight');
    assert.equal(await levels.nth(1).getAttribute('aria-pressed'),'true');
    assert.deepEqual(await levels.nth(1).evaluate(button=>{
        const dot=getComputedStyle(button,'::before');
        return [dot.content,dot.width===dot.height,dot.borderRadius,dot.transform,
                getComputedStyle(button).backgroundColor!==getComputedStyle(button.nextElementSibling).backgroundColor];
    }),['""',true,'50%','none',true]);
    for(const width of [1440,390,320]){
        await page.setViewportSize({width,height:844});
        await levels.nth(3).click();
        assert.ok(await levels.evaluateAll(items=>items.every(b=>b.offsetWidth>=44 && b.offsetHeight>=44)));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await capture('sensitivity-'+width);
    }
    await page.setViewportSize({width:1440,height:960});
    await levels.first().press('Space');
    assert.equal(await levels.first().getAttribute('aria-pressed'),'true');
    await levels.nth(3).press('Enter');
    await go('monitor');
    const wait=label=>page.waitForFunction(text=>document.querySelector('#scene-activity').textContent===text,label);
    await wait('平穩');
    assert.equal(await page.locator('#scene-sensitivity').innerText(),'高');
    assert.equal(await page.locator('#decision-panel:visible,.scenario-workspace:visible').count(),0);
    assert.equal(await page.locator('#scene-panel').innerText().then(t=>/[0-9%]/.test(t)),false);
    assert.equal(saved.length,0);
    const frame=page.locator('.source-tile-stream').first();
    await page.evaluate(()=>{window.newView=true;});
    await page.waitForFunction(()=>document.querySelector('[data-ai-light=alert]'));
    const checkMap=async()=>{
        assert.equal(await page.locator('.source-tile-stream canvas,.scene-contours').count(),0);
        const map=page.locator('#scene-map[data-ready]');
        await map.waitFor();
        const a=await frame.boundingBox(),b=await map.boundingBox();
        assert.ok(a.x+a.width<=b.x || b.x+b.width<=a.x || a.y+a.height<=b.y || b.y+b.height<=a.y);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    };
    await checkMap();
    assert.equal(await frame.evaluate(e=>getComputedStyle(e,'::after').animationName),'vision-pulse');
    await page.locator('[data-category="motion"] .trigger-bar').waitFor();
    assert.equal(await page.locator('.timeline-lane').count(),1);
    assert.equal(await page.locator('#embedding-panel').isHidden(),true);
    await capture('camera-move');
    await wait('平穩');
    assert.equal(await frame.getAttribute('data-ai-light'),'detecting');
    assert.ok(saved.length>=2);
    assert.equal(new Set(saved.map(r=>r.id)).size,1);
    assert.ok(saved.at(-1).end-saved[0].start>1);
    assert.ok(saved.every(r=>r.level===3 && r.source_id===source && !('pixels' in r)));
    // A real, finalized test clip is initially hidden to model the muxer closing it.
    const bar=page.locator('[data-category="motion"] .trigger-bar').first();
    const saving=page.locator('.event-review[data-media-state=buffering]');
    let waiting=true, reads=0;
    const route='**/api/archive/playback?*';
    await page.route(route,async r=>{
        reads++;
        if(!waiting)return r.continue();
        return r.fulfill({json:{clips:[],frames:[],server_time:Date.now()/1000,loop_recording:true}});
    });
    await bar.click();
    await saving.waitFor();
    assert.match(await saving.innerText(),/儲存/);
    await capture('saving-event');
    await page.evaluate(()=>i18n.setLanguage('en'));
    assert.match(await saving.innerText(),/Saving event video/);
    assert.match(await saving.innerText(),/Detection sensitivity/);
    await page.evaluate(()=>i18n.setLanguage('zh-TW'));
    assert.match(await saving.innerText(),/存好後自動播放/);
    await page.keyboard.press('Escape');
    const count=reads;
    await page.waitForTimeout(1150);
    assert.equal(reads,count);
    await bar.click();
    await saving.locator('.action-confirm').click();
    waiting=false;
    await page.waitForFunction(()=>document.querySelector('.event-review[data-media-state=playing] video')?.currentTime>0);
    await page.keyboard.press('Escape');
    waiting=true;
    await bar.click();
    await saving.waitFor();
    waiting=false;
    await page.locator('.event-review[data-media-state=ready] .event-thumb video').first().waitFor();
    await page.unroute(route);
    assert.ok(!(await page.locator('#timeline-detail').innerText()).includes('%'));
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{window.visitor=true;window.walking=true;});
    await page.waitForFunction(()=>document.querySelector('[data-ai-light=alert]'));
    await checkMap();
    await page.waitForFunction(()=>document.querySelector('#scene-map').frame?.some(Boolean));
    await capture('visitor-mobile');
    await page.setViewportSize({width:1440,height:960});
    await capture('visitor-desktop');
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{window.walking=false;});
    await wait('平穩');
    assert.equal(new Set(saved.map(r=>r.id)).size,2);
    await page.evaluate(()=>{window.visitor=false;});
    await page.waitForFunction(()=>document.querySelector('[data-ai-light=alert]'));
    await wait('平穩');
    assert.equal(new Set(saved.map(r=>r.id)).size,3);
    await capture('clear-mobile');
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
    active=false;
    await page.goto('/#settings');
    await page.reload();
    await page.waitForFunction(()=>state.connected && state.loaded && !document.querySelector('#profile-fields').disabled);
    await page.evaluate(()=>{socket.off('status_update');return loadStatus();});
    await choose();
    await go('monitor');
    await page.waitForFunction(()=>document.querySelectorAll('[data-category=motion] .interval-mark').length===3);
    assert.equal(await page.locator('#scene-sensitivity').innerText(),'中');
    await page.goto('/archive');
    await page.locator('.timeline-event').first().waitFor();
    assert.equal(await page.locator('.timeline-event').count(),3);
    assert.equal(await page.locator('.motion-band').count(),3);
    assert.ok((await page.locator('.timeline-event').first().innerText()).includes('異動'));
    await page.locator('.timeline-event').first().click();
    await page.locator('.event-review[open] .action-confirm').click();
    await page.waitForFunction(()=>document.querySelector('.event-review[open] video')?.currentTime>0);
    await page.keyboard.press('Escape');
    await capture('replay-cv');
    assert.deepEqual(errors,[]);
    console.log('PASS five sensitivity levels, camera move, entry, settling, exit, persisted playback, host takeover');
};
