// The bootstrap in vision-browser.cjs verifies English on a fresh zh-TW browser
// and selects Traditional Chinese through the real setup form before sign-in.
const assert=require('node:assert/strict');
module.exports=async({page,context,errors})=>{
    const headers={'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
    assert.equal((await context.request.post('/seed-profiles',{headers})).status(),200);
    const settings='.language-settings [data-language-select]';
    const language=async (value,selector=settings)=>{
        await page.selectOption(selector,value);
        await page.waitForFunction(v=>document.documentElement.lang===v &&
            [...document.querySelectorAll('[data-language-select]')].every(s=>s.value===v),value);
        assert.equal(await page.evaluate(()=>localStorage.getItem('vlm-language')),value);
    };
    const audit=async()=>{
        for(const menu of await page.locator('[data-language-select]').all()){
            assert.deepEqual(await menu.locator('option').allTextContents(),['English','繁體中文','日本語','한국어']);
        }
        const leftovers=await page.evaluate(()=>{
            const found=[];
            const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
            while(walker.nextNode()){
                const el=walker.currentNode.parentElement;
                if(!el.closest('script,style,[data-language-select],textarea,code') && /[\u4e00-\u9fff]/.test(walker.currentNode.data))
                    found.push([el.id||el.className,walker.currentNode.data.trim().slice(0,80)]);
            }
            for(const el of document.querySelectorAll('[title],[aria-label],[aria-description],[aria-valuetext],[placeholder],[alt]')){
                for(const key of ['title','aria-label','aria-description','aria-valuetext','placeholder','alt']){
                    const label=el.getAttribute(key);
                    if(label && /[\u4e00-\u9fff]/.test(label))found.push([el.id,key,label]);
                }
            }
            return found;
        });
        assert.deepEqual(leftovers,[]);
    };
    await page.goto('/#settings');
    const ready=()=>page.waitForFunction(()=>state.loaded && !document.querySelector('#profile-fields').disabled);
    await ready();
    assert.equal(await page.locator('#settings-title').textContent(),'服務設定');
    await language('en');
    await page.waitForFunction(()=>!state.switching);
    await page.reload();
    await ready();
    assert.equal(await page.title(),'Server · VLM Monitor');
    assert.equal(await page.locator('#scene-level-title').textContent(),'Detection sensitivity');
    await audit();
    await page.evaluate(()=>{
        document.querySelector('#prompt-textarea').value='Person';
        showToast('Twilio configuration saved!');
        void uiActions.record({label:'Hall',source:'hall',enabled:true,mode:'loop',ready:true});
    });
    const dialog=page.locator('dialog[open]');
    assert.match(await dialog.innerText(),/Start loop recording/);
    const other=await context.newPage();
    await other.goto('/join');
    await other.selectOption('[data-language-select]','zh-TW');
    await page.waitForFunction(()=>document.documentElement.lang==='zh-TW');
    assert.match(await dialog.innerText(),/循環錄影/);
    assert.doesNotMatch(await dialog.innerText(),/Start loop|without sound/);
    assert.equal(await page.locator('#toast').textContent(),'已儲存 Twilio 設定。');
    assert.equal(await page.locator('#prompt-textarea').inputValue(),'Person');
    await dialog.locator('.action-cancel').click();
    await other.close();
    await language('en');
    await page.click('[data-page-link=monitor]');
    await page.waitForFunction(()=>document.body.dataset.page==='monitor');
    await audit();
    await page.click('[data-page-link=connect]');
    await page.waitForFunction(()=>document.body.dataset.page==='connect');
    await audit();
    for(const path of ['/join','/archive']){
        await page.goto(path);
        await page.waitForFunction(()=>document.documentElement.lang==='en');
        await audit();
        if(path==='/join'){await page.click('#publish-tab');await page.fill('#client-camera-name','Person');}
        await language('zh-TW','[data-language-select]');
        assert.match(await page.title(),/[\u4e00-\u9fff]/);
        if(path==='/join')assert.equal(await page.locator('#client-camera-name').inputValue(),'Person');
        await language('en','[data-language-select]');
        await audit();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS English default, saved language, settings, open recording dialog, toast, monitor, QR, client and archive');
};
