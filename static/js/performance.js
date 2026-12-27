// Summarize completed inferences from the focused camera. No frame, prompt,
// caption, source name or login details go into the browser's display cache.
window.modelPerformance = (() => {
    const list = document.getElementById('performance-list');
    const t = key => i18n.t(key);
    const limit = 8;
    let records = [], storageKey, active, session, saving, lastSeen = 0;
    document.getElementById('show-performance').addEventListener('click',()=>{
        document.getElementById('model-performance-title').focus({preventScroll:true});
        document.getElementById('model-performance').scrollIntoView({block:'start'});
    });
    const finite = value => Number.isFinite(value) && value >= 0;
    const average = (sum, count, unit, places = 1) =>
        count && finite(sum) ? (sum/count).toFixed(places) + unit : '—';

    function persist() {
        clearTimeout(saving);
        saving = null;
        if (!storageKey) return;
        try { localStorage.setItem(storageKey,JSON.stringify(records)); } catch { /* private browsing */ }
    }
    function update() {
        if (!saving) saving = setTimeout(persist,1200);
        if (document.body.dataset.page === 'settings') render();
    }
    function rowFor(item) {
        const row = document.createElement('article');
        row.className = 'model-record';
        const title = document.createElement('h4');
        title.textContent = item.name;
        const meta = document.createElement('p');
        const date = new Date(item.last).toLocaleString(i18n.language,{
            month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false
        });
        meta.textContent = [item.mode, date, t('{n} samples').replace('{n}',item.count)].join(' · ');
        const stats = document.createElement('dl');
        const seconds = (item.last-item.first)/1000;
        const rate = seconds > 0 ? ((item.count-1)/seconds).toFixed(2) : '—';
        for (const [label,value] of [
            ['Avg per frame',average(item.ms,item.count,' ms',0)],
            ['Inferences/s',rate],
            ['System GPU',average(item.gpu,item.gpuCount,'%')],
            ['RAM',average(item.ram,item.ramCount,' GB')]
        ]) {
            const cell=document.createElement('div');
            const dt=document.createElement('dt'), dd=document.createElement('dd');
            dt.textContent=t(label);
            dd.textContent=value;
            cell.append(dt,dd);
            stats.append(cell);
        }
        row.append(title,meta,stats);
        return row;
    }
    function render() {
        const empty=document.getElementById('performance-empty');
        empty.hidden=!!records.length;
        list.replaceChildren(...records.map(rowFor));
    }
    function observe(data) {
        const mode = data.decision_settings?.mode;
        const id = JSON.stringify([mode,data.active_model,data.source_id,data.analysis_epoch,data.auto_analyze]);
        if (id !== session) { active = null; session = id; }
        const name = data.last_inference_model;
        const time = Date.parse(data.last_inference_at);
        const ms = data.last_inference_latency_ms;
        if (!mode || !name || !finite(time) || !finite(ms) || data.last_inference_error) {
            lastSeen = 0;
            return;
        }
        lastSeen = Date.now();
        const key = JSON.stringify([mode,name]);
        const previous = records.find(item=>item.key===key);
        if (previous && time <= previous.last) return; // status polls, reconnects and repeated socket messages
        if (active?.key!==key || !data.auto_analyze) {
            active = {key, name, mode:analysisProfile.category(mode).toUpperCase(),
                first:time,last:time,count:0,ms:0,gpu:0,gpuCount:0,ram:0,ramCount:0};
            records = [active,...records.filter(item=>item.key!==key)].slice(0,limit);
        }
        active.ms += ms;
        active.count++;
        active.last = time;
        if (!data.auto_analyze) active = null;
        update();
    }
    function sample(data) {
        // Metrics have their own cadence and describe the whole host, not a GPU kernel.
        if (!active || document.hidden || Date.now()-lastSeen>15000) return;
        const gpu = data.gpu?.utilization_percent, ram = data.ram?.used_gb;
        if (!(finite(gpu) && gpu<=100) && !finite(ram)) return;
        if (finite(gpu) && gpu<=100) { active.gpu+=gpu; active.gpuCount++; }
        if (finite(ram)) { active.ram+=ram; active.ramCount++; }
        update();
    }
    window.accountReady?.then(auth=>{
        if (auth?.user?.id==null) return;
        storageKey='vlm-performance-v1:'+auth.user.id;
        try {
            const prior=JSON.parse(localStorage.getItem(storageKey) || '[]');
            for (const item of prior) {
                if (records.length>=limit) break;
                if (typeof item?.name==='string' && finite(item.last) && item.count>0 &&
                    !records.some(row=>row.key===item.key)) records.push(item);
            }
        } catch { /* no readable history */ }
        render();
    }).catch(()=>{});
    document.addEventListener('monitor-status',({detail})=>observe(detail));
    document.addEventListener('language-changed',render);
    window.addEventListener('pagehide',persist);
    return {sample,render};
})();
