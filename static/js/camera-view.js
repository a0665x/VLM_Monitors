/* Tab-local view. A click never selects a host decoder or grants cloud access. */
const cameraView = (() => {
    const t=key=>i18n.t(key);
    const routed=()=>!!state.hostStatus?.camera_modes;
    const mode=id=>routed() ? (Object.hasOwn(state.hostStatus.camera_modes,id)?state.hostStatus.camera_modes[id]:'cv')
        : scenePreview.selected ? 'cv' : state.decisionMode;
    const category=value=>['cv','off'].includes(value)?value:analysisProfile.category(value);
    const target=()=>routed()?{source_id:state.selectedSourceId,camera_revision:state.hostStatus.camera_revision}:{};
    const settingsURL=()=>'/api/settings/decisions'+(routed()?'?source_id='+encodeURIComponent(state.selectedSourceId):'');
    const label=id=>{
        const source=state.sources.find(s=>s.id===id);
        return source ? i18n.sourceLabel(source) : id;
    };
    let pending='', lastResult, lastArrival=0;

    function project(data) {
        const id=state.selectedSourceId;
        if(!routed() && id===data.source_id)return data;
        const primary=id===data.source_id, selected=mode(id);
        const online=state.sources.find(s=>s.id===id)?.status!=='offline';
        const current=online && data.source_results?.[id];
        const result=current?.mode===selected?current:null;
        const decision=result?.decision || (primary && online && !result?.error &&
            data.decision_result?.source_id===id ? data.decision_result : null);
        const text=result?.description || result?.explanation || '';
        const neural=!['cv','off'].includes(selected);
        return {...data,source_id:id,source_label:label(id),
            decision_settings:{...data.decision_settings,mode:selected},decision_result:decision,
            active_model:decision?.vision_model || (primary?data.active_model:data.scoring_model),
            last_inference_model:result?.model || '',last_inference_at:result?.completed_at || '',
            last_inference_latency_ms:result?.latency_ms ?? 0,
            last_inference_error:result?.error || (primary && neural?data.last_inference_error:''),
            analysis_running:neural && online && data.analysis_running,
            last_inference_text:text,explanation:text,streaming_inference_text:primary?data.streaming_inference_text:'',
            risk:!!result?.risk || (primary && data.sound_risk),score:result?.score || 0,
            sound_risk:primary && data.sound_risk};
    }

    function sync() {
        if(!routed())return;
        const selected=mode(state.selectedSourceId);
        document.body.classList.toggle('camera-off',selected==='off');
        const preview=selected==='cv' && !(document.body.dataset.page==='settings' && analysisProfile.selectingModel);
        if(scenePreview.selected!==preview)scenePreview.select(preview);
        const needed=state.autoAnalysis && state.sources.some(s=>mode(s.id)==='cv');
        if(needed && !scenePreview.running)scenePreview.start();
        if(!needed && scenePreview.running)scenePreview.stop();
        for(const [id,tile] of tiles)if(mode(id)!=='cv')scenePreview.release(tile);
    }

    function refresh() {
        if(state.hostStatus)updateRiskStatus(state.hostStatus,true);
        else updateSourceTileStates();
    }

    async function focus(id) {
        if(id===state.selectedSourceId)return true;
        if(!state.sources.some(s=>s.id===id))return false;
        stopDictation?.();
        if(state.decisionMode==='direct' && !await flushMonitorPrompt())return false;
        if(window.flushDecisionEdits && !await window.flushDecisionEdits())return false;
        if(state.decisionMode==='describe' && !await window.flushDescription())return false;
        if(document.body.dataset.page==='settings')await analysisProfile.leave();
        state.selectedSourceId=id;
        state.inferenceOverlayText='';
        refresh();
        if(document.body.dataset.page==='settings')analysisProfile.open();
        return true;
    }

    async function assign(id,value) {
        if(pending || !routed())return false;
        const body={category:value,source_id:id,camera_revision:state.hostStatus.camera_revision};
        pending=id;
        updateSourceTileStates();
        try{
            const response=await fetch('/api/settings/camera-mode',{method:'POST',
                headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
            const data=await response.json();
            if(!response.ok){
                if(response.status===503 && ['vlm','jev'].includes(value)){
                    if(await uiActions.ask('Set up this camera?',data.error,'Settings') && await focus(id)){
                        await navigateHost('settings',value==='vlm'?'direct':'smolvlm');
                    }
                }else await uiActions.notice(data.error || 'Request failed');
                await loadStatus();
                return false;
            }
            updateRiskStatus(data.status);
            return true;
        }catch{
            await uiActions.notice('Cannot connect to host.');
            await loadStatus();
            return false;
        }finally{pending='';updateSourceTileStates();}
    }

    function bind(tile,id) {
        const select=tile.querySelector('.source-mode');
        for(const value of ['cv','vlm','jev','off'])select.add(new Option(value.toUpperCase(),value));
        select.onchange=async()=>{
            const value=select.value;
            if(await focus(id))await assign(id,value);
            updateSourceTileStates();
        };
        tile.addEventListener('click',event=>{
            if(!event.target.closest('select,option,a,input,button:not(.source-monitor-button)'))focus(id);
        });
    }

    function controls(tile,id,selected) {
        const select=tile.querySelector('.source-mode');
        select.hidden=!routed();
        select.disabled=!!pending || !!state.switching;
        select.setAttribute('aria-busy',String(pending===id));
        select.setAttribute('aria-label',t('Detection mode')+' · '+label(id));
        if(!pending || pending!==id)select.value=category(mode(id));
        const off=select.options[3];
        if(off.textContent!==t('Off'))off.textContent=t('Off');
        const button=tile.querySelector('.source-monitor-button');
        button.setAttribute('aria-pressed',String(selected));
        button.setAttribute('aria-label',t(selected?'Focused':'Focus camera')+' · '+label(id));
        button.classList.toggle('active',selected);
        button.title=button.getAttribute('aria-label');
        if(!button.firstChild)button.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4m-6 0H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="3.25"/></svg>';
    }

    function metrics() {
        const id=state.selectedSourceId, result=state.results?.[id], current=mode(id);
        const key=[id,current,state.analysisEpoch,result?.completed_at,result?.timestamp].join('/');
        if(key!==lastResult){lastResult=key;lastArrival=Date.now();}
        const tile=tiles.get(id);
        const connected=state.connected || (state.receivedAt && Date.now()-state.receivedAt < 10000);
        const live=state.autoAnalysis && connected && tile?.activeStream && !state.analysisError &&
            !result?.error && result?.mode===current && Date.now()-lastArrival <
            Math.max(6000,state.waitMs+(result?.latency_ms||0)*2+2500);
        const fps=live && Number.isFinite(result.fps)?result.fps.toFixed(2):'—';
        const latency=live && Number.isFinite(result.latency_ms)?Math.round(result.latency_ms)+' ms':'—';
        const pair=live && result.decision?.camera_count===2;
        const text=fps+' FPS · '+t(pair?'Two-camera batch':'Inference')+' '+latency;
        for(const el of document.querySelectorAll('.camera-performance')){
            el.hidden=['cv','off'].includes(current);
            if(el.textContent!==text)el.textContent=text;
            el.title=t('Completed frames per second for this camera, including waits. Time is for the latest inference.');
        }
    }
    document.addEventListener('language-changed',()=>{updateSourceTileStates();});
    return {routed,mode,category,project,focus,sync,refresh,assign,bind,controls,metrics,target,settingsURL,label};
})();
