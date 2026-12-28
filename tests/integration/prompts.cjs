// Fixture accounts and synthetic speech events only. Never acquire a live microphone here.
const assert=require('node:assert/strict');
module.exports=async({page,context,errors,ready,settled,onMonitor,pickEngine})=>{
    const {csrf}=await (await context.request.get('/auth/status')).json();
    const headers={'X-CSRF-Token':csrf};
    assert.equal((await context.request.post('/seed-profiles',{headers})).status(),200);
    await page.addInitScript(()=>{
        window.asr={status:'available',started:0,installs:0,abort:0};
        window.SpeechRecognition=class {
            static async available(options){
                if(!options.processLocally)throw Error('No cloud recognition');
                asr.locale=options.langs[0];
                return asr.status;
            }
            static async install(options){
                if(!options.processLocally)throw Error('No cloud install');
                asr.installs++;
                asr.status='available';
                return true;
            }
            set processLocally(flag){this.local=flag;}
            start(){
                if(!this.local || this.lang!==asr.locale)throw Error('Local recognition required');
                asr.started++;asr.session=this;this.onstart();
            }
            abort(){asr.abort++;this.onend();}
        };
    });
    const input=page.locator('#prompt-textarea'), profile=page.locator('#profile-prompt');
    const mic=page.locator('#prompt-workspace .prompt-mic');
    const history=async()=> (await context.request.get('/api/prompt/history')).json();
    const current=async()=> (await context.request.get('/api/prompt/current')).json();
    const result=words=>page.evaluate(words=>asr.session.onresult({results:[[{transcript:words}]]}),words);
    const saved=()=>page.waitForResponse(r=>r.url().endsWith('/api/prompt/update')&&r.request().method()==='POST');
    const card=key=>page.locator('#prompt-library [data-prompt-key="'+key+'"]');
    await page.goto('/#settings');
    await ready();
    await page.locator('#category-vlm').check();
    await pickEngine();
    await settled();
    await page.selectOption('#settings-dialog [data-language-select]','en');
    await page.locator('#profile-library [data-prompt-key=person]').click();
    assert.match(await profile.inputValue(),/person visible/);
    await onMonitor();
    await input.waitFor();
    assert.equal(await input.inputValue(),(await current()).text);
    assert.equal(await page.locator('#prompt-history,#save-prompt-scenario,#describe-add').count(),0);
    assert.equal(await page.locator('#prompt-library [data-prompt-key]').count(),5);
    for(const key of ['baby','fire','pet','smoke','person']){
        const expected=await card(key).getAttribute('title');
        const save=saved();
        await card(key).click();
        assert.equal(await input.inputValue(),expected);
        assert.ok((await save).ok());
        assert.equal((await current()).text,expected);
        assert.equal(await card(key).getAttribute('aria-pressed'),'true');
    }
    await mic.click();
    await page.waitForFunction(()=>asr.started===1);
    assert.equal(await page.evaluate(()=>asr.locale),'en-US');
    await result('Look for a red bag');
    await input.evaluate(el=>el.setSelectionRange(11,14));
    await mic.click();
    await page.waitForFunction(()=>asr.started===2);
    await result('green');
    assert.equal(await input.inputValue(),'Look for a green bag');
    await page.click('#profile-open');
    await ready();
    assert.equal(await profile.inputValue(),'Look for a green bag');
    assert.equal((await current()).text,'Look for a green bag');
    await page.selectOption('#decision-mode','describe');
    assert.ok(await page.locator('#profile-library').isHidden());
    await profile.fill('Describe this place');
    await onMonitor();
    await page.locator('#describe-settings .prompt-mic').click();
    await page.waitForFunction(()=>asr.started===3);
    await result('Describe the desk');
    await page.click('#profile-open');
    await ready();
    assert.equal(await profile.inputValue(),'Describe the desk');
    await page.selectOption('#decision-mode','direct');
    assert.equal(await profile.inputValue(),'Look for a green bag');
    await onMonitor();
    await page.locator('#prompt-library .prompt-add').click();
    assert.equal(await page.inputValue('#prompt-content'),'Look for a green bag');
    await page.fill('#prompt-name','Desk');
    await page.fill('#prompt-content','Watch <b>this</b> desk');
    await page.locator('.prompt-card-form .action-confirm').click();
    await page.waitForFunction(()=>appliedPrompt==='Watch <b>this</b> desk');
    assert.equal(await page.evaluate(()=>state.decisionMode),'direct');
    assert.equal((await history()).cards.length,1);
    await page.reload();
    const desk=page.locator('#prompt-library .prompt-use');
    await desk.waitFor();
    assert.equal(await desk.locator('b').count(),0);
    assert.equal(await desk.getAttribute('aria-pressed'),'true');
    await page.locator('#prompt-library .prompt-recent').filter({hasText:'green bag'}).click();
    assert.equal(await input.inputValue(),'Look for a green bag');
    await page.waitForFunction(()=>appliedPrompt==='Look for a green bag');
    await desk.click();
    assert.equal(await input.inputValue(),'Watch <b>this</b> desk');
    await page.waitForFunction(()=>appliedPrompt==='Watch <b>this</b> desk');
    await page.locator('#prompt-library .prompt-edit').click();
    await page.fill('#prompt-name','Window');
    await page.fill('#prompt-content','Look out the window');
    await page.locator('.prompt-card-form .action-confirm').click();
    await page.waitForFunction(()=>appliedPrompt==='Look out the window');
    for(const [width,lang,locale] of [[1440,'en','en-US'],[390,'zh-TW','zh-TW'],[320,'ja','ja-JP'],[320,'ko','ko-KR']]){
        await page.setViewportSize({width,height:960});
        await page.evaluate(l=>i18n.setLanguage(l),lang);
        await input.scrollIntoViewIfNeeded();
        const rect=await input.boundingBox(), bounds=await mic.boundingBox();
        assert.ok(bounds.x>=rect.x && bounds.x+bounds.width<=rect.x+rect.width && bounds.y>=rect.y &&
            bounds.y+bounds.height<=rect.y+rect.height && bounds.width>=44 && bounds.height>=44);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        assert.equal(await mic.textContent(),'');
        if(process.env.RULE_SHOTS)await page.locator('#prompt-workspace').screenshot({path:process.env.RULE_SHOTS+'/prompt-'+width+'-'+lang+'.png'});
        await mic.click();
        await page.waitForFunction(l=>asr.locale===l && asr.session?.lang===l,locale);
        await mic.click();
        await result('Discard this delayed result');
        assert.equal(await input.inputValue(),'Look out the window');
    }
    await page.evaluate(()=>i18n.setLanguage('en'));
    await page.evaluate(()=>asr.status='downloadable');
    await mic.click();
    await page.locator('.action-dialog .action-cancel').click();
    assert.equal(await page.evaluate(()=>asr.installs),0);
    await mic.click();
    await page.locator('.action-dialog .action-confirm').click();
    await page.waitForFunction(()=>asr.installs===1);
    await mic.click();
    await page.evaluate(()=>asr.session.onerror({error:'not-allowed'}));
    assert.match(await page.textContent('#prompt-textarea-speech'),/Allow microphone/);
    await mic.click();
    await input.fill('Keep this edit');
    await result('Too late');
    assert.equal(await input.inputValue(),'Keep this edit');
    await mic.click();
    await page.evaluate(()=>{asr.session.onspeechstart();asr.session.onend();});
    assert.match(await page.textContent('#prompt-textarea-speech'),/No transcript/);
    assert.equal(await input.inputValue(),'Keep this edit');
    assert.equal(await mic.getAttribute('aria-pressed'),'false');
    await input.fill('Keep this edit!');
    assert.equal(await page.textContent('#prompt-textarea-speech'),'');
    await input.fill('Keep this edit');
    await page.evaluate(()=>asr.status='unavailable');
    await mic.click();
    assert.match(await page.textContent('#prompt-textarea-speech'),/unavailable/);
    await page.locator('#prompt-library .prompt-edit').click();
    await page.locator('.prompt-remove').click();
    await page.locator('dialog[open] > .action-buttons .action-confirm').click();
    await desk.waitFor({state:'detached'});
    assert.equal((await history()).cards.length,0);
    assert.equal(await input.inputValue(),'Keep this edit');
    assert.deepEqual(errors,[]);
    console.log('PASS five presets, reusable cards, history, shared YES/NO, separate describe, local speech lifecycle, four locales and mobile geometry');
};
