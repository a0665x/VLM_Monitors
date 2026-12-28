// Exercise the real worker, authenticated settings API and socket on disposable camera feeds.
const assert=require('node:assert/strict');
module.exports=async({page,context,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    assert.equal((await context.request.post('/seed-cameras',{headers})).status(),200);
    const shots=process.env.RULE_SHOTS;
    const range=async(id,value)=>page.locator('#'+id).evaluate((slider,v)=>{
        slider.value=String(v);
        for(const type of ['input','change'])slider.dispatchEvent(new Event(type,{bubbles:true}));
    },value);
    await page.goto('/');
    await page.waitForFunction(()=>state.hostStatus?.camera_modes?.phone==='cv' && tiles.size===2);
    await page.selectOption('#ui-language','en');
    await page.click('#monitor-toggle');
    await page.selectOption('[data-source-id="phone"] .source-mode','jev');
    await page.waitForFunction(()=>state.results.phone?.decision?.sequence>=4);
    await page.click('[data-source-id="phone"] .source-tile-stream');
    await page.waitForFunction(()=>document.querySelector('.score-timing').textContent.includes('Same scores ×'));
    assert.match(await page.textContent('#score-guide'),/Score threshold 50%.*3\/5/);
    assert.match(await page.textContent('.score-meta'),/#\d+ .*\d\d:\d\d:\d\d\.\d{3}/);
    await page.click('#profile-open');
    await page.waitForFunction(()=>!document.getElementById('profile-fields').disabled);
    assert.equal(await page.locator('[data-target=analysis-settings]').count(),0);
    for(const id of ['continuous-analysis-toggle','interval-slider','score-threshold','window-select']){
        assert.ok(await page.locator('#analysis-profile #'+id).isVisible());
    }
    await range('interval-slider',10);
    await page.waitForFunction(()=>state.hostStatus.analysis_interval===10);
    assert.match(await page.textContent('.score-timing'),/10s/);
    await page.locator('#continuous-analysis-toggle').check();
    await page.waitForFunction(()=>state.hostStatus.continuous_analysis);
    assert.ok(await page.isDisabled('#interval-slider'));
    await range('score-threshold',87);
    const threshold=async value=>page.waitForFunction(v=>
        state.hostStatus.decision_settings.score_threshold===v && state.results.phone?.decision?.sequence>=3,value);
    await threshold(87);
    const phone=()=>page.evaluate(()=>state.results.phone.decision);
    let sample=await phone();
    assert.equal(sample.results.person.state,'present');
    assert.equal(sample.triggers.person.hits,0);
    assert.match(await page.getAttribute('.decision-distribution','aria-label'),/86.00%/);
    await page.locator('#score-threshold').press('ArrowLeft');
    await threshold(86);
    sample=await phone();
    assert.equal(sample.triggers.person.active,true);
    assert.equal(await page.textContent('#score-threshold-value'),'86%');
    // Sample the actual guide across bars. A text legend alone is insufficient.
    const painted=await page.locator('.decision-distribution').evaluate(canvas=>{
        const ctx=canvas.getContext('2d'),y=Math.floor(2*(154-.86*126));
        const pixels=ctx.getImageData(0,y,canvas.width,1).data;
        let count=0, gaps=0, prior=false;
        for(let i=0;i<pixels.length;i+=4){
            const on=pixels[i]>230 && pixels[i+1]>180 && pixels[i+2]<170;
            if(on)count++;
            if(prior && !on)gaps++;
            prior=on;
        }
        return count>80 && gaps>10;
    });
    assert.ok(painted);
    for(const [lang,label,width] of [['en','Score threshold',1440],['zh-TW','分數門檻',390],['ja','スコア',320],['ko','점수',320]]){
        await page.setViewportSize({width,height:960});
        await page.selectOption('#settings-dialog [data-language-select]',lang);
        await page.waitForFunction(label=>document.querySelector('#score-guide').textContent.includes(label),label);
        assert.ok((await page.textContent('label[for=score-threshold]')).includes(label));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        if(shots){
            await page.locator('#analysis-profile').screenshot({path:shots+'/mode-'+lang+'.png'});
            await page.locator('#decision-panel').screenshot({path:shots+'/score-'+lang+'.png'});
        }
    }
    await page.selectOption('#settings-dialog [data-language-select]','en');
    await page.click('[data-page-link=monitor]');
    await page.locator('.scenario-card[data-scenario=pet]').click();
    await page.waitForFunction(()=>state.hostStatus.decision_settings.scenarios.includes('pet'));
    await page.reload();
    await page.waitForFunction(()=>state.hostStatus?.continuous_analysis && state.hostStatus?.decision_settings.score_threshold===86);
    await page.goto('/join');
    await page.locator('.optional-ai > summary').click();
    await page.waitForFunction(()=>scoreSocket?.connected && liveScores?.decision_result?.sequence);
    const start=await page.evaluate(()=>liveScores.decision_result.sequence);
    await page.waitForFunction(start=>{
        const n=Number(document.querySelector('.score-meta')?.textContent.match(/#(\d+)/)?.[1]);
        return n>=start+3;
    },start,{timeout:3000});
    assert.match(await page.textContent('#score-guide'),/86%/);
    await page.locator('.optional-ai > summary').click();
    await page.waitForFunction(()=>!scoreSocket.connected);
    assert.deepEqual(errors,[]);
    console.log('PASS merged cadence, threshold, exact boundary, five-result alarm, dashed guide, four locales, persistence and live viewer scores');
};
