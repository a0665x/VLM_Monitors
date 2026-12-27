const scenarios = [
    ['person', '01', '有人出現', '偵測畫面中的人', 'Is there a person visible in the image?'],
    ['baby', '02', '寶寶哭鬧', '僅依表情與姿勢判斷', 'Is a baby visibly showing signs of crying or distress? Judge only visible facial expressions and body posture, not sound.'],
    ['fire', '03', '火焰警示', '留意可見火焰', 'Are there visible flames or a fire in the image?'],
    ['smoke', '04', '煙霧警示', '留意可見煙霧', 'Is there visible smoke in the image? Distinguish smoke from clouds, steam, and low lighting when possible.'],
    ['pet', '05', '寵物活動', '貓狗是否進入畫面', 'Is a cat or dog visible in the image?'],
    ['custom', '＋', 'Add scenario', 'Name it and add a score', null]
];
// Line icons accompany the labels only where there is space for a full list.
const scenarioPaths = {
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0Z',
    baby:'M4 10a8.2 8.2 0 0 1 16 0c3 0 3 5 0 5a8.5 8.5 0 0 1-16 0c-3 0-3-5 0-5ZM13 4q-4.5 4 0 4M9 12h.2m5.6 0h.2M10 16q2 2 4 0',
    fire:'M12 22C4 22 2 14 6 9q0 3 2 3c4-3 4-7 3-10 5 3 7 7 6 11q2-1 2-4c5 8-1 13-7 13ZM9 21q-2-3 3-7 5 4 3 7',
    smoke:'M3 8h10a3 3 0 1 0-3-3M3 12h16a2.5 2.5 0 1 0-2.5-2.5M5 16h9a2.5 2.5 0 1 1-2.5 2.5',
    pet:'M5 17c0-2 4-6 7-6s7 4 7 6c0 6-5 3-7 3s-7 3-7-3ZM11 6a1.8 2.6 0 1 1-3.6 0 1.8 2.6 0 1 1 3.6 0ZM17 6a1.8 2.6 0 1 1-3.6 0 1.8 2.6 0 1 1 3.6 0ZM6 11a1.7 2.3 0 1 1-3.4 0 1.7 2.3 0 1 1 3.4 0ZM21.4 11a1.7 2.3 0 1 1-3.4 0 1.7 2.3 0 1 1 3.4 0Z'
};
let appliedPrompt = '';
function markScenario(text) {
    appliedPrompt = text;
    if (document.body.classList.contains('parallel-decisions')) return;
    const match = scenarios.find(s => s[4] === text)?.[0] || 'custom';
    document.querySelectorAll('.scenario-card:not([data-scenario="custom"])').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scenario === match)));
    setText('prompt-state', i18n.t('已套用') + ' · ' + i18n.t(match==='custom'?'Custom prompt':scenarios.find(s => s[0] === match)[2]));
}
document.addEventListener('DOMContentLoaded', async () => {
    const main = document.getElementById('situation-room-view');
    const workspace = document.createElement('section'); workspace.className = 'scenario-workspace';
    workspace.innerHTML = '<div class="section-heading"><div><h2>你想留意什麼？</h2></div><button class="btn quiet" id="edit-single-prompt" type="button">Edit VLM prompt</button></div><div class="scenario-grid"></div><p class="scenario-note">影像分析可能誤判。哭鬧情境只看畫面；聲音音量偵測可在設定另行開啟。</p><div id="prompt-workspace"><div class="section-heading"><h3>提示詞</h3><span id="prompt-state" role="status">讀取中…</span></div></div>';
    main.insertBefore(workspace,document.getElementById('monitor-chart'));
    for (const [id, number, title, subtitle, prompt] of scenarios) {
        const button = document.createElement('button'); button.className = 'scenario-card'; button.dataset.scenario = id;
        if(prompt!==null)button.setAttribute('aria-pressed','false');
        button.innerHTML = `<span class="scenario-number">${number}</span><strong>${title}</strong><small>${subtitle}</small>`;
        if (scenarioPaths[id]) {
            button.insertAdjacentHTML('afterbegin',`<svg class="scenario-icon" viewBox="0 0 24 24" aria-hidden="true" width="20" height="20"><path d="${scenarioPaths[id]}"/></svg>`);
        }
        button.addEventListener('click', async () => {
            const input = document.getElementById('prompt-textarea');
            if (prompt === null) return scenarioEditor.add();
            document.querySelectorAll('.scenario-card').forEach(b => b.disabled = true);
            input.value = prompt;
            await applyPromptText(prompt);
            document.querySelectorAll('.scenario-card').forEach(b => b.disabled = false);
        });
        workspace.querySelector('.scenario-grid').append(button);
    }
    const prompt = document.getElementById('prompt-settings');
    document.getElementById('edit-single-prompt').onclick=()=>{
        if(document.body.classList.contains('parallel-decisions'))return navigateHost('settings','direct');
        document.getElementById('prompt-textarea').focus();
    };
    const usePrompt=uiActions.node('button','Save as new scenario','btn quiet');
    usePrompt.id='save-prompt-scenario';
    usePrompt.onclick=()=>scenarioEditor.add(document.getElementById('prompt-textarea').value);
    const help=uiActions.node('p','Describe what to watch for. Each round starts with YES or NO. Only YES opens an event.','helper-copy');
    document.getElementById('prompt-workspace').append(help);
    const oldPromptSection = prompt.parentElement;
    const editor=document.getElementById('prompt-workspace');
    editor.append(prompt,usePrompt);
    workspace.insertBefore(editor,workspace.querySelector('.scenario-grid'));
    prompt.classList.add('always-open'); oldPromptSection.remove();
    const summary = document.getElementById('monitor-summary');
    // The model selector in the settings dialog owns engine and model changes together.
    document.getElementById('model-select').closest('.form-group').hidden = true;
    const input=document.getElementById('prompt-textarea');
    bindDictation(input);
    bindDictation(document.getElementById('profile-prompt'));
    function editCondition(e){
        clearTimeout(promptTimer);
        const valid=input.value.trim();
        setText('prompt-state',!valid?'Enter a prompt first.':valid===appliedPrompt?'已套用':'Editing…');
        if(!e.isComposing && valid)promptTimer=setTimeout(flushMonitorPrompt,600);
    }
    input.addEventListener('input',editCondition);
    input.addEventListener('compositionend',editCondition);
    document.addEventListener('prompt-applied', e => {
        markScenario(e.detail);
        if(input.value.trim()!==e.detail)setText('prompt-state','Editing…');
    });
    document.getElementById('back-monitor').onclick=()=>navigateHost('monitor');
    let latest;
    window.refreshMonitorProfile=()=>{
        const d=latest;
        if(!d)return;
        if(scenePreview.selected){
            document.getElementById('monitor-category').textContent='CV';
            document.getElementById('analysis-provider').textContent=i18n.t('Fixed camera changes')+' · '+i18n.t('Local preview');
            return;
        }
        const mode = d.decision_settings?.mode;
        i18n.text(document.getElementById('edit-single-prompt'),mode==='direct'?'Edit VLM prompt':'Switch to VLM');
        const model = d.active_model || (mode === 'siglip2' ? 'SigLIP 2' : mode === 'jev' ? 'Jev' : d.scoring_model);
        const profile=window.analysisProfile;
        document.getElementById('monitor-category').textContent = profile.category(mode).toUpperCase();
        const description=profile.summary(mode,model);
        document.getElementById('analysis-provider').textContent = description;
        if(document.body.dataset.page!=='settings'||document.getElementById('profile-fields').disabled)document.getElementById('profile-active').textContent = profile.category(mode).toUpperCase()+' / '+description;
        const cadence = d.continuous_analysis ? i18n.t('Continuous analysis')
            : i18n.t('Wait after each analysis') + ' ' + (d.analysis_interval ?? 5) + ' s';
        const result = ['laya','smolvlm'].includes(mode) ? d.decision_result : null;
        const precision = {float32:'FP32',float16:'FP16',bfloat16:'BF16'}[result?.dtype];
        const device = result?.device === 'cpu' ? 'CPU' : /^cuda(:\d+)?$/.test(result?.device) ? 'GPU (CUDA)' : '';
        const location = device && precision ? device + ' · ' + precision
            : i18n.t(mode === 'jev' ? 'Cloud preview' : 'Server processing');
        summary.textContent = location + ' · ' + cadence;
    };
    document.addEventListener('monitor-status',e=>{latest=e.detail;refreshMonitorProfile();});
    document.addEventListener('language-changed',refreshMonitorProfile);
    document.getElementById('settings-open').addEventListener('click',()=>window.navigateHost('settings'));
    document.getElementById('share-open').addEventListener('click',()=>window.navigateHost('connect'));
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => document.getElementById(b.dataset.close).close()));

    document.getElementById('profile-open').addEventListener('click',()=>navigateHost('settings'));

});

document.addEventListener('language-changed',()=>{
 const input=document.getElementById('prompt-textarea');
 if(input.value===appliedPrompt)markScenario(appliedPrompt);
 else setText('prompt-state','Editing…');
 loadStatus();
});

document.addEventListener('DOMContentLoaded', () => {
    const el=id=>document.getElementById(id);
    const section=el('install-ollama'), button=el('install-start'), choice=el('install-model');
    const check=el('install-refresh'), use=el('install-use'), model=el('engine-model');
    const message=el('install-status'), command=el('install-command');
    let timer, pending=false, pulling=false, retry=false, job={};
    function renderInstall(){
        const locked=pending || pulling;
        const found=Array.from(model.options).some(option=>option.value===choice.value);
        const scanning=model.getAttribute('aria-busy')==='true';
        uiActions.busy(button,locked,!locked && (scanning || found));
        choice.disabled=locked;
        uiActions.busy(check,pending,pulling);
        button.hidden=found && !locked;
        use.hidden=!found || locked || model.value===choice.value;
        el('install-help').hidden=locked || (!retry && Array.from(model.options).some(option=>option.value));
        command.textContent='./run.sh models --model ollama:'+choice.value;
        const note=job.model===choice.value;
        message.classList.toggle('warning',retry);
        if(pulling)message.textContent=i18n.t('Downloading')+' · '+job.model+
            (job.percent==null?'':' · '+job.percent+'%');
        else if(pending)message.textContent=i18n.t('Loading…');
        else if(found)message.textContent=i18n.t('Installed')+' · '+choice.value;
        else if(retry)message.textContent=i18n.t(job.error || (note && job.state==='update_required'?
            'This model requires a newer version of Ollama.':'Download failed. Check Ollama and available disk space.'));
        else message.textContent='';
    }
    async function installation(action='status'){
        if(pending || (action==='start' && (button.disabled || button.hidden)))return;
        clearTimeout(timer);
        pending=true;
        renderInstall();
        try {
            if(action==='start'){
                const response=await fetch('/api/settings/ollama/install',{
                    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:choice.value})
                });
                if(response.status===409)job=await uiActions.read('/api/settings/ollama/install');
                else {
                    job=await response.json();
                    if(!response.ok)throw Error(job.error || 'Request failed');
                }
            } else job=await uiActions.read('/api/settings/ollama/install');
            pulling=job.state==='pulling';
            retry=job.model===choice.value && ['update_required','failed'].includes(job.state);
            if(!pulling && (action==='refresh' || job.state==='installed'))
                await analysisProfile.refreshModels(job.model || choice.value);
        } catch(error) {
            job={error:error instanceof TypeError?'Cannot connect to host.':error.message};
            retry=true;
            pulling=false;
        } finally {
            pending=false;
            renderInstall();
            if(pulling && section.open)timer=setTimeout(installation,2000);
        }
    }
    section.addEventListener('toggle',()=>{if(section.open)installation();else clearTimeout(timer);});
    document.addEventListener('vision-models-changed',renderInstall);
    document.addEventListener('language-changed',renderInstall);
    choice.onchange=()=>{
        retry=job.model===choice.value && ['update_required','failed'].includes(job.state);
        i18n.text(el('copy-result'),'');
        renderInstall();
    };
    check.onclick=()=>installation('refresh');
    button.onclick=()=>installation('start');
    use.onclick=()=>{
        if(use.hidden || model.disabled || el('engine-select').value!=='ollama')return;
        model.value=choice.value;
        model.dispatchEvent(new Event('change'));
        model.focus();
    };
    el('install-copy').onclick=async()=>{
        try {
            await navigator.clipboard.writeText(command.textContent);
            i18n.text(el('copy-result'),'Command copied');
        } catch {
            const range=document.createRange();
            range.selectNodeContents(command);
            const selection=window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            i18n.text(el('copy-result'),'Select Copy to copy this command.');
        }
    };
});


let promptTimer;
async function flushMonitorPrompt(){
    clearTimeout(promptTimer);
    const text=document.getElementById('prompt-textarea').value.trim();
    if(!text || state.decisionMode!=='direct')return true;
    if(pendingPrompt===null && text===appliedPrompt)return true;
    return applyPromptText(text);
}

// Dictation is optional. Never fall back to network speech recognition.
let stopDictation;
function bindDictation(input){
    const Speech=window.SpeechRecognition || window.webkitSpeechRecognition;
    const row=uiActions.node('div',null,'voice-entry');
    const button=uiActions.node('button','Dictate','btn quiet');
    const note=uiActions.node('span');
    note.setAttribute('role','status');
    row.append(button,note);
    input.after(row);
    const unsupported='Local dictation unavailable. Type the condition or use keyboard dictation.';
    if(!window.isSecureContext || !Speech?.available || !('processLocally' in Speech.prototype)){
        button.hidden=true;i18n.text(note,unsupported);return;
    }
    button.onclick=async()=>{
        if(button.getAttribute('aria-pressed')==='true'){stopDictation?.();return;}
        stopDictation?.();
        const mic=new Speech();
        mic.processLocally=true;
        mic.lang={ja:'ja-JP',en:'en-US',ko:'ko-KR'}[i18n.language]||'zh-TW';
        let active=true;
        const finish=(message='')=>{
            if(!active)return;
            active=false;stopDictation=null;
            button.setAttribute('aria-pressed','false');
            i18n.text(button,'Dictate');i18n.text(note,message);
            input.removeEventListener('input',cancel);
        };
        const cancel=()=>{finish();mic.abort();};
        stopDictation=cancel;
        input.addEventListener('input',cancel);
        button.setAttribute('aria-pressed','true');
        i18n.text(button,'Stop');i18n.text(note,'Loading…');
        mic.onerror=()=>finish(unsupported);
        mic.onend=()=>finish();
        mic.onresult=e=>{
            if(!active || !input.offsetHeight)return;
            const words=e.results[0][0].transcript.trim();
            if(!words)return;
            finish();
            if(input.selectionStart===input.selectionEnd)input.value=words;
            else input.setRangeText(words,input.selectionStart,input.selectionEnd,'end');
            input.value=input.value.slice(0,input.maxLength);
            input.dispatchEvent(new Event('input',{bubbles:true}));
            input.focus({preventScroll:true});
        };
        try{
            const result=await Speech.available({langs:[mic.lang],processLocally:true});
            if(!active)return;
            if(result!=='available')return finish(unsupported);
            mic.start();i18n.text(note,'Listening on this device…');
        }catch{finish(unsupported);}
    };
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopDictation?.();});
document.addEventListener('change',e=>{if(e.target.matches('#decision-mode,[name=analysis-category],#engine-model,#engine-select'))stopDictation?.();});
