// Choosing "Add model…" is a UI action. Only an installed model can change the profile.
const ollamaInstall=(()=>{
    const el=id=>document.getElementById(id), t=key=>i18n.t(key);
    const box=el('install-ollama'), input=el('install-model'), picker=el('engine-model');
    const start=el('install-start'), use=el('install-use'), refresh=el('install-refresh');
    const message=el('install-status'), progress=el('install-progress');
    const action='@add-ollama';
    let job={}, expanded=false, pending=false, timer, error='', backend='';
    function modelName(){
        const name=input.value.trim().replace(/^ollama\s+(?:run|pull)\s+/i,'');
        if(!/^(?:[a-z0-9][\w-]*\/)?[a-z0-9][\w.-]*(?::[a-z0-9][\w.-]*)?$/i.test(name) ||
            name.length>160 || name.includes('..') ||
            /(^|[:/_-])cloud($|[:/_-])/i.test(name))return '';
        return name.includes(':')?name:name+':latest';
    }
    function matching(name){
        return Array.from(picker.options).find(o=>name && o.value.toLowerCase()===name.toLowerCase())?.value;
    }
    function render(){
        const pulling=job.state==='pulling', locked=pending || pulling;
        box.hidden=backend!=='ollama' || (!expanded && !pulling);
        if(box.hidden)return;
        const name=modelName(), current=matching(name), invalid=!!input.value.trim() && !name;
        const same=name===job.model, scanning=picker.getAttribute('aria-busy')==='true';
        const failed=same && !current && !scanning && ({
            failed:'Download failed. Check Ollama and available disk space.',
            update_required:'This model requires a newer version of Ollama.',
            not_found:'Model not found. Check the name and size on Ollama.',
            no_space:'Not enough space on the host. Free up space and retry.',
            installed:'Downloaded but unavailable for local vision. Check the model or refresh the list.'
        })[job.state];
        el('install-guide').hidden=pulling;
        input.disabled=locked;
        input.setAttribute('aria-invalid',String(invalid));
        start.hidden=pulling || !!current || !!error;
        uiActions.busy(start,pending,scanning || !name);
        use.hidden=!current || current===picker.value || locked;
        refresh.hidden=locked || !(failed || error);
        el('install-close').hidden=pulling;
        progress.hidden=!pulling;
        const percent=job.percent;
        if(pulling && percent!=null)progress.value=percent;
        else progress.removeAttribute('value');
        message.classList.toggle('warning',!!(error || invalid || failed) && !locked);
        if(pulling)message.textContent=t('Downloading')+' · '+job.model+
            (percent==null?'':' · '+t('Current layer')+' '+percent+'%');
        else if(pending)message.textContent=t('Loading…');
        else if(error)message.textContent=t(error);
        else if(invalid)message.textContent=t('Enter a local Ollama model name, for example molmo3:4b.');
        else if(current)message.textContent=t('Installed')+' · '+current;
        else message.textContent=failed?t(failed):'';
    }
    async function sync(operation='status'){
        if(pending)return;
        const name=modelName();
        if(operation==='start' && (!name || start.disabled || start.hidden))return;
        clearTimeout(timer);
        pending=true;error='';
        render();
        const url='/api/settings/ollama/install';
        try{
            let next;
            if(operation==='start'){
                const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
                    body:JSON.stringify({model:name})});
                if(response.status===409)next=await uiActions.read(url);
                else{
                    next=await response.json();
                    if(!response.ok)throw Error(next.error || 'Request failed');
                }
            }else next=await uiActions.read(url);
            const tracked=job.state==='pulling' || operation==='start' || next.state==='pulling';
            job=next;
            if(tracked){
                input.value=job.model;
                expanded=true;
            }
            if(operation==='refresh' || (tracked && job.state==='installed'))
                await analysisProfile.refreshModels(job.model || name);
        }catch(e){
            error=e instanceof TypeError?'Cannot connect to host.':e.message;
            if(job.state==='pulling')job={};
        }finally{
            pending=false;
            render();
            if(job.state==='pulling')timer=setTimeout(sync,1500);
        }
    }
    function engine(value){
        backend=value;
        render();
        if(value==='ollama' && job.state!=='pulling')sync();
    }
    async function open(){
        expanded=true;
        render();
        if(job.state!=='pulling')await sync();
        if(!box.hidden && !input.disabled){input.focus();input.select();}
    }
    function close(){
        expanded=false;
        render();
    }
    input.oninput=()=>{error='';render();};
    input.onkeydown=e=>{
        if(e.key==='Enter' && !e.isComposing){e.preventDefault();start.click();}
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();picker.focus();}
    };
    start.onclick=()=>sync('start');
    refresh.onclick=()=>sync('refresh');
    el('install-close').onclick=()=>{close();picker.focus();};
    use.onclick=()=>{
        const name=matching(modelName());
        if(!name || picker.disabled || backend!=='ollama')return;
        picker.value=name;
        picker.dispatchEvent(new Event('change'));
        picker.focus();
    };
    document.addEventListener('vision-models-changed',render);
    document.addEventListener('language-changed',render);
    return {action,open,close,engine};
})();
