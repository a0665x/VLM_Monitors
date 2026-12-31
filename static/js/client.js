'use strict';
const el = id => document.getElementById(id);
let sources = [], watching = '', playerKey = '', stopPlayer;
let canSelect = false, currentTab = 'watch', selectedAI = '';
const gallery = new Map();
let descriptions = {};
let defaultName;
let focusLight = '';
// The viewer receives the focused result only. Never infer an alarm from a score.
function updateFocusLight(status, mediaReady) {
    const active = mediaReady && status.auto_analyze && !status.last_inference_error;
    const triggers = status.decision_result?.triggers || {};
    const alarm = status.mode !== 'describe' && Object.values(triggers).some(result=>result.active);
    focusLight = !active ? '' : alarm ? 'alert' : status.last_inference_at ? 'detecting' : 'starting';
}
function showCaption(container,id) {
    const frame=container.querySelector('.gallery-picture') || container;
    const light=id===selectedAI && container.querySelector('video') ? focusLight : '';
    if(frame.dataset.aiLight!==light)frame.dataset.aiLight=light;
    if(light && !frame.querySelector('.vision-trace')){
        const trace=document.createElement('span');
        trace.className='vision-trace';
        trace.setAttribute('aria-hidden','true');
        frame.append(trace);
    }
    if(!light)frame.querySelector('.vision-trace')?.remove();
    const text=descriptions[id];
    let badge=frame.querySelector('.detection-badge');
    if (light && !text) {
        if (!badge) {
            badge=document.createElement('span');
            badge.className='detection-badge';
            badge.dataset.noI18n='';
            frame.append(badge);
        }
        badge.textContent=t(light==='alert'?'Triggered':light==='starting'?'Waiting for a result':'Detecting');
    } else badge?.remove();
    let caption=container.querySelector('.description-caption');
    if(!text || !container.querySelector('video')) { caption?.remove(); return; }
    if(!caption) {
        caption=document.createElement('div');
        caption.className='description-caption';
        caption.dataset.noI18n='';
        container.append(caption);
    }
    if(caption.textContent!==text)caption.textContent=text;
}
const t = key => i18n.t(key);
let deviceId;
try {
    deviceId = localStorage.getItem('vlm-camera-client-id');
    if (!/^phone-[a-f0-9-]{36}$/.test(deviceId || '')) { deviceId = 'phone-' + crypto.randomUUID(); localStorage.setItem('vlm-camera-client-id', deviceId); }
    defaultName=i18n.t('手機相機')+' '+deviceId.slice(-4);
    el('client-camera-name').value = localStorage.getItem('vlm-camera-client-name') || defaultName;
} catch { deviceId = 'phone-' + crypto.randomUUID(); el('client-camera-name').value = i18n.t('手機相機'); }
// Independent tabs must not overwrite each other's camera publisher.
deviceId += '-' + crypto.randomUUID().slice(0,8);
function changeTab(name) {
    currentTab = name;
    syncScoreStream();
    for (const tab of ['watch','publish']) {
        el(tab+'-tab').setAttribute('aria-selected', String(tab===name));
        el(tab+'-tab').tabIndex = tab===name ? 0 : -1;
        el(tab+'-panel').hidden = tab!==name;
    }
    renderGallery();
    renderPlayer();
}
document.querySelector('[role=tablist]').addEventListener('keydown', event=>{
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const tab = event.key === 'Home' ? 'watch' : event.key === 'End' ? 'publish' :
        currentTab === 'watch' ? 'publish' : 'watch';
    changeTab(tab);
    el(tab+'-tab').focus();
});
for (const name of ['watch','publish']) el(name+'-tab').addEventListener('click',()=>changeTab(name));
el('help-toggle').addEventListener('click',()=>{el('connection-guide').hidden=!el('connection-guide').hidden;el('help-toggle').setAttribute('aria-expanded',String(!el('connection-guide').hidden));});
el('check-connection').addEventListener('click',()=>{
    if(!navigator.onLine)return showDisconnected();
    // A tap joins any pending poll. Only an explicit retry locks the button.
    uiActions.busy(el('check-connection'),true);
    refresh();
});
function renderPlayer() {
    const expanded = el('focused-view').open && currentTab === 'watch';
    const source = sources.find(s=>s.id===watching);
    const mode = el('playback').value;
    const key = expanded && source ? [source.id,mode,source.ready].join(':') : '';
    if (key === playerKey) return showCaption(el('viewer'),watching);
    playerKey = key;
    stopPlayer?.();
    stopPlayer = null;
    el('viewer').replaceChildren();
    el('viewer').dataset.aiLight='';
    if (!key) return;
    el('view-title').textContent = i18n.sourceLabel(source);
    if (source.ready === false) {
        const p=document.createElement('p');
        i18n.text(p, '這台相機尚未提供影像');
        el('viewer').append(p);
        i18n.text(el('view-hint'),'請在提供影像的裝置上開始分享，並保持頁面開啟。');
        return;
    }
    const video=document.createElement('video');
    el('viewer').append(video);
    showCaption(el('viewer'),watching);
    stopPlayer=livePlayer.mount(video,source,{mode,onStatus(protocol,message){
        i18n.text(el('view-hint'),message || (protocol==='HLS'
            ? '正在播放 · HLS 相容模式可能有數秒延遲' : '正在播放 · WebRTC 即時影像'));
    }});
}

function focusSource(id) {
    watching=id;
    el('focused-view').open=true;
    renderSources(selectedAI);
    renderGallery();
    renderPlayer();
    el('focused-view').scrollIntoView({block:'start'});
}

function clearGallery() {
    for (const card of gallery.values()) {
        card.stop?.();
        card.remove();
    }
    gallery.clear();
}

function renderGallery() {
    const container=el('client-gallery');
    // The enlarged player replaces thumbnail subscriptions to avoid duplicate streams.
    const active = currentTab==='watch' && !el('focused-view').open;
    container.hidden = !active;
    if (!active) return clearGallery();
    for (const [id,card] of gallery) {
        if (!sources.some(source=>source.id===id)) {
            card.stop?.();
            card.remove();
            gallery.delete(id);
        }
    }
    for (const source of sources) {
        let card=gallery.get(source.id);
        if (!card || card.ready !== source.ready) {
            const prior=card;
            prior?.stop?.();
            card=document.createElement('article');
            card.className='gallery-card';
            card.ready=source.ready;
            if (prior) prior.replaceWith(card);
            else container.append(card);
            gallery.set(source.id,card);
            if (source.ready!==false) {
                const video=document.createElement('video');
                const frame=document.createElement('div');
                frame.className='gallery-picture';
                frame.append(video);
                card.append(frame);
                frame.onclick=()=>focusSource(source.id);
                card.stop=livePlayer.mount(video,source,{controls:false});
            } else {
                const p=document.createElement('p');
                i18n.text(p,'尚未分享影像');
                card.append(p);
            }
            const button=document.createElement('button');
            button.dataset.noI18n='';
            button.onclick=()=>focusSource(source.id);
            card.append(button);
        }
        const title=i18n.sourceLabel(source);
        const button=card.querySelector('button');
        button.disabled=source.ready===false;
        uiActions.reason(button,button.disabled?uiActions.offline:'');
        const label=title+' · '+t(source.ready===false?'等待分享':'放大觀看');
        if(button.textContent!==label)button.textContent=label;
        const video=card.querySelector('video');
        if(video) video.title=title;
        showCaption(card,source.id);
    }
}
el('focused-view').addEventListener('toggle',()=>{renderGallery();renderPlayer();});
let selectingAI=false;
function renderSources(selected) {
    const blocked=selected===watching || !sources.find(s=>s.id===watching)?.ready;
    uiActions.busy(el('select-ai'),selectingAI,blocked);
    uiActions.reason(el('select-ai'),!blocked?'':selected===watching?'This camera is already selected.':uiActions.offline);
    // A contact can span a poll. Replacing the pressed button loses the click.
    const list=el('client-sources');
    const choices=new Map(Array.from(list.children,b=>[b.dataset.sourceId,b]));
    for(const source of sources){
        let button=choices.get(source.id);
        if(!button){
            button=document.createElement('button');
            button.className='source-choice';
            button.dataset.sourceId=source.id;
            const title=document.createElement('strong');
            title.dataset.noI18n='';
            button.append(title, document.createElement('small'));
            button.onclick=()=>{
                watching=source.id;
                renderSources(selectedAI);
                renderPlayer();
            };
            list.append(button);
        }
        choices.delete(source.id);
        button.setAttribute('aria-pressed',String(source.id===watching));
        const title=i18n.sourceLabel(source);
        const detail=t(source.ready===true?'影像在線':source.ready===false?'等待影像':'狀態待確認')+
            (source.id===selected?' · '+t('AI 來源'):'');
        if(button.firstChild.textContent!==title)button.firstChild.textContent=title;
        if(button.lastChild.textContent!==detail)button.lastChild.textContent=detail;
    }
    for(const button of choices.values())button.remove();
    el('source-count').textContent=sources.filter(s=>s.ready).length+' · '+t('影像在線');
    el('select-ai').hidden=!canSelect;

}
let refreshing=false, cloudMonitoring=false, cameraVersion=0;
// Keep slow camera discovery separate from the expanded viewer's live scores.
const aiDetails=document.querySelector('.optional-ai');
let scoreSocket, liveScores;
function syncScoreStream(){
    if(document.hidden || currentTab!=='watch' || !aiDetails.open || !navigator.onLine){
        scoreSocket?.disconnect();
        liveScores=null;
        return;
    }
    if(typeof io!=='function')return;
    if(!scoreSocket){
        scoreSocket=io({autoConnect:false});
        scoreSocket.on('connect',()=>scoreSocket.emit('request_status'));
        scoreSocket.on('disconnect',()=>{liveScores=null;});
        scoreSocket.on('status_update',data=>{
            if(!scoreSocket.connected || !data.decision_settings)return;
            if(liveScores && data.timestamp<liveScores.timestamp)return;
            liveScores=data;
            if(data.source_id!==selectedAI){
                refresh();
                return;
            }
            document.dispatchEvent(new CustomEvent('monitor-status',{detail:data}));
        });
    }
    scoreSocket.connect();
}
aiDetails.addEventListener('toggle',syncScoreStream);
document.addEventListener('visibilitychange',syncScoreStream);
for(const name of ['online','offline'])window.addEventListener(name,syncScoreStream);
window.addEventListener('pagehide',()=>scoreSocket?.disconnect());
function showDisconnected(){
    descriptions={};
    focusLight='';
    for (const frame of document.querySelectorAll('[data-ai-light]')) {
        frame.dataset.aiLight='';
        frame.querySelector('.detection-badge')?.remove();
    }
    i18n.text(el('ai-status'),'Disconnected');
    document.querySelectorAll('.description-caption').forEach(node=>node.remove());
    i18n.text(el('connection-status'),'無法連到主機 · 請確認 Tailscale 與主機服務');
    el('connection-status').classList.add('error');
}
async function refresh(){
    if(!navigator.onLine)return showDisconnected();
    if(refreshing)return;
    refreshing=true;
    const version=cameraVersion;
    if(!checkedSession)checkSession();
    try {
        const data=await cameraService.cameras();
        if(version!==cameraVersion)return;
        if(!navigator.onLine)return showDisconnected();
        sources=data.sources;
        selectedAI=data.selected_source_id;
        i18n.text(el('connection-status'),data.media_ready?'Connected to host':'Video service unavailable. Retrying…');
        el('connection-status').classList.toggle('error',!data.media_ready);
        if(!watching || !sources.some(s=>s.id===watching)) watching=sources.find(s=>s.ready)?.id || sources[0]?.id || '';
        el('network-engine').textContent=data.model;
        const selected=sources.find(s=>s.id===selectedAI);
        const status=data.analysis;
        updateFocusLight(status,data.media_ready);
        descriptions=status.mode==='describe' ? status.descriptions || {} : {};
        cloudMonitoring=status.auto_analyze && status.decision_settings?.mode==='jev';
        i18n.text(el('ai-status'),()=>t('AI source')+' · '+(selected?i18n.sourceLabel(selected):t('未選擇'))+' · '+t(focusLight==='alert'?'Triggered':status.auto_analyze?'持續監控中':'已暫停'));
        renderSources(selectedAI);
        renderGallery();
        renderPlayer();
        i18n.text(el('client-result'),()=>status.analysis_running?t('主機正在分析…'):
            status.last_inference_error || (status.decision_result ? t('Scores ready') : status.last_inference_text) || t('主機尚未產生分析結果。'));
        // A request in flight must not roll a newer socket sample back.
        const pushed=liveScores?.source_id===selectedAI && liveScores.analysis_epoch>=status.analysis_epoch;
        document.dispatchEvent(new CustomEvent('monitor-status',{detail:pushed?liveScores:status}));
    } catch {
        showDisconnected();
    } finally {
        refreshing=false;
        uiActions.busy(el('check-connection'),false);
        if(version!==cameraVersion)refresh();
    }
}
async function changeAI(id){
    if(cloudMonitoring && selectedAI!==id && !await uiActions.ask('Switch camera',
        'Switching cameras pauses Jev. Start monitoring again to confirm the new cameras.', 'Switch camera'))return false;
    await cameraService.select(id);
    return true;
}
el('playback').addEventListener('change',renderPlayer);
async function selectCamera(id, phone=false){
    if(selectingAI)return;
    selectingAI=true;
    uiActions.busy(el('analyze-phone'),true);
    renderSources(selectedAI);
    try {
        if(!await changeAI(id))return;
        selectedAI=id;
        cameraVersion++;
        if(phone)i18n.text(el('publish-message'),'Camera selected. Start analysis from the host dashboard.');
        await refresh();
    } catch(error) {
        uiActions.notice(error.message);
    } finally {
        selectingAI=false;
        uiActions.busy(el('analyze-phone'),false);
        renderSources(selectedAI);
    }
}
el('select-ai').addEventListener('click',()=>selectCamera(watching));
const publisher = new CameraPublisher({
    service:cameraService, sourceId:deviceId, onChange:publicationChanged, onEnd:stopPublishing
});
function showSharing(message) {
    el('sharing-banner').hidden=false;
    i18n.text(el('sharing-state'),message);
    el('sharing-detail').textContent=publisher.stream
        ? [el('client-camera-name').value,t(publisher.stream.getAudioTracks().length?'Mic on':'Mic off')].filter(Boolean).join(' · ')
        : '';
}
function publicationChanged(phase) {
    const messages={
        permission:['Waiting for permission…','請允許瀏覽器使用相機…'],
        connecting:['Connecting camera…','鏡頭已開啟，正在建立私人 WebRTC 連線…'],
        live:['Sharing via WebRTC','正在分享 · 其他手機已可在相機清單選擇這台裝置'],
        reconnecting:['Reconnecting camera…','影像連線中斷，正在重試。請檢查 Tailscale；'],
        'registration-error':['Connecting camera…','影像已連接，但來源登記失敗，請停止後重試。']
    };
    const [title,message]=messages[phase];
    showSharing(title);
    i18n.text(el('publish-message'),message);
    el('analyze-phone').hidden=phase!=='live' || !canSelect;
    if(phase==='connecting'){
        el('client-preview').srcObject=publisher.stream;
        el('client-preview').hidden=false;
        el('start-publishing').hidden=true;
        el('publish-options').hidden=true;
        try{localStorage.setItem('vlm-camera-client-name',el('client-camera-name').value);}catch{}
    }
    if(phase==='live')refresh();
}
async function stopPublishing(){
    const closing=publisher.stop();
    uiActions.busy(el('start-publishing'),true);
    el('sharing-banner').hidden=true;
    el('analyze-phone').hidden=true;
    el('client-preview').srcObject=null;
    el('client-preview').hidden=true;
    el('start-publishing').hidden=false;
    el('publish-options').hidden=false;
    for(const id of ['client-camera-name','client-facing','client-microphone'])el(id).disabled=false;
    i18n.text(el('publish-message'),'已停止分享，鏡頭與麥克風已關閉。');
    await closing;
    uiActions.busy(el('start-publishing'),false);
    refresh();
}
el('start-publishing').addEventListener('click',async()=>{
    uiActions.busy(el('start-publishing'),true);
    for(const id of ['client-camera-name','client-facing','client-microphone'])el(id).disabled=true;
    try {
        await publisher.start({
            label:el('client-camera-name').value.trim() || t('手機相機'),
            facingMode:el('client-facing').value, microphone:el('client-microphone').checked
        });
    } catch(error) {
        await stopPublishing();
        const problem=error.name==='NotAllowedError'?'相機權限未允許。請在瀏覽器設定允許相機，再按開始。':error.message;
        i18n.text(el('publish-message'),problem);
        uiActions.notice(problem);
    }
});
el('analyze-phone').addEventListener('click',()=>selectCamera(deviceId,true));
el('stop-publishing').addEventListener('click',stopPublishing);
function closeClient(leaving){
    clearGallery();
    stopPlayer?.();
    return publisher.stop({leaving});
}
document.addEventListener('click',async event=>{
    const link=event.target.closest('a[href]');
    if(!publisher.live || !link || link.target==='_blank' || event.ctrlKey || event.metaKey || event.shiftKey)return;
    event.preventDefault();
    if(!await uiActions.ask('Stop camera sharing?', 'Leaving this page stops sharing this camera.', 'Stop and leave'))return;
    await stopPublishing();
    location.assign(link.href);
});
window.addEventListener('pagehide',()=>closeClient(true));
window.addEventListener('before-sign-out',event=>event.detail.waitFor(closeClient(false)));
document.addEventListener('visibilitychange',()=>{
    if(!publisher.live)return;
    if(!document.hidden)publisher.keepAwake();
    i18n.text(el('publish-message'),document.hidden
        ?'頁面已移到背景，手機可能暫停相機。回到前景後請確認其他装置仍可觀看。'
        :'正在分享 · 其他手機已可在相機清單選擇這台裝置');
});
if(new URLSearchParams(location.search).get('mode')==='publish')changeTab('publish');
let checkingSession=false, checkedSession=false;
async function checkSession(){
    if(checkingSession)return;
    checkingSession=true;
    try{
        const session=await cameraService.session();
        canSelect=session.can_select_ai;
        checkedSession=true;
        el('host-select-note').hidden=canSelect;
        el('client-sources').hidden=!canSelect;
        el('ai-select-help').hidden=!canSelect;
        if(publisher.live)el('analyze-phone').hidden=!canSelect;
        renderSources(selectedAI);
    } catch {
        checkedSession=false; // Retry capability discovery with the next camera poll.
    } finally { checkingSession=false; }
}
refresh();
window.addEventListener('offline',showDisconnected);
window.addEventListener('online',refresh);
setInterval(()=>{if(!document.hidden)refresh();},4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
document.addEventListener('language-changed',()=>{
    if(defaultName && el('client-camera-name').value===defaultName && !publisher.live){
        defaultName=t('手機相機')+' '+deviceId.slice(-4);
        el('client-camera-name').value=defaultName;
    }
    if(publisher.live)showSharing('Sharing via WebRTC');
    const selected=sources.find(s=>s.id===watching);
    if(selected)el('view-title').textContent=i18n.sourceLabel(selected);
    renderGallery();
    renderSources(selectedAI);
    refresh();
});
