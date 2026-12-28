// Disposable host and video. No systemd, model downloads or user archive changes.
const assert=require('node:assert/strict');
module.exports=async({page,context,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    const id=value=>page.locator('#'+value);
    const shots=process.env.RULE_SHOTS;
    const snap=async(name,locator)=>{if(shots)await locator.screenshot({path:shots+'/'+name+'.png'});};
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const ready=()=>page.waitForFunction(()=>state.loaded && !document.querySelector('#profile-fields').disabled);
    assert.equal((await context.request.post('/seed-profiles',{headers})).status(),200);
    let job={state:'idle'},jobs=0, writes=[];
    await page.route('**/api/settings/decisions',async route=>{
        const response=await route.fetch();
        const data=await response.json();
        data.providers.smolvlm.ready=job.state==='ready';
        await route.fulfill({response,json:data});
    });
    await page.route('**/api/settings/decision-install',async route=>{
        const req=route.request();
        if(req.method()==='POST'){
            assert.equal(req.headers()['x-csrf-token'],headers['X-CSRF-Token']);
            assert.deepEqual(req.postDataJSON(),{model:'smolvlm'});
            jobs++;
            job={state:'running',model:'smolvlm',phase:'files',completed:3,total:8,bytes:10485760};
        }
        await route.fulfill({status:req.method()==='POST'?202:200,json:job});
    });
    page.on('request',req=>{
        if(req.method()==='POST' && req.url().endsWith('/api/settings/profile'))writes.push(req.postDataJSON().mode);
    });
    await page.goto('/#settings');
    await ready();
    await id('decision-mode').selectOption('smolvlm');
    assert.equal(await id('decision-install').innerText(),'安裝並啟動');
    await id('decision-install').click();
    await page.waitForFunction(()=>document.querySelector('#job-progress').value===3);
    assert.match(await id('job-detail').innerText(),/10.0 MB/);
    await snap('install',id('analysis-profile'));
    await id('category-cv').check();
    await id('scene-settings').waitFor();
    assert.ok(await id('decision-job').isVisible());
    assert.deepEqual(writes,[]);
    await page.setViewportSize({width:320,height:820});
    await fit();
    await snap('install-cv',id('analysis-profile'));
    await page.selectOption('.language-settings [data-language-select]','en');
    assert.match(await id('job-detail').innerText(),/3 of 8 files/);
    await id('category-vlm').check();
    await page.waitForFunction(()=>state.decisionMode==='direct' && !state.switching);
    await page.reload();
    await ready();
    await id('job-progress').waitFor();
    job={...job,state:'failed'};
    await id('job-action').waitFor();
    assert.equal(await id('job-action').innerText(),'Retry');
    await id('job-action').click();
    await id('job-progress').waitFor();
    job={model:'smolvlm',state:'ready'};
    await page.waitForFunction(()=>document.querySelector('#job-phase').textContent==='Model ready');
    assert.equal(jobs,2);
    assert.deepEqual(writes,['direct']);
    assert.ok(await id('category-vlm').isChecked());
    await id('job-action').click();
    await page.waitForFunction(()=>state.decisionMode==='smolvlm' && !state.switching);
    assert.deepEqual(writes,['direct','smolvlm']);
    console.log('PASS installer progress, mode switching, resume, failure, retry, explicit activation');

    const mb=1048576, now=Date.now()/1000;
    const limit={min_bytes:16*mb,max_bytes:512*mb,limit_bytes:64*mb,used_bytes:40*mb};
    const confirmation={count:3,bytes:18*mb,start:now-9900,end:now-8000,through:'clip',selection:'abc',limit_bytes:32*mb};
    let confirmations=0;
    await page.route('**/api/archive/capacity',async route=>{
        const req=route.request();
        if(req.method()==='POST'){
            const change=req.postDataJSON();
            assert.equal(change.limit_bytes,32*mb);
            if(!change.confirm)return route.fulfill({status:409,json:{...limit,confirmation,server_time:now}});
            assert.deepEqual(change.confirm,confirmation);
            confirmations++;
            limit.limit_bytes=32*mb;
            limit.used_bytes-=confirmation.bytes;
        }
        await route.fulfill({json:limit});
    });
    await page.evaluate(()=>refreshRecordingLimit());
    const amount=id('recording-limit');
    for(const accept of [false,true]){
        await amount.fill('32');
        await amount.press('Enter');
        const dialog=page.locator('.action-dialog[open]');
        const warning=await dialog.innerText();
        assert.match(warning,/3 clips/);
        assert.match(warning,/18 MB/);
        assert.match(warning,/2 hours ago/);
        await snap('quota',dialog);
        await dialog.locator(accept?'.action-confirm':'.action-cancel').click();
        await page.waitForFunction(()=>!document.querySelector('#recording-limit').disabled);
        assert.equal(await amount.inputValue(),accept?'32':'64');
        assert.equal(confirmations,Number(accept));
    }
    console.log('PASS capacity preview, age, cancel and exact confirmation');

    await page.setViewportSize({width:1440,height:980});
    await id('decision-mode').selectOption('siglip2');
    await page.waitForFunction(()=>state.decisionMode==='siglip2' && !state.switching);
    assert.equal((await context.request.post('/seed-timeline',{headers})).status(),200);
    await page.goto('/#monitor');
    const plot=id('timeline-plot');
    const person=page.locator('[data-category="person"] .interval-mark.recorded').first();
    await person.waitFor();
    assert.equal(await page.locator('[data-category="pet"] .interval-mark.recorded').count(),0);
    assert.match(await page.locator('[data-category="person"] .trigger-bar').first().getAttribute('aria-label'),/Video available/);
    await snap('timeline',id('event-timeline'));
    await plot.scrollIntoViewIfNeeded();
    const size=await plot.boundingBox();
    const fraction=.43;
    await page.mouse.move(size.x+size.width*fraction,size.y+size.height*.45);
    const request=()=>page.waitForRequest(r=>r.url().includes('/api/monitor/timeline?')).then(r=>{
        const q=new URL(r.url()).searchParams;
        const start=+q.get('start'),span=+q.get('end')-start;
        return {span,anchor:start+span*fraction};
    });
    const zoom=async delta=>{
        const next=request();
        await page.keyboard.down('Control');
        await page.mouse.wheel(0,delta);
        await page.keyboard.up('Control');
        return next;
    };
    const first=await zoom(-120),second=await zoom(120);
    assert.ok(first.span<3600 && Math.abs(second.span-3600)<.1);
    assert.ok(Math.abs(first.anchor-second.anchor)<5);
    const pressed=page.locator('#timeline-ranges [aria-pressed=true]');
    await id('timeline-zoom-in').click();
    assert.equal(await pressed.count(),0);
    await page.locator('[data-hours="3"]').click();
    assert.equal(await pressed.getAttribute('data-hours'),'3');
    await page.setViewportSize({width:320,height:840});
    await fit();
    await page.waitForFunction(()=>document.querySelectorAll('#timeline-ticks span').length<=4);
    await page.locator('#toast.show').waitFor({state:'hidden'});
    await snap('timeline-mobile',id('event-timeline'));
    console.log('PASS recorded rings, anchored Ctrl-wheel, presets, keyboard buttons and mobile timeline');
    await page.setViewportSize({width:1440,height:960});
    await page.locator('a.phone-camera-link').click();
    await page.waitForURL('**/join');
    await id('host-link').waitFor();
    assert.equal(await id('host-link').innerText(),'Back to monitor');
    assert.match(await page.locator('link[rel=icon]').getAttribute('href'),/ai-event-monitor.png/);
    await page.setViewportSize({width:320,height:800});
    await fit();
    await page.selectOption('[data-language-select]','zh-TW');
    assert.equal(await id('host-link').innerText(),'回到監控');
    if(shots)await page.screenshot({path:shots+'/return.png'});
    await id('host-link').click();
    await page.waitForURL('**/#monitor');
    await page.waitForFunction(()=>state.loaded && document.body.dataset.page==='monitor');
    assert.deepEqual(errors,[]);
    console.log('PASS admin client round trip before phone pairing, branding and language');
};
