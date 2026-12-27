// ==================== Global State ====================
let socket = null;


// ==================== Utilities ====================
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

const state = {
    connected: false,
    autoAnalysis: false,
    soundDetection: false,
    currentRisk: false,
    analysisRunning: false,
    selectedSourceId: 'agx-local',
    selectedSourceLabel: 'Host camera',
    sources: [],
    decisionMode: null,
    loaded: false,
    inferenceOverlayEnabled: false,
    inferenceOverlayText: '',
    overlaySourceId: 'agx-local',
};

// ==================== Initialize ====================
document.addEventListener('DOMContentLoaded', () => {
    initializeWebSocket();
    initializeEventListeners();
    initializeAccordion();
    loadStatus();
    loadMetrics();
    loadSources();
    loadCurrentPrompt();
    loadPromptHistory();
    setInterval(() => {
        if (document.hidden) return;
        if (document.body.dataset.page !== 'connect') loadSources();
        if (!state.connected) { loadStatus(); loadMetrics(); }
    }, 5000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { loadStatus(); loadSources(); }
    });
});

// ==================== WebSocket ====================
function initializeWebSocket() {
    socket = io({
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 10
    });

    socket.on('connect', () => {
        console.log('WebSocket connected');
        state.connected = true;
        state.lastStatusStamp = '';
        updateConnectionStatus(true);
        socket.emit('request_status');
    });

    socket.on('disconnect', () => {
        console.log('WebSocket disconnected');
        state.connected = false;
        updateConnectionStatus(false);
        state.receivedAt = 0;
        updateSourceTileStates();
    });

    socket.on('status_update', (data) => {
        updateRiskStatus(data);
    });

    socket.on('sources_update', (data) => {
        loadSources();
    });

    socket.on('metrics_update', (data) => {
        updateSystemMetrics(data);
    });

    socket.on('inference_stream', (data) => {
        if (data.analysis_epoch!=null && data.analysis_epoch!==state.analysisEpoch) return;
        if (data.source_id && data.source_id!==state.selectedSourceId) return;
        if (!data.enabled && !state.inferenceOverlayEnabled) return;
        state.inferenceOverlayEnabled = !!data.enabled;
        state.overlaySourceId = data.source_id || state.selectedSourceId;
        state.inferenceOverlayText = data.text || '';
        updateSourceTileStates();
    });
}

function updateConnectionStatus(connected) {
    const statusDot = document.getElementById('ws-status');
    const statusText = document.getElementById('ws-status-text');

    if (connected) {
        statusDot.classList.add('connected');
        window.i18n.text(statusText, 'Connected');
    } else {
        statusDot.classList.remove('connected');
        window.i18n.text(statusText, 'Disconnected');
    }
}

// ==================== Video Player ====================
function updateStreamUrls() {
    const selected = state.sources.find(s => s.id === state.selectedSourceId);
    const available = state.sources.filter(s => s.ready === true).length;
    const label = document.getElementById('selected-source-label');
    const nextLabel = selected ? i18n.sourceLabel(selected) : i18n.t('Connecting camera…');
    if(label.textContent!==nextLabel)label.textContent=nextLabel;
    const status = document.getElementById('stream-status');
    const nextStatus = available + ' / ' + state.sources.length + ' ' + i18n.t('影像在線');
    if(status.textContent!==nextStatus)status.textContent=nextStatus;
    const usable = state.loaded && selected?.ready !== false && selected?.status === 'online';
    const auto = document.getElementById('monitor-toggle');
    if (auto) {
        const busy = !!(state.savingAuto || state.switching);
        const active=scenePreview.selected?scenePreview.running:state.autoAnalysis;
        auto.disabled = busy || (!usable && !active);
        auto.setAttribute('aria-checked', String(!!active));
        auto.setAttribute('aria-busy', String(busy));
        uiActions.reason(auto, busy ? 'Applying…' : auto.disabled ? uiActions.offline : '');
    }
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) {
        window.i18n.text(el, value);
    }
}

const tiles = new Map();
function releaseTile(tile) {
    scenePreview.release(tile);
    tile.stop?.();
    tile.remove();
    tiles.delete(tile.dataset.sourceId);
}

function renderSourceGrid() {
    const grid = document.getElementById('source-grid');
    const visible = document.body.dataset.page !== 'connect';
    for (const [id, tile] of tiles) {
        if (!visible || !state.sources.some(s => s.id === id)) releaseTile(tile);
    }
    if (!visible) return;
    grid.classList.toggle('single-camera', state.sources.length === 1);
    for (const source of state.sources) {
        const ready = source.ready === true || (source.ready == null && source.status === 'online');
        let tile = tiles.get(source.id);
        if (tile && tile.activeStream === ready) continue;
        const previous = tile;
        tile = document.createElement('article');
        tile.className = 'source-tile';
        tile.dataset.sourceId = source.id;
        tile.activeStream = ready;
        tile.innerHTML = `
          <div class="source-tile-header">
            <div class="source-tile-title" data-no-i18n></div>
            <span class="source-analysis" data-no-i18n></span>
            <button class="source-monitor-button"></button>
          </div>
          <div class="source-tile-stream">
            <span class="vision-trace" aria-hidden="true"></span>
            <span class="detection-badge" data-no-i18n></span>
            <div class="source-stream-overlay" data-no-i18n><div class="source-stream-overlay-text"></div></div>
          </div>`;
        const button = tile.querySelector('button');
        button.onclick = () => selectSource(source.id);
        const screen = tile.querySelector('.source-tile-stream');
        if (previous) {
            scenePreview.release(previous);
            previous.stop?.();
            previous.replaceWith(tile);
        } else grid.append(tile);
        tiles.set(source.id, tile);
        if (ready) {
            const video = document.createElement('video');
            video.className = 'source-video';
            screen.prepend(video);
            tile.stop = livePlayer.mount(video, source);
        } else {
            const hint = document.createElement('p');
            i18n.text(hint, source.is_local ? 'Check the USB camera. Retrying automatically.' : 'Waiting for this device to share video.');
            screen.append(hint);
        }
    }
    updateSourceTileStates();
}

async function selectSource(sourceId) {
    if (sourceId === state.selectedSourceId || state.selecting) return;
    if (state.decisionMode==='jev' && state.autoAnalysis && !await uiActions.ask(
        'Switch camera', 'Switching cameras pauses Jev. Start monitoring again to confirm the new cameras.', 'Switch camera')) return;
    state.selecting=true;
    updateSourceTileStates();
    try {
        const data = await cameraService.select(sourceId);
        if (data.status) updateRiskStatus(data.status);
        showToast('AI source updated');
    } catch (error) {
        uiActions.notice(error.message);
    } finally {state.selecting=false;updateSourceTileStates();}
}

// Use confirmed events on this camera, even while the next frame is being scored.
window.setProfileSwitching = switching => {
    if(state.switching === switching)return;
    state.switching=switching;
    updateSourceTileStates();
};
function detectionBadge(tile, summary, selected, waiting) {
    const now=Date.now(), t=key=>i18n.t(key);
    const focused=selected && state.analysisRunning;
    const key=state.analysisEpoch+'/'+state.autoAnalysis+'/'+summary?.timestamp;
    if(tile.resultKey!==key){
        tile.resultKey=key;
        tile.resultAt=now;
    }
    const stale=now-tile.resultAt > Math.max(6000, state.waitMs + (summary?.latency_ms||0)*2 + 2500);
    if(!tile.activeStream)return ['offline', ''];
    if(!state.loaded)return ['waiting',t('Loading…')];
    if(!navigator.onLine || !state.receivedAt || !state.connected && now-state.receivedAt>10000)return ['waiting',t('Disconnected')];
    if(scenePreview.selected)return scenePreview.badge(tile);
    if(!state.autoAnalysis)return ['idle',''];
    if(state.switching)return ['waiting',t('Switching…')];
    if(waiting)return ['waiting',t('Waiting for permission')];
    if(summary?.error || selected && state.analysisError)return ['waiting',t('分析失敗')];
    if(state.decisionMode!=='describe' && selected && state.soundRisk)return ['alert',t('Volume trigger')];
    const recent=summary && !stale;
    if(state.decisionMode!=='describe' && recent && summary.triggers?.length){
        const names=summary.triggers.map(id=>state.eventNames[id] || id);
        return ['alert',summary.verdict==='yes'?t('YES · Match'):t('Triggered')+' · '+names.join('、')];
    }
    if(!summary || stale)return ['waiting',t(focused?'正在分析':'Waiting for a result'),
        !summary && !stale ? 'starting' : ''];
    if(summary.verdict==='unknown')return ['waiting',t('Inconclusive')];
    return ['detecting',t(state.decisionMode==='describe'?'Describing':summary.verdict==='no'?'NO · Watching':'Detecting')];
}
function updateSourceTileStates() {
    for (const [id,tile] of tiles) {
        const source = state.sources.find(s => s.id === id);
        if (!source) continue;
        const label = i18n.sourceLabel(source);
        const title=tile.querySelector('.source-tile-title');
        if(title.textContent!==label)title.textContent=label;
        const summary=state.results?.[id], indicator=tile.querySelector('.source-analysis');
        const waiting=state.decisionMode==='jev' && !state.granted?.includes(id);
        const analyzing=state.autoAnalysis && tile.activeStream;
        const activity=!analyzing?'':waiting?i18n.t('Waiting for permission'):summary?.error?i18n.t('分析失敗'):
            summary?summary.latency_ms+' ms':i18n.t('正在分析');
        if(indicator.textContent!==activity)indicator.textContent=activity;

        const video = tile.querySelector('video');
        if (video) video.title = label;
        const selected = id === state.selectedSourceId;
        tile.classList.toggle('monitored', selected);
        const [phase,caption,warmup]=detectionBadge(tile,summary,selected,waiting);
        const light=warmup || (phase==='alert' || phase==='detecting' ? phase : '');
        const screen=tile.querySelector('.source-tile-stream');
        if(screen.dataset.aiLight!==light)screen.dataset.aiLight=light;
        const badge=tile.querySelector('.detection-badge');
        if(tile.dataset.detection!==phase)tile.dataset.detection=phase;
        if(badge.textContent!==caption)badge.textContent=caption;
        indicator.classList.toggle('triggered',phase==='alert');
        const button = tile.querySelector('button');
        button.disabled = !!state.selecting || !tile.activeStream || selected;
        uiActions.reason(button,!tile.activeStream ? uiActions.offline : selected ? 'This camera is already selected.' : '');
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('active', selected);
        i18n.text(button, state.autoAnalysis && state.sources.length>1
            ? (selected?'Focused':'Focus camera') : (selected?'AI source':'Use for AI analysis'));
        const overlay = tile.querySelector('.source-stream-overlay');
        const describing = !scenePreview.selected && state.decisionMode==='describe';
        const streaming = !scenePreview.selected && selected && state.inferenceOverlayEnabled && state.overlaySourceId===id;
        let text = streaming ? state.inferenceOverlayText : '';
        if (describing) {
            const ready=tile.activeStream && !state.switching && !summary?.error && !(selected && state.analysisError);
            const complete=summary?.description || (selected ? state.focusDescription : '');
            text=ready ? (text || complete || '') : '';
        }
        overlay.classList.toggle('description-caption',describing);
        overlay.classList.toggle('active',!!text);
        if(overlay.firstElementChild.textContent!==text)overlay.firstElementChild.textContent=text;
    }
    if(scenePreview.selected)scenePreview.readout();
    const focus=tiles.get(state.selectedSourceId);
    const indicator=document.getElementById('monitor-state');
    const phase=focus?.dataset.detection;
    indicator.dataset.detection=phase || 'idle';
    i18n.text(indicator,state.switching?'Switching…':phase==='alert'?'Triggered':
        phase==='waiting'?focus.querySelector('.detection-badge').textContent:
        scenePreview.running?'Local preview':state.autoAnalysis?(phase==='detecting'?'持續監控中':'Waiting for a result'):'已暫停');
    indicator.classList.toggle('active',phase==='detecting');
    updateStreamUrls();
}
window.addEventListener('offline',updateSourceTileStates);
// A stopped camera must lose its glow even without a new socket message.
setInterval(()=>{
    if(!document.hidden && tiles.size && (state.autoAnalysis || !state.connected ||
        [...tiles.values()].some(tile=>tile.dataset.detection==='alert')))updateSourceTileStates();
},1000);

async function pauseForChange() {
    if(state.savingAuto)return false;
    state.savingAuto=true;
    updateStreamUrls();
    try {
        const response=await fetch('/api/analysis/auto',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({enabled:false})});
        if(!response.ok || !(await response.json()).success)throw Error('Request failed');
        state.autoAnalysis=false;
        await loadStatus();
        return !state.autoAnalysis;
    } catch(error) {
        await uiActions.notice(error.message);
        return false;
    } finally { state.savingAuto=false;updateStreamUrls(); }
}

async function analysisOptions() {
    if(!await analysisProfile.flush()){
        await uiActions.notice(document.getElementById('decision-service-status').textContent);
        return null;
    }
    if (window.flushDecisionEdits && !await window.flushDecisionEdits()) return null;
    if (state.decisionMode === 'describe' && !await window.flushDescription()) return null;
    if (state.decisionMode === 'direct') {
        const input = document.getElementById('prompt-textarea');
        if (!input.reportValidity() || !input.value.trim()) { await uiActions.notice('Enter a prompt first.'); input.focus(); return null; }
        if (!await flushMonitorPrompt()) return null;
    }
    if (state.decisionMode !== 'jev') return {};
    const source = state.selectedSourceId;
    const epoch = state.analysisEpoch;
    const dialog = document.getElementById('cloud-consent');
    const shared=state.sources.filter(s=>s.id===source || (s.ready && s.status==='online'));
    document.getElementById('consent-source').textContent=shared.map(s=>i18n.sourceLabel(s)+' ('+s.id+')').join(' · ');
    setText('consent-action', 'Share frames from the listed cameras until paused or switched. New cameras require confirmation.');
    dialog.returnValue = '';
    dialog.showModal();
    await new Promise(resolve => dialog.addEventListener('close',resolve,{once:true}));
    return dialog.returnValue === 'allow' && source === state.selectedSourceId && epoch === state.analysisEpoch ? {cloud_source_id:source,cloud_epoch:epoch,cloud_sources:shared.map(s=>s.id)} : null;
}

async function notificationSetup(message, id) {
    if (!await uiActions.ask('Before you continue',message,'Open settings'))return;
    await navigateHost('settings');
    const header=document.querySelector('[data-target=notification-settings]');
    if(header.getAttribute('aria-expanded')!=='true')header.click();
    document.getElementById(id).focus();
}

function initializeEventListeners() {
    // Auto Analysis Toggle
    document.getElementById('monitor-toggle').addEventListener('click', async () => {
        if(scenePreview.selected){
            if(scenePreview.running)scenePreview.stop();
            else scenePreview.start();
            return;
        }
        const enabled = !state.autoAnalysis;
        if(state.savingAuto)return;
        state.savingAuto=true;
        updateStreamUrls();
        try {
            const options = enabled ? await analysisOptions() : {};
            if (!options) return;
            const response = await fetch('/api/analysis/auto', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled, ...options })
            });
            const data = await response.json();
            if (data.success) {
                state.autoAnalysis = enabled;
                document.getElementById('notification-controls').style.display = enabled ? 'block' : 'none';
                updateSourceTileStates();
                showToast(enabled ? '已開始持續監控' : '已暫停持續監控');
                loadStatus();
            }
            else {
                uiActions.notice(data.error || 'Failed to trigger analysis');
                loadStatus();
            }
        } catch (error) {
            console.error('Auto analysis toggle error:', error);
            uiActions.notice('Failed to trigger analysis');
            loadStatus();
        } finally {
            state.savingAuto=false;
            updateStreamUrls();
        }

    });

    // Sound Detection Toggle
    document.getElementById('sound-detection-toggle').addEventListener('change', async (e) => {
        const enabled = e.target.checked;
        uiActions.busy(e.target,true);
        try {
            const response = await fetch('/api/sound/toggle', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    enabled,
                    threshold_db: parseFloat(document.getElementById('sound-threshold-slider').value)
                })
            });
            const data = await response.json();
            if (data.success) {
                state.soundDetection = enabled;
                document.getElementById('sound-info').style.display = enabled ? 'flex' : 'none';
                if (data.status) {
                    updateRiskStatus(data.status);
                }
                updateSourceTileStates();
                showToast(enabled ? 'Sound detection enabled' : 'Sound detection disabled');
            } else {
                e.target.checked = !enabled;
                uiActions.notice(data.error || 'Microphone unavailable');
            }
        } catch (error) {
            e.target.checked = !enabled;
            showToast('Cannot connect to host.','error');
        } finally {
            uiActions.busy(e.target,false);
            syncAudioControls();
        }
    });

    const debouncedSyncThreshold = debounce(async (threshold) => {
        try {
            const response = await fetch('/api/sound/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ threshold_db: threshold })
            });
            const data = await response.json();
            if(!response.ok || !data.success)throw Error('Failed to update config');
            if (data.status)updateRiskStatus(data.status);
        } catch (error) {
            showToast('Failed to update config','error');
            await loadStatus();
        }
    }, 150);

    document.getElementById('sound-threshold-slider').addEventListener('input', (e) => {
        const threshold = parseFloat(e.target.value);
        setText('sound-threshold-value', `${threshold.toFixed(0)} dB`);
        updateSoundThresholdMarker(threshold);
        debouncedSyncThreshold(threshold);
    });

    // SMS Toggle
    document.getElementById('enable-sms-toggle').addEventListener('change', async (e) => {
        if(e.target.checked && !state.smsReady){
            e.target.checked=false;
            await notificationSetup('Save Twilio credentials and a recipient before enabling SMS.','twilio-sid');
            return;
        }
        await updateNotificationSettings({ enable_sms: e.target.checked },e.target);
    });

    // Webhook Toggle
    document.getElementById('enable-webhook-toggle').addEventListener('change', async (e) => {
        const field=document.getElementById('webhook-url');
        if(e.target.checked && (!/^https?:\/\/./i.test(field.value) || !field.checkValidity())){
            e.target.checked=false;
            await notificationSetup('Enter a valid webhook URL first.','webhook-url');
            return;
        }
        await updateNotificationSettings({ enable_webhook: e.target.checked, webhook_url:field.value.trim() },e.target);
    });

    const webhookUrlInput = document.getElementById('webhook-url');
    if (webhookUrlInput) {
        webhookUrlInput.addEventListener('change', async (e) => {
            await updateNotificationSettings({ webhook_url: e.target.value.trim() });
        });
    }

    document.getElementById('continuous-analysis-toggle').addEventListener('change',async e=>{
        await updateAnalysisConfig({continuous_analysis:e.target.checked},e.target);
    });

    // Analysis Settings Sliders
    document.getElementById('interval-slider').addEventListener('input', (e) => {
        document.getElementById('interval-value').textContent = Number(e.target.value) === 0 ? '0s (max)' : `${e.target.value}s`;
    });

    document.getElementById('interval-slider').addEventListener('change', async (e) => {
        await updateAnalysisConfig({ interval: e.target.value });
    });

    document.getElementById('threshold-slider').addEventListener('input', (e) => {
        document.getElementById('threshold-value').textContent = e.target.value;
    });

    document.getElementById('threshold-slider').addEventListener('change', async (e) => {
        await updateAnalysisConfig({ threshold: e.target.value });
    });

    const overlayToggle = document.getElementById('show-inference-overlay-toggle');
    if (overlayToggle) {
        overlayToggle.addEventListener('change', async (e) => {
            await updateAnalysisConfig({ show_inference_overlay: e.target.checked },e.target);
        });
    }

    // Model Selection
    document.getElementById('model-select').addEventListener('change', async (e) => {
        if(await updateAnalysisConfig({ model: e.target.value }))showToast('Model updated. Restarting analysis with new model...');
    });

    // Save Twilio Config
    document.getElementById('save-twilio-btn').addEventListener('click', async event => {
        const button=event.currentTarget;
        if(button.disabled)return;
        uiActions.busy(button,true);
        const config = {
            sid: document.getElementById('twilio-sid').value,
            token: document.getElementById('twilio-token').value,
            from_number: document.getElementById('from-number').value,
            to_number: document.getElementById('to-number').value,
            custom_msg: document.getElementById('custom-msg').value,
            cooldown: parseInt(document.getElementById('cooldown-input').value)
        };

        try {
            const response = await fetch('/api/config/twilio', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });
            const data = await response.json();
            if (data.success) {
                showToast('Twilio configuration saved!');
                if (data.status) {
                    updateRiskStatus(data.status);
                }
            } else {
                uiActions.notice(data.error || 'Missing required fields');
            }
        } catch (error) {
            console.error('Save config error:', error);
            showToast('Failed to save configuration', 'error');
        } finally {
            uiActions.busy(button,false,state.decisionMode==='describe');
        }
    });

    // Apply Device Settings
    const deviceControls=['video-device-select','audio-device-select'].map(id=>document.getElementById(id));
    async function applyDeviceSettings() {
        if(state.switchingDevice)return;
        state.switchingDevice=true;
        deviceControls.forEach(control=>uiActions.busy(control,true));
        const videoDevice = document.getElementById('video-device-select').value;
        const audioDevice = document.getElementById('audio-device-select').value;

        try {
            const response = await fetch('/api/devices/switch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    video_device: videoDevice,
                    audio_device: state.decisionMode==='describe' ? undefined : audioDevice || 'default'
                })
            });
            const data = await response.json();
            if (data.success) {
                showToast(data.message);
                loadSources();
            } else {
                uiActions.notice(data.error || 'Failed to switch device');
                await Promise.all([loadVideoDevices(),loadAudioDevices()]);
            }
        } catch (error) {
            console.error('Device switch error:', error);
            uiActions.notice('Failed to switch device');
                await Promise.all([loadVideoDevices(),loadAudioDevices()]);
        } finally {
            state.switchingDevice=false;
            deviceControls.forEach(control=>uiActions.busy(control,false,!control.value));
            syncAudioControls();
        }
    }
    deviceControls.forEach(control=>control.addEventListener('change',applyDeviceSettings));


    // Prompt History Selection
    document.getElementById('prompt-history').addEventListener('change', async (e) => {
        if (e.target.value) {
            document.getElementById('prompt-textarea').value = e.target.value;
            await applyPromptText(e.target.value);
        }
    });
}

let promptSaving = Promise.resolve(true), pendingPrompt = null;
function applyPromptText(value) {
    const text = value.trim();
    if (pendingPrompt === text) return promptSaving;
    pendingPrompt = text;
    promptSaving = promptSaving.then(() => savePromptText(text)).finally(() => {
        if (pendingPrompt === text) pendingPrompt = null;
    });
    return promptSaving;
}

async function savePromptText(text) {
    try {
        const response = await fetch('/api/prompt/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text,epoch:state.analysisEpoch })
        });
        const data = await response.json();
        if (data.success) {
            const input = document.getElementById('prompt-textarea');
            if(input.value.trim() === text) input.value = text;
            document.dispatchEvent(new CustomEvent('prompt-applied', {detail: text}));
            if (data.status) {
                updateRiskStatus(data.status);
            }
            loadPromptHistory();
            return true;
        } else {
            showToast('Failed to update: ' + data.error, 'error');
        }
    } catch (error) {
        console.error('Prompt update error:', error);
        showToast('Failed to update prompt', 'error');
    }
    setText('prompt-state','Failed to update prompt');
    return false;
}

// ==================== Data Loading ====================
let statusRevision=0;
async function loadStatus() {
    const revision=++statusRevision;
    try {
        const data=await uiActions.read('/api/status');
        if(revision===statusRevision)updateRiskStatus(data);
    } catch (error) {
        console.error('Load status error:', error);
    }
}

let sourceRequest = false, sourcesDirty = false, retrySources;
async function loadSources() {
    if (sourceRequest) { sourcesDirty = true; return; }
    clearTimeout(retrySources);
    sourceRequest = true;
    try {
        const data = await cameraService.cameras();
        state.sources = data.sources;
        if (data.sources.some(s => !s.is_local && s.status==='online' && s.ready===false)) {
            retrySources = setTimeout(loadSources, 1000);
        }
        state.selectedSourceId = data.selected_source_id;
        renderSourceGrid();
        document.dispatchEvent(new Event('camera-list'));
    } catch {
        setText('stream-status','Cannot connect to host.');
    } finally {
        sourceRequest = false;
        if (sourcesDirty) { sourcesDirty=false; loadSources(); }
    }
}

async function loadMetrics() {
    try {
        const response = await fetch('/api/metrics');
        if (!response.ok) return;
        const data = await response.json();
        updateSystemMetrics(data);
    } catch (error) {
        console.error('Load metrics error:', error);
    }
}

async function loadVisionModels() {
    try {
        const response = await fetch('/api/models/vision');
        const data = await response.json();
        const select = document.getElementById('model-select');
        select.innerHTML = '';
        data.models.forEach(model => {
            const option = document.createElement('option');
            option.value = model;
            option.textContent = model;
            if (model === data.current) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Load models error:', error);
    }
}

const deviceChecks={};
async function loadDevices(kind){
    const select=document.getElementById(kind+'-device-select');
    const request=Symbol(kind);
    deviceChecks[kind]=request;
    uiActions.busy(select,true);
    let data;
    try { data=await uiActions.read('/api/devices/'+kind); }
    catch { data={devices:[],error:true}; }
    if(request!==deviceChecks[kind])return;
    const audio=kind==='audio';
    const empty=data.error?'Cannot connect to host.':audio?'No microphone available to the host.':'No camera available';
    select.replaceChildren(...data.devices.map(device=>new Option(device,device,false,device===data.current)));
    if(!data.devices.length)select.add(new Option(i18n.t(empty),''));
    uiActions.busy(select,!!state.switchingDevice,!data.devices.length);
    uiActions.reason(select,data.devices.length?'':empty);
    if(audio){
        state.audioAvailable=!!data.available;
        syncAudioControls();
        setText('microphone-help',data.available?'Volume detection only. The host video has no audio.':empty);
    }
}
function loadVideoDevices(){return loadDevices('video');}
function loadAudioDevices(){return loadDevices('audio');}

async function loadCurrentPrompt() {
    try {
        const response = await fetch('/api/prompt/current');
        const data = await response.json();
        const input = document.getElementById('prompt-textarea');
        if (!input.value && !pendingPrompt && !appliedPrompt) {
            input.value = data.text;
            markScenario(data.text);
        }
    } catch (error) {
        console.error('Load prompt error:', error);
    }
}

async function loadPromptHistory() {
    try {
        const response = await fetch('/api/prompt/history');
        const data = await response.json();
        const select = document.getElementById('prompt-history');
        select.innerHTML = '<option value="">Select from history...</option>';
        data.history.forEach(text => {
            const option = document.createElement('option');
            option.value = text;
            option.textContent = text.substring(0, 50) + (text.length > 50 ? '...' : '');
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Load history error:', error);
    }
}

// ==================== Update Functions ====================
function updateRiskStatus(data) {
    statusRevision++;
    if (!data.decision_settings) return;
    // HTTP responses may arrive after a newer broadcast from the same server.
    if(data.timestamp && state.lastStatusStamp && data.timestamp < state.lastStatusStamp)return;
    if(data.timestamp)state.lastStatusStamp=data.timestamp;
    state.receivedAt=Date.now();
    state.waitMs=data.continuous_analysis?0:(data.analysis_interval||0)*1000;
    state.eventNames=Object.fromEntries(scenarios.map(([key,,label])=>[key,i18n.t(label)]));
    for(const item of data.decision_settings.custom_scenarios||[])state.eventNames[item.id]=item.name;
    state.loaded = true;
    const changed=state.analysisEpoch!==data.analysis_epoch || state.decisionMode!==data.decision_settings.mode ||
        (data.source_id && data.source_id!==state.selectedSourceId);
    if (changed) state.inferenceOverlayText='';
    state.decisionMode = data.decision_settings.mode;
    state.analysisEpoch = data.analysis_epoch;
    const describing=state.decisionMode==='describe';
    state.focusDescription=describing ? data.last_inference_text : '';
    state.results = data.source_results || {};
    state.granted = data.cloud_granted_sources || [];
    const result=data.last_inference_error?null:state.results[data.source_id||state.selectedSourceId];
    state.soundRisk=!describing && !!data.sound_risk;
    state.analysisError=!!data.last_inference_error;
    const isRisk = !describing && (!!data.risk || !!result?.triggers?.length);
    const verdict=!describing && {yes:'YES · Match', no:'NO · No match', unknown:'Inconclusive'}[result?.verdict];
    const score = data.score || 0;
    const isRunning = !!data.analysis_running;
    const explanation = data.last_inference_error || data.explanation || window.i18n.t('選擇情境後開始分析。');
    state.selectedSourceId = data.source_id || state.selectedSourceId;
    state.selectedSourceLabel = data.source_label || state.selectedSourceLabel;
    state.analysisRunning = !!data.analysis_running;
    state.inferenceOverlayEnabled = !!data.show_inference_overlay;
    state.overlaySourceId = data.source_id || state.overlaySourceId;
    if ((!state.analysisRunning || changed) && data.streaming_inference_text !== undefined) {
        state.inferenceOverlayText = data.streaming_inference_text || '';
    }

    // Update status indicator
    const statusIndicator = document.getElementById('status-indicator');
    const statusText = document.getElementById('status-text');

    const label=state.analysisError?'分析失敗':state.soundRisk?'Volume trigger':
        verdict || (isRisk?'偵測到目標':isRunning?'正在分析':data.last_inference_text?
            (state.decisionMode==='describe'?'Description ready':'未偵測到目標'):'尚未分析');
    statusIndicator.classList.toggle('risk',isRisk);
    statusIndicator.classList.toggle('analyzing',isRunning && !isRisk && !verdict && !state.analysisError);
    statusIndicator.classList.toggle('error',state.analysisError);
    statusIndicator.classList.toggle('idle',result?.verdict==='unknown' || (!isRunning && !isRisk && !data.last_inference_text));
    i18n.text(statusText,label);
    const answer=document.getElementById('live-answer');
    const confirmed=!describing && result?.triggers?.map(id=>state.eventNames[id]||id).join('、');
    const description=state.analysisError||state.soundRisk||verdict?i18n.t(label):
        confirmed?i18n.t('Triggered')+' · '+confirmed:data.decision_result?i18n.t('Scores ready'):i18n.t(label);
    const message=[description,result?.latency_ms ? result.latency_ms+' ms' : '',
        state.decisionMode==='direct'?data.last_inference_text:''].filter(Boolean).join(' · ');
    if(answer.textContent!==message)answer.textContent=message;

    // Update confidence meter
    const confidenceFill = document.getElementById('confidence-fill');
    const confidenceValue = document.getElementById('confidence-value');
    confidenceFill.style.width = (score * 100) + '%';
    confidenceValue.textContent = score.toFixed(2);

    // Update explanation
    const explanationNode=document.getElementById('explanation-text');
    if(data.last_inference_text || data.last_inference_error) explanationNode.textContent=explanation;
    else explanationNode.textContent=window.i18n.t(explanation);
    updateInferenceMeta(data);

    // Update sound info if enabled
    updateSoundMeter(data);

    state.currentRisk = isRisk;
    state.autoAnalysis = !!data.auto_analyze;
    if(state.autoAnalysis && scenePreview.selected){
        scenePreview.select(false);
        showToast('Monitoring started on the host. CV preview stopped.');
        if(document.body.dataset.page==='settings')analysisProfile.open();
    }
    state.smsReady=!!data.sms_ready;
    syncAnalysisControls(data);
    updateSourceTileStates();
    document.dispatchEvent(new CustomEvent('monitor-status', {detail: data}));
}

function dbToPercent(db) {
    const clamped = Math.max(-80, Math.min(0, Number.isFinite(db) ? db : -80));
    return ((clamped + 80) / 80) * 100;
}

function updateSoundThresholdMarker(threshold) {
    const marker = document.getElementById('sound-threshold-marker');
    if (marker) {
        marker.style.left = `${dbToPercent(threshold)}%`;
    }
}

function updateSoundMeter(data) {
    const soundInfo = document.getElementById('sound-info');
    const enabled = state.decisionMode!=='describe' && !!data.sound_detection_enabled;
    if (soundInfo) {
        soundInfo.style.display = enabled ? 'flex' : 'none';
    }
    const toggle = document.getElementById('sound-detection-toggle');
    if (toggle && toggle.getAttribute('aria-busy')!=='true') {
        toggle.checked = enabled;
    }

    const db = typeof data.sound_db === 'number' ? data.sound_db : -120;
    const threshold = typeof data.sound_threshold_db === 'number' ? data.sound_threshold_db : -35;
    const slider = document.getElementById('sound-threshold-slider');
    if (slider && document.activeElement !== slider) {
        slider.value = threshold;
    }

    setText('sound-label', data.sound_risk ? 'Volume trigger' : (data.sound_label || 'Listening'));
    setText('sound-fps', `FPS: ${(data.sound_fps || 0).toFixed(1)}`);
    setText('sound-db', `${db.toFixed(1)} dB`);
    setText('sound-threshold-value', `${threshold.toFixed(0)} dB`);
    updateSoundThresholdMarker(threshold);

    const fill = document.getElementById('sound-level-fill');
    if (fill) {
        fill.style.width = `${dbToPercent(db)}%`;
    }
}

function updateInferenceMeta(data) {
    const currentModel = data.last_inference_model || data.active_model || data.scoring_model || '--';
    setText('inference-model', currentModel);
    if (data.analysis_running && !(data.auto_analyze && data.last_inference_latency_ms)) {
        setText('inference-latency', 'Running...');
    } else if (data.last_inference_latency_ms) {
        setText('inference-latency', `${(data.last_inference_latency_ms / 1000).toFixed(1)}s`);
    } else {
        setText('inference-latency', '--');
    }

    if (data.last_inference_at) {
        const dt = new Date(data.last_inference_at);
        setText('inference-last-run', Number.isNaN(dt.getTime()) ? data.last_inference_at : dt.toLocaleTimeString());
    } else {
        setText('inference-last-run', '--');
    }
}

const descriptionReason='Descriptions do not trigger events.';
function syncAudioControls() {
    const describing=state.decisionMode==='describe';
    const reason=describing ? descriptionReason : state.audioAvailable ? '' : 'No microphone available to the host.';
    for(const id of ['audio-device-select','sound-detection-toggle','sound-threshold-slider']) {
        const control=document.getElementById(id);
        control.disabled=!!reason || control.getAttribute('aria-busy')==='true';
        uiActions.reason(control,reason);
    }
}
function syncEventControls(describing) {
    const section=document.getElementById('notification-settings');
    const header=document.querySelector('[data-target="notification-settings"]');
    if(describing) {
        header.classList.remove('active');
        header.setAttribute('aria-expanded','false');
        section.classList.remove('active');
    }
    const controls=document.querySelectorAll('#threshold-slider, #notification-controls input, '+
        '#notification-settings :is(input,button), #save-prompt-scenario, #describe-add, .scenario-card');
    for (const control of [header,...controls]) {
        control.disabled=describing || control.getAttribute('aria-busy')==='true';
        uiActions.reason(control,describing ? descriptionReason : '');
    }
    syncAudioControls();
    const overlayLabel=document.querySelector('label[for="show-inference-overlay-toggle"]');
    i18n.text(overlayLabel,describing?'Show the description as it is generated':'在影像上顯示即時推論文字');
}

function syncAnalysisControls(data) {
    const describing=data.decision_settings.mode==='describe';
    if (state.controlsMode!==state.decisionMode) {
        state.controlsMode=state.decisionMode;
        syncEventControls(describing);
    }
    const notificationControls = document.getElementById('notification-controls');
    const smsToggle = document.getElementById('enable-sms-toggle');
    const webhookToggle = document.getElementById('enable-webhook-toggle');
    const intervalSlider = document.getElementById('interval-slider');
    const continuous=document.getElementById('continuous-analysis-toggle');
    if(continuous)continuous.checked=!!data.continuous_analysis;
    if(intervalSlider) {
        intervalSlider.disabled=!!data.continuous_analysis;
        uiActions.reason(intervalSlider,intervalSlider.disabled?'Turn off continuous analysis to set an interval.':'');
    }
    const thresholdSlider = document.getElementById('threshold-slider');
    const overlayToggle = document.getElementById('show-inference-overlay-toggle');
    const modelSelect = document.getElementById('model-select');
    const webhookUrl = document.getElementById('webhook-url');
    const toNumber = document.getElementById('to-number');
    const cooldownInput = document.getElementById('cooldown-input');
    const customMessage = document.getElementById('custom-msg');

    if (notificationControls) {
        notificationControls.style.display = data.auto_analyze ? 'block' : 'none';
    }
    if (smsToggle) {
        smsToggle.checked = !describing && !!data.enable_sms;
    }
    if (webhookToggle) {
        webhookToggle.checked = !describing && !!data.enable_webhook;
    }
    if (intervalSlider && document.activeElement !== intervalSlider && typeof data.analysis_interval === 'number') {
        intervalSlider.value = String(data.analysis_interval);
        setText('interval-value', data.continuous_analysis ? 'No wait' : Number(data.analysis_interval) === 0 ? '0s (max)' : `${data.analysis_interval}s`);
    }
    if (thresholdSlider && document.activeElement !== thresholdSlider && typeof data.risk_threshold === 'number') {
        thresholdSlider.value = String(data.risk_threshold);
        setText('threshold-value', String(data.risk_threshold));
    }
    if (modelSelect && document.activeElement !== modelSelect && data.scoring_model) {
        modelSelect.value = data.scoring_model;
    }
    if ('webhook_url' in data && webhookUrl && document.activeElement !== webhookUrl) {
        webhookUrl.value = data.webhook_url || '';
    }
    if ('alert_receiver' in data && toNumber && document.activeElement !== toNumber) {
        toNumber.value = data.alert_receiver || '';
    }
    if (cooldownInput && document.activeElement !== cooldownInput && typeof data.alert_cooldown === 'number') {
        cooldownInput.value = String(data.alert_cooldown);
    }
    if ('custom_msg' in data && customMessage && document.activeElement !== customMessage) {
        customMessage.value = data.custom_msg || '';
    }
    if (overlayToggle) {
        overlayToggle.checked = !!data.show_inference_overlay;
    }
}

function updateSystemMetrics(data) {
    window.modelPerformance?.sample(data);
    document.getElementById('cpu-usage').textContent = (data.cpu_percent || 0) + '%';

    if (data.ram) {
        document.getElementById('ram-usage').textContent = (data.ram.percent || 0) + '%';
    }

    const utilization = data.gpu?.utilization_percent;
    const valid = Number.isFinite(utilization) && utilization >= 0 && utilization <= 100;
    document.getElementById('gpu-usage').textContent = valid ? utilization + '%' : 'N/A';
}

async function saveConfig(path,values,fallback,control){
    const requested=control?.checked;
    if(control)uiActions.busy(control,true);
    try{
        const response=await fetch(path,{
            method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)
        });
        const data=await response.json();
        if(!response.ok || !data.success)throw Error(data.error || fallback);
        if(data.status)updateRiskStatus(data.status);
        else await loadStatus();
        return true;
    }catch(error){
        if(control)control.checked=!requested;
        uiActions.notice(error instanceof TypeError?fallback:error.message);
        await loadStatus();
        return false;
    }finally{
        if(control)uiActions.busy(control,false,path==='/api/config/notifications' && state.decisionMode==='describe');
    }
}
function updateAnalysisConfig(values,control){
    return saveConfig('/api/analysis/config',values,'Failed to update config',control);
}
function updateNotificationSettings(values,control){
    return saveConfig('/api/config/notifications',values,'Failed to update notifications',control);
}

// ==================== Accordion ====================
function initializeAccordion() {
    const headers = document.querySelectorAll('.accordion-header');

    headers.forEach(header => {
        header.setAttribute('aria-controls',header.dataset.target);
        header.setAttribute('aria-expanded',String(header.classList.contains('active')));
        header.querySelector('.accordion-icon')?.setAttribute('aria-hidden','true');
        header.addEventListener('click', () => {
            const target = header.getAttribute('data-target');
            const content = document.getElementById(target);
            const isActive = header.classList.contains('active');

            // Close all accordions
            headers.forEach(h => {h.classList.remove('active');h.setAttribute('aria-expanded','false');});
            document.querySelectorAll('.accordion-content').forEach(c => c.classList.remove('active'));

            // Open clicked accordion if it wasn't active
            if (!isActive) {
                header.classList.add('active');
                header.setAttribute('aria-expanded','true');
                content.classList.add('active');
            }
        });
    });
}

// ==================== Toast Notification ====================
let toastTimer;
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    window.i18n.text(toast, message);
    toast.classList.add('show');
    toast.dataset.type = type;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

document.addEventListener("language-changed",()=>{updateStreamUrls();updateSourceTileStates();});
window.addEventListener("pagehide",()=>tiles.forEach(releaseTile));
