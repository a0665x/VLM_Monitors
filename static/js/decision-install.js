// A host job belongs to the machine. Switching modes and closing settings only
// change the editor, never the job or the active analysis profile.
function decisionInstaller({name, onReady, use, onChange}) {
    const url='/api/settings/decision-install';
    const el=id=>document.getElementById(id), t=key=>i18n.t(key);
    const box=el('decision-job'), install=el('decision-install'), progress=el('job-progress');
    const action=el('job-action'), dismiss=el('job-dismiss');
    const models={smolvlm:'smolvlm',laya:'laya',parallel_decision:'qwen',siglip2:'siglip2',ollama_laya:'ollama_laya'};
    const stages={checking:'Checking local files…',dependencies:'Setting up the classifier…',
        files:'Preparing model files…',verifying:'Verifying model files…',starting:'Starting the classifier…',
        ready:'Model ready',failed:'Installation failed',unavailable:'Cannot reach the local installer',
        offline:'Cannot check installation progress',pending:'Checking model availability…'};
    let job={}, timer, generation=0, submitting=false, dismissed, selected, locked=false;
    const mode=()=>Object.keys(models).find(key=>models[key]===job.model);
    const running=()=>['running','pending','offline'].includes(job.state);
    function paint(){
        const busy=running();
        install.hidden=!selected || (job.model===models[selected] && !box.hidden);
        install.disabled=submitting || busy || locked;
        if(box.hidden)return;
        const label=stages[job.state==='running'?job.phase:job.state];
        el('job-name').textContent=name(mode());
        const phase=t(label || stages.checking);
        if(el('job-phase').textContent!==phase)el('job-phase').textContent=phase;
        progress.hidden=!busy || job.state==='offline';
        if(job.total>0){
            progress.max=job.total;
            progress.value=job.completed;
        }else progress.removeAttribute('value');
        const detail=el('job-detail');
        let message;
        if(job.state==='unavailable')message='Run ./run.sh up on the host, then retry.';
        else if(job.state==='offline')message='Reconnecting to the host…';
        else if(job.state==='failed')message='Check the host connection, disk space and classifier service, then retry.';
        else if(job.state==='ready')message='Your current mode stays active until you switch.';
        else message='You can test other modes while this runs.';
        const count=job.total?t('{done} of {total} files').replace('{done}',job.completed).replace('{total}',job.total)+' · ':'';
        detail.textContent=count+(job.bytes?(job.bytes/1048576).toFixed(1)+' MB · ':'')+t(message);
        action.hidden=busy;
        action.disabled=locked || submitting;
        action.textContent=t(job.state==='ready'?'Use this model':'Retry');
        dismiss.hidden=busy;
        dismiss.textContent=t('Close');
        box.classList.toggle('warning',!busy && job.state!=='ready');
    }
    function update(choice,disabled){
        selected=Object.hasOwn(models,choice)?choice:null;
        locked=disabled;
        paint();
    }
    async function sync(model){
        if(submitting)return;
        clearTimeout(timer);
        const ticket=++generation;
        if(model){
            submitting=true;
            dismissed=null;
            job={model,state:'running',phase:'checking'};
            box.hidden=false;
            onChange();
        }
        try{
            const r=await fetch(url,{signal:AbortSignal.timeout(8000),cache:'no-store',
                ...(model?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model})}:{})});
            const data=await r.json();
            if(ticket!==generation)return;
            if(!r.ok && !data.busy)throw Error();
            if(data.state==='idle'){
                if(running())job={model:job.model,state:'failed'};
                else {box.hidden=true;job={};return;}
            }else job=data;
            if(!mode()){box.hidden=true;return;}
            if(running())dismissed=null;
            box.hidden=dismissed===job.model;
            if(job.state==='ready' && !box.hidden){
                const installed=mode();
                job.state='pending';
                paint();
                const ready=await onReady(installed).catch(()=>false);
                if(ticket===generation)job.state=ready?'ready':'failed';
            }
        }catch{
            if(ticket!==generation || !job.model)return;
            job={model:job.model,state:model?'unavailable':'offline'};
            box.hidden=false;
        }finally{
            if(ticket===generation){
                submitting=false;
                onChange();
                if(running())timer=setTimeout(()=>sync(),job.state==='offline'?4000:1100);
            }
        }
    }
    install.onclick=()=>{if(selected)sync(models[selected]);};
    action.onclick=()=>{
        if(job.state==='ready'){
            const value=mode();
            dismiss.click();
            use(value);
        }else sync(job.model);
    };
    dismiss.onclick=()=>{dismissed=job.model;box.hidden=true;paint();el('decision-mode').focus();};
    document.addEventListener('language-changed',paint);
    return {update, sync, installing:value=>running() && mode()===value};
}
