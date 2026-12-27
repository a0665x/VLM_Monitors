// Disposable fixture only. Set SIGLIP_CHART_MODEL for a real browser-side ViT run.
const assert=require('node:assert/strict');
const path=require('node:path');
module.exports=async({page,context,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    await context.request.post('/seed-profiles',{headers});
    const {stamp}=await (await context.request.post('/seed-timeline',{headers})).json();
    const data=await (await context.request.get('/api/status')).json();
    delete data.timestamp;
    const seen=[];
    page.on('request',r=>{if(r.url().includes('/api/archive/playback?'))seen.push(r.url());});
    await page.route('**/static/js/media-player.js*',r=>r.fulfill({contentType:'application/javascript',body:`
        window.livePlayer={mount(video){
            const c=document.createElement('canvas'),ctx=c.getContext('2d');
            c.width=640;c.height=360;
            video.muted=true;video.playsInline=true;
            const timer=setInterval(()=>{
                const i=window.slide||0;
                ctx.fillStyle=['#8db7d0','#815fa4','#65b7af','#986245'][i%4];
                ctx.fillRect(0,0,640,360);
                ctx.fillStyle='#113244';ctx.fillRect(0,258,640,102);
                ctx.fillStyle='#f8dfaa';ctx.beginPath();ctx.arc(83+(i*37)%460,86,61,0,2*Math.PI);ctx.fill();
                ctx.fillStyle='#3a5465';
                for(let j=0;j<5;j++)ctx.fillRect(j*126,222-((i*j*11)%122),96,177);
                ctx.fillStyle='#fff';ctx.font='54px sans-serif';ctx.fillText(String(i),270,268);
            },75);
            video.srcObject=c.captureStream(12);video.play();
            return ()=>{clearInterval(timer);video.srcObject.getTracks().forEach(t=>t.stop());};
        }};
    `}));
    await page.goto('/#monitor');
    const pick=q=>page.locator(q).first();
    const snap=async name=>{
        if(!process.env.RULE_SHOTS)return;
        const view=page.viewportSize(),panel=pick('#event-timeline');
        const height=Math.ceil((await panel.boundingBox()).height)+180;
        // Capture the complete section without stitching the fixed tab bar into it.
        if(height>view.height)await page.setViewportSize({...view,height});
        await panel.screenshot({path:path.join(process.env.RULE_SHOTS,name+'.png'),animations:'disabled'});
        if(height>view.height)await page.setViewportSize(view);
    };
    await page.waitForFunction(()=>state.loaded && document.querySelector('.trigger-bar'));
    await page.evaluate(({data,stamp})=>{
        socket.off('status_update');
        window.testStatus=data;
        data.auto_analyze=true; data.analysis_interval=5;
        data.continuous_analysis=false;data.decision_settings.mode='direct';
        for(const [offset,count,verdict] of [[-1180,66,'no'],[-730,53,'yes'],[-350,47,'no'],[0,2,'yes'],[85,35,'no'],[320,66,'yes'],[780,36,'no']]){
            for(let i=0;i<count;i++){
                const time=new Date((stamp+offset+i*6)*1000).toISOString();
                data.source_results={[data.source_id]:{mode:'direct',verdict,timestamp:time,latency_ms:500}};
                updateRiskStatus(data);
            }
        }
    },{data,stamp});
    await page.waitForFunction(()=>document.querySelectorAll('[data-category=yes] .trigger-bar').length===3);
    assert.equal(await page.locator('.timeline-lane').count(),2);
    assert.equal(await page.locator('[data-category=person]').count(),0);
    assert.ok(await page.locator('[data-category=no] .trigger-bar').count()>=3);
    assert.equal(seen.length,0);
    await snap('vlm-1440');
    await page.locator('[data-category=yes] .trigger-bar').nth(1).click();
    await pick('.event-review .event-thumb video').waitFor();
    assert.equal(seen.length,1);
    assert.equal(+new URL(seen[0]).searchParams.get('start'),stamp-10);
    await pick('.event-review .event-thumb').click();
    await pick('.event-review .review-controls').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.event-review[open]').waitFor({state:'hidden'});
    // A long run previews the tapped time, not its first second.
    await Promise.all([page.waitForResponse(r=>r.url().includes('/api/archive/playback?')),
        page.locator('[data-category=no] .trigger-bar').first().click()]);
    assert.ok(Math.abs(+new URL(seen.at(-1)).searchParams.get('start')+10-(stamp-1180+195))<8);
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:390,height:844});
    await snap('vlm-390');
    await page.evaluate(({stamp})=>{
        const d=window.testStatus;
        d.auto_analyze=false;d.decision_settings.mode='siglip2';updateRiskStatus(d);
        scenePreview.select(true);
        for(const [offset,count] of [[-1090,40],[-800,84],[0,7],[429,46],[682,122]]){
            for(let i=0;i<count;i++)document.dispatchEvent(new CustomEvent('cv-interval',{detail:{
                source:d.source_id,alert:true,area:5,limit:.5,stamp:stamp+offset+i
            }}));
        }
    },{stamp});
    await pick('[data-category=motion] .trigger-bar').waitFor();
    assert.equal(await page.locator('.timeline-lane').count(),1);
    await snap('motion-390');
    await page.setViewportSize({width:1440,height:960});
    await snap('motion-1440');
    await page.waitForFunction(()=>document.querySelectorAll('[data-category=motion] .trigger-bar').length===5);
    await page.locator('[data-category=motion] .trigger-bar').nth(2).click();
    await pick('.event-review .event-thumb video').waitFor();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
        scenePreview.select(false);
        const d=window.testStatus;
        d.decision_settings.mode='describe';updateRiskStatus(d);
    });
    assert.equal(await pick('#timeline-plot').isHidden(),true);
    assert.equal(await pick('#embedding-panel').isHidden(),true);
    await page.evaluate(()=>{
        const d=window.testStatus;
        d.decision_settings.mode='siglip2';d.auto_analyze=true;updateRiskStatus(d);
    });
    await pick('[data-category=person] .trigger-bar').waitFor();
    assert.equal(await page.locator('.timeline-lane').count(),5);
    const input=pick('#embedding-file');
    await input.setInputFiles({name:'bad.onnx',mimeType:'application/octet-stream',buffer:Buffer.from([0])});
    assert.match(await pick('#embedding-status').innerText(),/SigLIP 2/);
    console.log('PASS CV and VLM intervals, scoped labels, playback, description, JEV, bad file');
    if(process.env.SIGLIP_CHART_MODEL){
        await input.setInputFiles(process.env.SIGLIP_CHART_MODEL);
        const count=Number(process.env.EMBEDDING_COUNT||2);
        for(let i=0;i<count;i++){
            await page.waitForFunction(i=>document.querySelector('#embedding-body').hidden===false &&
                +document.querySelector('#embedding-slider').max>=i,i,{timeout:48000});
            console.log('sample',i,await pick('#embedding-clock').innerText(),await pick('#embedding-step').innerText());
            await page.evaluate(n=>{window.slide=n;},i+1);
        }
        assert.ok(+await pick('#embedding-step').innerText()>0);
        await pick('#embedding-prev').click();
        await pick('#embedding-marker').waitFor();
        for(const width of [1440,1024,768,430,390,375,320]){
            await page.setViewportSize({width,height:width>1000?960:844});
            await page.waitForFunction(()=>document.querySelector('#embedding-chart').width===document.querySelector('#embedding-chart').clientWidth);
            const fit=await page.evaluate(()=>{
                const c=document.querySelector('#embedding-chart'), panel=document.querySelector('#event-timeline');
                const targets=[...panel.querySelectorAll('#embedding-panel button, #embedding-slider, summary')]
                    .filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());
                return {fits:document.documentElement.scrollWidth<=innerWidth+1 && panel.scrollWidth<=panel.clientWidth+1 &&
                    targets.length>=6 && targets.every(r=>r.width>=44 && r.height>=44),width:c.width,
                    sizes:targets.map(r=>[r.width,r.height])};
            });
            assert.ok(fit.fits,JSON.stringify({width,fit}));
            if([1440,390,320].includes(width))await snap('embedding-'+width);
        }
        await pick('#embedding-slider').focus();await page.keyboard.press('End');
        assert.ok(await pick('#embedding-next').isDisabled());
        await pick('#embedding-review').click();await pick('.event-review[open]').waitFor();
        assert.ok(seen.length>=3);await page.keyboard.press('Escape');
        await page.evaluate(()=>{
            window.testStatus.auto_analyze=false;
            updateRiskStatus(window.testStatus);
        });
        assert.match(await pick('#embedding-status').innerText(),/停止/);
        assert.equal(await pick('#embedding-body').isVisible(),true);
        console.log('PASS real SigLIP vectors, time selection, replay and responsive geometry');
    }
    assert.deepEqual(errors,[]);
};
