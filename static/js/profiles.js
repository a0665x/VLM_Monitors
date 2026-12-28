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
        if(value.category==='jev'){
            if(draft.smoothing)value.smoothing=draft.smoothing;
            if(Number.isInteger(draft.score_threshold))value.score_threshold=draft.score_threshold;
        }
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
            ollama_laya:'Install Laya on the host with Ollama 0.40.4 or later.'
        }[d.mode] || 'Install the local model to use it here.';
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
    let presets, imageQuestions={}, target={}, selectingModel=false;
    let checking=false, saving=false, loading=false, request=0, modelRequest=0;
    let timer, inFlight, discovery, revision=0, failure='', edited=false;
    const copy=value=>JSON.parse(JSON.stringify(value));
    const name=mode=>t(modes[mode]?.[1] || mode);
    const backendName=key=>key==='ollama'?'Ollama':'vLLM';
    const summary=(mode,vision)=>needsEngine(mode)?[vision,mode==='parallel_decision'?'Qwen2.5 · 1.5B':name(mode)]
        .filter(Boolean).join(' → '):name(mode);
    const changed=()=>selectingModel || JSON.stringify(payload(draft))!==JSON.stringify(payload(original));
    const inputKey=mode=>mode==='describe'?'question':'prompt';
    const problem=()=>requirement(draft,providers,loading);
    const installer=decisionInstaller({
        name, onChange:()=>renderStatus(),
        async onReady(mode){
            const data=await uiActions.read('/api/settings/decisions');
            if(!data.providers[mode]?.ready)return false;
            providers[mode]=data.providers[mode];
            // A completed download is never an edit. Refresh only the option label.
            const option=[...picker.options].find(o=>o.value===mode);
            if(option)option.textContent=name(mode);
            if(draft && !checking)renderStatus();
            return true;
        },
        use(mode){
            if(scenePreview.selected)scenePreview.select(false);
            chooseMode(mode);
            picker.focus();
        }
    });
    function renderStatus(message=''){
        if(!draft)return;
        const mode=draft.mode, need=needsEngine(mode);
        const issue=problem();
        const provider=providers[mode];
        installer.update(provider?.ready?null:mode,saving || checking);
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
        const installing=installer.installing(mode);
        const note=failure || message || (installing?'Installing in the background…':issue) || (syncing?'Switching…':ready);
        status.textContent=source+t(note);
        status.classList.toggle('warning',blocked && !installing);
        el('profile-path').hidden=!dirty;
        const hint=el('profile-dirty');
        hint.textContent=t(blocked || (dirty && !edited && !saving)?'Previous configuration stays active.':syncing?'Switching…':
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
                t(draft.engine.backend==='ollama'?'No local vision models found. Choose Add model… from the Model menu.':'尚未就緒，請先啟動引擎並載入視覺模型。'):small?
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
        const ollama=draft.engine.backend==='ollama';
        if(ollama && !loading)model.add(new Option(t('Add model…'),ollamaInstall.action));
        model.value=draft.engine.model;
        uiActions.busy(model,loading,!ollama && !models.length);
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
        ollamaInstall.engine(wanted);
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
        if(cameraView.routed() && ['cv','off'].includes(cameraView.mode(state.selectedSourceId))){
            selectingModel=true;
            if(scenePreview.selected)scenePreview.select(false);
        }
        draft.mode=mode;
        render();
        queue();
    }
    function renderThreshold(){
        const slider=el('score-threshold');
        slider.value=draft.score_threshold;
        slider.setAttribute('aria-valuetext',slider.value+'%');
        el('score-threshold-value').value=slider.value+'%';
    }
    function renderWindow(){
        renderThreshold();
        const group=el('window-select');
        const entries=Object.entries(presets).sort((a,b)=>b[1][1]-a[1][1]);
        uiActions.sensitivity(group,entries.findIndex(([key])=>key===draft.smoothing),index=>{
            const preset=group.children[index].dataset.preset;
            if(preset===draft.smoothing)return;
            draft.smoothing=preset;
            renderWindow();
            queue();
        });
        entries.forEach(([key,[,count]],i)=>{
            group.children[i].dataset.preset=key;
            group.children[i].dataset.level=String(count);
        });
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
                if(!await uiActions.ask('Remove scenario?',()=>name+'\n'+t('Earlier events will remain available.'),'Remove'))return;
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
            el('profile-library').hidden=mode!=='direct';
            promptCards.highlight(el('profile-prompt'));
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
        failure='';edited=false;selectingModel=false;
        if(cameraView.routed())cameraView.sync();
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
        installer.update(null,true);
        status.textContent=t('Loading…');
        try{
            if(!await flushMonitorPrompt())throw Error('Failed to update prompt');
            if(state.decisionMode==='describe' && window.flushDescription && !await window.flushDescription())
                throw Error('Failed to update prompt');
            if(window.flushDecisionEdits && !await window.flushDecisionEdits())throw Error('Refresh settings and try again.');
            const source=state.selectedSourceId;
            const data=await uiActions.read(cameraView.settingsURL());
            if(id!==request || source!==state.selectedSourceId)return;
            target=data.camera_revision?{source_id:source,camera_revision:data.camera_revision}:{};
            providers=data.providers;
            presets=data.smoothing_presets;
            imageQuestions=data.image_questions||{};

            activeAuto=data.auto;
            const keep=preserve && draft && data.epoch===original.epoch;
            const outdated=preserve && draft && !keep && changed();
            original={mode:data.settings.mode,score_threshold:data.settings.score_threshold??50,smoothing:data.settings.smoothing||data.smoothing_default,custom_scenarios:data.settings.custom_scenarios||[],scenarios:data.settings.scenarios,epoch:data.epoch,engine:data.engine,
                prompt:data.prompt,question:data.settings.question || ''};
            if(original.mode==='direct' && !pendingPrompt){
                el('prompt-textarea').value=data.prompt;
                markScenario(data.prompt);
            }
            checking=false;
            if(keep){fields.disabled=false;failure='';render();if(edited)queue();}
            else initialize(preset);
            installer.sync();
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
        // A missing classifier is a selection for installation only. It must
        // never block CV, or turn into a queued save when the download finishes.
        edited=category(draft.mode)!=='jev' || draft.mode==='jev' || !!providers[draft.mode]?.ready;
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
        const body={...payload(submitted),...target};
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
            submitted.score_threshold=body.score_threshold??original.score_threshold;
            if(body.mode==='direct'){
                el('prompt-textarea').value=body.prompt;
                markScenario(body.prompt);promptCards.load();
            }
            if(body.mode==='describe'){
                el('describe-question').dataset.edited='';
                el('describe-question').value=body.question;
            }
            selectingModel=false;
            if(info.camera_revision)target.camera_revision=info.camera_revision;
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
        if(cameraView.routed()){
            selectingModel=false;
            if(await cameraView.assign(state.selectedSourceId,'cv'))target=cameraView.target();
            cameraView.sync();
            render(false);
            return;
        }
        const wasRunning=state.autoAnalysis;
        if(wasRunning){
            if(!await uiActions.ask('Switch to CV preview?',
               'Pause host AI? CV runs while this tab is visible. Recording continues and saves change intervals.',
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
    model.onchange=()=>{
        if(model.value===ollamaInstall.action){
            model.value=draft.engine.model;
            ollamaInstall.open();
            return;
        }
        draft.engine.model=model.value;
        ollamaInstall.close();
        options();queue();
    };
    const text=el('profile-prompt');
    text.oninput=e=>{
        clearTimeout(timer);
        draft[inputKey(draft.mode)]=e.target.value;
        if(!e.isComposing)queue(600);
    };
    text.oncompositionend=()=>{draft[inputKey(draft.mode)]=text.value;queue(600);};
    el('profile-add-scenario').onclick=()=>scenarioEditor.stage(draft,null,showChanges);
    el('score-threshold').oninput=e=>{
        draft.score_threshold=Number(e.target.value);
        renderThreshold();
    };
    el('score-threshold').onchange=()=>queue(180);
    reset.onclick=()=>initialize();
    retry.onclick=()=>queue(0);
    check.onclick=()=>open(null,true);
    document.addEventListener('monitor-status',({detail})=>{
        activeAuto=!!detail.auto_analyze;
        if(!checking && !saving && !edited && original && document.body.dataset.page==='settings'
            && (detail.analysis_epoch!==original.epoch || (detail.camera_revision && detail.camera_revision!==target.camera_revision)))open();
    });
    document.addEventListener('language-changed',()=>{if(draft&&!checking){render(false);if(needsEngine(draft.mode))options();}});
    async function leave(){
        selectingModel=false;
        if(checking){request++;checking=false;fields.disabled=true;return;}
        if(!scenePreview.selected && !await flush()){
            initialize();
            showToast('Previous configuration stays active.');
        }
    }
    return {open,refreshModels,summary,category,flush,leave,get selectingModel(){return selectingModel;}};
})();
