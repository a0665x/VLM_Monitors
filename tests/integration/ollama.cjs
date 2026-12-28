// Real Monitor API, subprocess worker and browser. Only the upstream Ollama is a fixture.
const assert=require('node:assert/strict');
module.exports=async({page,context,ready,settled,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    const url='/api/settings/ollama/install';
    const post=model=>context.request.post(url,{headers,data:{model}});
    assert.equal((await post('https://example.org/repo')).status(),400);
    assert.equal((await post('abc:cloud')).status(),400);
    const picker=page.locator('#engine-model');
    const choices=()=>picker.locator('option').evaluateAll(options=>options.map(o=>o.value));
    const available=()=>page.waitForFunction(()=>document.querySelector('#engine-model option[value="@add-ollama"]'));
    await page.goto('/#settings');
    await ready();
    await available();
    await page.selectOption('#settings-dialog [data-language-select]','en');
    assert.deepEqual(await choices(),['qwen3.5:latest','@add-ollama']);
    assert.ok(await page.isChecked('#show-inference-overlay-toggle'));
    await page.click('label[for=show-inference-overlay-toggle]');
    await page.waitForFunction(()=>!state.inferenceOverlayEnabled);
    assert.equal(await page.locator('#notification-settings #threshold-slider').count(),1);
    assert.ok(await page.isHidden('#direct-threshold'));
    // Drive only the view, never turn on real notifications.
    assert.deepEqual(await page.evaluate(()=>{
        const flags=[];
        for(const mode of ['direct','smolvlm','describe']){
            syncAnalysisControls({...state.hostStatus,decision_settings:{mode},auto_analyze:true,enable_webhook:true});
            flags.push(document.querySelector('#direct-threshold').hidden);
        }
        syncAnalysisControls(state.hostStatus);
        return flags;
    }),[false,true,true]);
    await picker.selectOption('@add-ollama');
    await page.fill('#install-model','molmo3:4b');
    await page.click('#install-start');
    await page.waitForFunction(()=>document.querySelector('#install-progress').value===42);
    assert.equal((await post('llava:7b')).status(),409);
    if(process.env.RULE_SHOTS)await page.locator('#profile-engine').screenshot({path:process.env.RULE_SHOTS+'/ollama-progress.png'});
    await page.reload();
    await ready();
    await available();
    assert.ok(!await page.isChecked('#show-inference-overlay-toggle'));
    await page.waitForFunction(()=>document.querySelector('#engine-model option[value="molmo3:4b"]'));
    assert.deepEqual(await choices(),['qwen3.5:latest','molmo3:4b','@add-ollama']);
    assert.equal(await picker.inputValue(),'qwen3.5:latest');
    assert.equal((await (await context.request.get(url)).json()).state,'installed');
    await picker.selectOption('molmo3:4b');
    await settled();
    await page.reload();
    await ready();
    await available();
    assert.equal(await picker.inputValue(),'molmo3:4b');
    assert.deepEqual(errors,[]);
    console.log('PASS loopback Ollama stream, local vision filter, reload, explicit activation and captions');
};
