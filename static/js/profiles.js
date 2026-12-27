/* Edits are local until the server acknowledges an atomic frame-boundary switch. */
const profilePlan = (() => {
    const modes={
        direct:['vlm','Watch a condition · YES / NO','Watch for a visible condition every round.'],
        describe:['vlm','Describe image · VLM','Ask about the image. Descriptions do not trigger alerts.'],
        laya:['jev','Laya · Vega / Qwen3.5-0.8B','Vega reads the image directly with Qwen3.5-0.8B. Uncertain answers are marked unknown.'],
        smolvlm:['jev','Laya Vision · SmolVLM 201M','Local image decisions in one batch. Noncommercial weights (CC BY-NC-SA 4.0).'],
        parallel_decision:['jev','Qwen / Llama Vision → Qwen2.5 · 1.5B','A vision model describes the frame. Qwen scores the observations locally.'],
        jev:['jev','TypeSafe Jev · Cloud','Each analysis sends the image and selected conditions to TypeSafe. Confirm before starting.'],
        ollama_laya:['jev','Ollama · Laya (ModernBERT-large)','A vision model describes the frame. Laya uses ModernBERT-large to judge the text locally.'],
        siglip2:['jev','SigLIP 2 · ONNX','Analyze several scenarios locally. The first analysis loads the model.']
    };
    const category=mode=>modes[mode]?.[0] || 'vlm';
    const needsEngine=mode=>category(mode)==='vlm' || ['parallel_decision','ollama_laya'].includes(mode);
    function payload(draft) {
        const {mode,scenarios,epoch,engine,prompt,question}=draft;
        const value={mode,scenarios:[...scenarios],epoch,category:category(mode)};
        if(value.category==='jev' && draft.smoothing)value.smoothing=draft.smoothing;
        if(draft.custom_scenarios)value.custom_scenarios=draft.custom_scenarios.map(row=>({...row}));
        if(needsEngine(mode))value.engine={...engine};
        if(mode==='direct')value.prompt=prompt.trim();
        if(mode==='describe')value.question=question.trim();
        return value;
    }
    function requirement(d, providers, loading) {
        if(!d.scenarios.length)return 'Keep at least one scenario selected.';
        if(d.mode==='direct' && !d.prompt.trim())return 'Enter a prompt first.';
        if(category(d.mode)==='jev' && !providers[d.mode]?.ready)return {
            jev:'Jev requires TYPESAFE_API_KEY and ALLOW_JEV_IMAGES=1 on the server.',
            smolvlm:'Install Laya Vision with ./run.sh decision-setup --model smolvlm',
            laya:'Laya unavailable. Run ./run.sh decision-setup and ./run.sh decision-up.',
            parallel_decision:'Start the decision service: ./run.sh decision-up',
            siglip2:'Install SigLIP 2 with ./run.sh docker-setup',
            ollama_laya:'Ollama Laya requires Ollama 0.40.4+ and ollama pull laya.'
        }[d.mode];
        if(needsEngine(d.mode) && loading)return 'Loading…';
        if(needsEngine(d.mode) && !d.engine.model)return 'Choose an installed vision model.';
        return '';
    }
    return {modes,category,needsEngine,payload,requirement};
})();

window.analysisProfile=(()=>{
    const {modes,category,needsEngine,payload,requirement}=profilePlan;
    const el=id=>document.getElementById(id), t=key=>i18n.t(key);
    const fields=el('profile-fields'), picker=el('decision-mode'), backend=el('engine-select');
    const model=el('engine-model'), retry=el('profile-retry'), reset=el('profile-reset');
    const status=el('decision-service-status'), check=el('decision-check');
    let draft, original, providers={}, preferred={}, models=[], activeAuto=false;
    let presets, imageQuestions={};
    let checking=false, saving=false, loading=false, request=0, modelRequest=0;
    let timer, inFlight, discovery, revision=0, failure='', edited=false;
    const copy=value=>JSON.parse(JSON.stringify(value));
    const name=mode=>t(modes[mode]?.[1] || mode);
    const backendName=key=>key==='ollama'?'Ollama':'vLLM';
    const summary=(mode,vision)=>needsEngine(mode)?[vision,mode==='parallel_decision'?'Qwen2.5 · 1.5B':name(mode)]
        .filter(Boolean).join(' → '):name(mode);
    const changed=()=>JSON.stringify(payload(draft))!==JSON.stringify(payload(original));
    const inputKey=mode=>mode==='describe'?'question':'prompt';
    const problem=()=>requirement(draft,providers,loading);
    function renderStatus(message=''){
        if(!draft)return;
        const mode=draft.mode, need=needsEngine(mode);
        const issue=problem();
        const provider=providers[mode];
        const vision=need?[backendName(draft.engine.backend),
            loading?t('Loading…'):draft.engine.model || '—'].join(' · '):'';
        const describe=(plan,engine)=>category(plan.mode).toUpperCase()+' / '+summary(plan.mode,engine)
            +(category(plan.mode)==='jev'?' · '+t('Scenarios')+' '+plan.scenarios.length:'');
        el('profile-active').textContent=describe(original,backendName(original.engine.backend)+' · '+original.engine.model);
        el('profile-path').textContent=describe(draft,vision);
        const source=mode==='ollama_laya' && provider?.version?'Ollama '+provider.version+' · '+
            (provider.bundled?t('On demand')+' · ':''):'';
        const ready=mode==='jev'?'Jev configured. Connection not tested.':
            provider?.loaded?'Model loaded':need?'Vision engine ready':'Ready on this host';
        const dirty=changed(), blocked=!!failure || !!issue && !loading;
        const syncing=saving || edited && !blocked && (dirty || loading);
        const note=failure || message || issue || (syncing?'Switching…':ready);
        status.textContent=source+t(note);
        status.classList.toggle('warning',blocked);
        el('profile-path').hidden=!dirty;
        const hint=el('profile-dirty');
        hint.textContent=t(blocked?'Previous configuration stays active.':syncing?'Switching…':
            checking || loading?'Loading…':'Settings saved automatically');
        hint.classList.toggle('warning',blocked);
        reset.hidden=!blocked || saving || !dirty;
        retry.hidden=!failure || saving;
        uiActions.busy(check,checking,saving);
        window.setProfileSwitching?.(!!syncing);
        if(need){
            const small= draft.engine.backend==='ollama' && models.includes('qwen3-vl:2b')
                && draft.engine.model==='qwen3.5:latest';
            el('engine-status').textContent=loading?t('Loading…'):!models.length?
                t(draft.engine.backend==='ollama'?'No vision models found. Check Ollama or download a model.':'尚未就緒，請先啟動引擎並載入視覺模型。'):small?
                t('For lower memory use, try qwen3-vl:2b.'):'';
        }
    }
    function options(){
        model.replaceChildren(...models.map(m=>new Option(m,m)));
        if(!draft.engine.model){
            const empty=new Option(t(loading?'Loading…':'Choose an installed vision model.'),'');
            empty.disabled=true;
            model.prepend(empty);
        }
        model.value=draft.engine.model;
        uiActions.busy(model,loading,!models.length);
        document.dispatchEvent(new Event('vision-models-changed'));
        uiActions.reason(model,model.disabled&&!loading?'Choose an installed vision model.':'');
    }
    function refreshModels(installed){
        discovery=discover(installed);
        return discovery;
    }
    async function discover(installed){
        if(!draft || !needsEngine(draft.mode) || checking)return;
        if(installed && draft.engine.backend!=='ollama')return;
        const id=++modelRequest, wanted=draft.engine.backend;
        const preferredModel=draft.engine.model;
        loading=true;models=[];
        el('install-ollama').hidden=wanted!=='ollama';
        el('vllm-help').hidden=wanted!=='vllm';
        options();renderStatus();
        try {
            const data=await uiActions.read('/api/settings/engine?backend='+encodeURIComponent(wanted));
            if(id!==modelRequest)return;
            if(data.available && data.backend===wanted)models=data.models;
        } catch { /* Keep the draft editable and offer a retry. */ }
        if(id!==modelRequest)return;
        loading=false;
        draft.engine.model=models.includes(preferredModel)?preferredModel:'';
        options();
        if(edited)queue();
        else renderStatus();
    }
    function showChanges(id){
        renderClasses();queue();
        const target=id?el('profile-classes').querySelector('[data-class-id="'+id+'"]'):el('profile-add-scenario');
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'nearest'});
    }
    function entries(plan){
        return scenarios.filter(([id])=>id!=='custom').map(([id,,label])=>({id,name:t(label)}))
            .concat(plan.custom_scenarios);
    }
    function chooseMode(mode){
        draft.mode=mode;
        render();
        queue();
    }
    function renderWindow(){
        const group=el('window-select');
        const entries=Object.entries(presets).sort((a,b)=>a[1][1]-b[1][1]);
        if(!group.childElementCount) {
            for(const [key,[,count]] of entries){
                const choice=uiActions.node('button',String(count));
                choice.type='button';
                choice.dataset.preset=key;
                choice.dataset.level=String(count);
                group.append(choice);
            }
        }
        for(const button of group.children){
            button.setAttribute('aria-pressed',String(button.dataset.preset===draft.smoothing));
            button.setAttribute('aria-label',t('Alert sensitivity')+' '+button.dataset.level);
        }
    }
    function renderClasses(){
        renderWindow();
        const list=el('question-list'), prompts=[];
        for(const {id,name,prompt} of entries(draft)){
            const text=prompt || imageQuestions[draft.mode]?.[id];
            if(text && draft.scenarios.includes(id))
                prompts.push(uiActions.node('dt',name),uiActions.node('dd',text));
        }
        list.hidden=!prompts.length;
        list.querySelector('dl').replaceChildren(...prompts);
        el('profile-classes').replaceChildren(...entries(draft).map(item=>{
            const {id,name}=item;
            const button=uiActions.node('button',name);
            const selected=draft.scenarios.includes(id);
            button.setAttribute('aria-pressed',String(selected));
            button.dataset.classId=id;
            button.onclick=()=>{
                if(selected && draft.scenarios.length===1)return uiActions.notice('Keep at least one scenario selected.');
                if(selected)draft.scenarios=draft.scenarios.filter(k=>k!==id);
                else draft.scenarios.push(id);
                showChanges(id);
            };
            if(!item.prompt)return button;
            const group=uiActions.node('div',null,'custom-class');
            const edit=uiActions.node('button',t('Edit')), remove=uiActions.node('button',t('Remove'));
            edit.setAttribute('aria-label',t('Edit')+' '+name);
            remove.setAttribute('aria-label',t('Remove')+' '+name);
            edit.onclick=()=>scenarioEditor.stage(draft,item,showChanges);
            remove.onclick=async()=>{
                if(selected && draft.scenarios.length===1)return uiActions.notice('Keep at least one scenario selected.');
                if(!await uiActions.ask('Remove scenario?',name+'\n'+t('Earlier events will remain available.'),'Remove'))return;
                draft.custom_scenarios=draft.custom_scenarios.filter(r=>r.id!==id);
                draft.scenarios=draft.scenarios.filter(k=>k!==id);
                showChanges();
            };
            group.append(button,edit,remove);
            return group;
        }));
    }
    function render(lookup=true){
        const {mode}=draft, group=category(mode), multi=group==='jev';
        preferred[group]=mode;
        el('category-'+(scenePreview.selected?'cv':group)).checked=true;
        i18n.text(el('profile-mode-label'),multi?'Decision model':'Vision task');
        picker.replaceChildren(...Object.keys(modes).filter(k=>category(k)===group)
            .map(k=>new Option(name(k)+(multi && !providers[k]?.ready?' · '+t('Needs setup'):''),k)));
        picker.value=mode;
        el('decision-info').textContent=t(modes[mode][2]);
        el('profile-engine').hidden=!needsEngine(mode);
        el('profile-class-field').hidden=!multi;
        el('profile-class-field').disabled=!multi;
        el('profile-text').hidden=multi;
        if(multi)renderClasses();
        else {
            i18n.text(el('profile-text-label'),mode==='describe'?'Description question':'Custom prompt');
            el('profile-prompt').value=draft[inputKey(mode)];
            el('match-help').hidden=mode==='describe';
            el('profile-prompt').placeholder=mode==='describe'?t('Describe what you see.'):t('For example, is a package visible by the door?');
        }
        backend.value=draft.engine.backend;
        if(lookup && needsEngine(mode))refreshModels();
        else {
            if(!needsEngine(mode)){modelRequest++;loading=false;}
            renderStatus();
        }
    }
    function initialize(preset){
        clearTimeout(timer);
        failure='';edited=false;
        draft=copy(original);
        preferred={vlm:'direct',jev:['smolvlm','laya','siglip2','parallel_decision','ollama_laya']
            .find(key=>providers[key]?.ready)||'smolvlm',...preferred,[category(original.mode)]:original.mode};
        if(preferred.jev==='jev' && original.mode!=='jev')preferred.jev='smolvlm';
        fields.disabled=false;
        if(preset && Object.hasOwn(modes,preset))chooseMode(preset);
        else render();
    }
    async function open(preset, preserve=false){
        if(saving || (edited && !preserve))await flush();
        const id=++request;
        clearTimeout(timer);
        modelRequest++;
        loading=false;
        fields.disabled=true;
        uiActions.busy(check,true);
        el('profile-dirty').textContent=t('Loading…');
        checking=true;
        status.textContent=t('Loading…');
        try{
            if(!await flushMonitorPrompt())throw Error('Failed to update prompt');
            if(state.decisionMode==='describe' && window.flushDescription && !await window.flushDescription())
                throw Error('Failed to update prompt');
            if(window.flushDecisionEdits && !await window.flushDecisionEdits())throw Error('Refresh settings and try again.');
            const data=await uiActions.read('/api/settings/decisions');
            if(id!==request)return;
            providers=data.providers;
            presets=data.smoothing_presets;
            imageQuestions=data.image_questions||{};

            activeAuto=data.auto;
            const keep=preserve && draft && data.epoch===original.epoch;
            const outdated=preserve && draft && !keep && changed();
            original={mode:data.settings.mode,smoothing:data.settings.smoothing||data.smoothing_default,custom_scenarios:data.settings.custom_scenarios||[],scenarios:data.settings.scenarios,epoch:data.epoch,engine:data.engine,
                prompt:data.prompt,question:data.settings.question || ''};
            if(original.mode==='direct' && !pendingPrompt){
                el('prompt-textarea').value=data.prompt;
                markScenario(data.prompt);
            }
            checking=false;
            if(keep){fields.disabled=false;failure='';render();if(edited)queue();}
            else initialize(preset);
            if(outdated)uiActions.notice('Settings changed. The latest configuration was reloaded.');
        }catch(error){
            if(id!==request)return;
            checking=false;
            window.setProfileSwitching?.(false);
            el('profile-dirty').textContent=t('Previous configuration stays active.');
            status.textContent=t(error.message);
            status.classList.add('warning');
        }finally{if(id===request)uiActions.busy(check,false,saving);}
    }
    // Only one write may own an epoch. A newer edit is sent with the acknowledged epoch.
    function queue(delay=140){
        clearTimeout(timer);
        revision++;
        edited=true;
        failure='';
        renderStatus();
        if(!loading && !problem())timer=setTimeout(()=>{timer=null;commit();},delay);
    }
    async function flush(){
        if(checking)return false;
        if(!draft)return true;
        if(failure || document.body.dataset.page==='settings' && (fields.disabled || (!loading && problem())))return false;
        while(edited || saving){
            if(inFlight){await inFlight;continue;}
            if(loading){await discovery;continue;}
            clearTimeout(timer);
            if(failure || problem())return false;
            await commit();
        }
        return !failure;
    }
    function commit(){
        if(saving || checking || loading || !edited || failure || problem())return;
        if(!changed()){edited=false;renderStatus();return;}
        const submitted=copy(draft), version=revision;
        edited=false;
        saving=true;
        renderStatus();
        inFlight=send(submitted,version).finally(()=>{
            saving=false;inFlight=null;
            renderStatus();
            if(edited && !loading && !failure && !problem() && !timer)queue();
        });
        return inFlight;
    }
    async function send(submitted,version){
        const body=payload(submitted);
        if(activeAuto && body.mode==='jev'){
            if(!await uiActions.ask('Pause monitoring?',
                'Jev needs a new transfer confirmation. Pause monitoring before changing these settings.', 'Pause monitoring')){
                if(version===revision)initialize();
                return;
            }
            body.pause=true;
        }
        const wait=setTimeout(()=>renderStatus('Waiting for the current analysis to finish…'),600);
        try{
            const response=await fetch('/api/settings/profile',{method:'POST',
                headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
            const data=await response.json();
            if(!response.ok){
                if(response.status===409 && data.error?.startsWith('Settings changed')){
                    edited=false;
                    setTimeout(()=>open(),0);
                    uiActions.notice('Settings changed. The latest configuration was reloaded.');
                    return;
                }
                throw Error(data.error || 'Request failed');
            }
            const info=data.status;
            for(const provider of Object.values(providers))provider.loaded=false;
            activeAuto=info.auto_analyze;
            submitted.epoch=draft.epoch=info.analysis_epoch;
            submitted.prompt=body.prompt??original.prompt;
            submitted.question=body.question??original.question;
            if(!body.engine)submitted.engine=original.engine;
            submitted.smoothing=body.smoothing??original.smoothing;
            if(body.mode==='direct'){
                el('prompt-textarea').value=body.prompt;
                markScenario(body.prompt);loadPromptHistory();
            }
            if(body.mode==='describe'){
                el('describe-question').dataset.edited='';
                el('describe-question').value=body.question;
            }
            Object.assign(original,submitted);
            updateRiskStatus(info);
        }catch(error){
            if(version===revision)failure=error.message;
        }finally{clearTimeout(wait);}
    }
    // Local preview leaves the saved AI profile intact. Only an explicit confirmation
    // may pause a running host, using the same pause path as other profile changes.
    el('category-cv').onchange=async()=>{
        if(scenePreview.selected)return;
        if((edited || saving) && !await flush()){
            el('category-'+category(draft.mode)).checked=true;
            await uiActions.notice(failure || problem() || 'Refresh settings and try again.');
            return;
        }
        const wasRunning=state.autoAnalysis;
        if(wasRunning){
            if(!await uiActions.ask('Switch to CV preview?',
               'Pause AI monitoring on the host? CV runs only while this tab is visible and does not save events. Recording continues.',
               'Pause and preview') || !await pauseForChange()){
                render(false);return;
            }
        }
        if(state.autoAnalysis || document.body.dataset.page!=='settings'){render(false);return;}
        scenePreview.select(true);
        if(wasRunning)scenePreview.start();
    };
    for(const group of ['vlm','jev'])el('category-'+group).onchange=()=>{
        if(scenePreview.selected)scenePreview.select(false);
        chooseMode(preferred[group]);
    };
    picker.onchange=()=>chooseMode(picker.value);
    backend.onchange=()=>{
        draft.engine={backend:backend.value,model:backend.value===original.engine.backend?original.engine.model:''};
        refreshModels();queue();
    };
    model.onchange=()=>{draft.engine.model=model.value;options();queue();};
    const text=el('profile-prompt');
    text.oninput=e=>{
        clearTimeout(timer);
        draft[inputKey(draft.mode)]=e.target.value;
        if(!e.isComposing)queue(600);
    };
    text.oncompositionend=()=>{draft[inputKey(draft.mode)]=text.value;queue(600);};
    el('profile-add-scenario').onclick=()=>scenarioEditor.stage(draft,null,showChanges);
    el('window-select').onclick=e=>{
        const preset=e.target.closest('button')?.dataset.preset;
        if(!preset || preset===draft.smoothing)return;
        draft.smoothing=preset;
        renderWindow();
        queue();
    };
    reset.onclick=()=>initialize();
    retry.onclick=()=>queue(0);
    check.onclick=()=>open(null,true);
    document.addEventListener('monitor-status',({detail})=>{
        activeAuto=!!detail.auto_analyze;
        if(!checking && !saving && !edited && original && document.body.dataset.page==='settings'
            && detail.analysis_epoch!==original.epoch)open();
    });
    document.addEventListener('language-changed',()=>{if(draft&&!checking)render(false);});
    async function leave(){
        if(checking){request++;checking=false;fields.disabled=true;return;}
        if(!scenePreview.selected && !await flush()){
            initialize();
            showToast('Previous configuration stays active.');
        }
    }
    return {open,refreshModels,summary,category,flush,leave};
})();
