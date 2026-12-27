/* A wall-clock viewport. Dragging translates a single layer without fetching. */
(() => {
    const el = id => document.getElementById('timeline-' + id);
    const t = key => i18n.t(key);
    const axis = el('plot'), plane = el('plane'), camera = el('camera');
    const kinds = {
        person:['Person','var(--series-person)'], baby:['Baby distress','var(--series-baby)'], fire:['Fire','var(--series-fire)'],
        smoke:['Smoke','var(--series-smoke)'], pet:['Pets','var(--series-pet)'], custom:['Custom','var(--series-custom)'],
        sample:['Sample time','var(--data-hit)'],motion:['Motion change','var(--series-smoke)'],yes:['Yes · Y','var(--data-hit)'],no:['No · N','var(--data-miss)']
    };
    const now = () => Date.now()/1000;
    const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
    const make = (tag, label, cls) => {
        const node = document.createElement(tag);
        if (label !== undefined) node.textContent = label;
        if (cls) node.className = cls;
        return node;
    };
    const time = (ts, format = 'clock') => {
        const options = {hourCycle:'h23'};
        if (format !== 'clock') Object.assign(options,{month:'2-digit',day:'2-digit'});
        if (format !== 'day') Object.assign(options,{hour:'2-digit',minute:'2-digit'});
        if (format === 'full') options.second = '2-digit';
        return new Date(ts*1000).toLocaleString(i18n.language,options);
    };
    let span=3600, start=0, live=true, drag, timer, version=0, ticket=0, selected=null;
    let historical=[], focus='', sourceKey='', lastMode='', controller, items=[], footage=[], mode='';
    const history=new MonitorIntervals.History();
    let server=[], settings={}, redraw=0;
    const latest = () => now() - span*.75;
    const earliest = () => now() - 604800;
    const furthest = () => now() - span*.5;
    const percent = ts => (ts-start)*100/span + '%';
    let saved=[], describing=false;
    const titleOf = key => key.startsWith('custom:')?key.slice(7):t(kinds[key][0]);
    const order = () => mode==='cv'?['motion']:mode==='direct'?['yes','no']:describing?[]:[...new Set([
        'person','baby','fire','smoke','pet',
        ...saved, ...items.map(x=>x.category).filter(k=>k.startsWith('custom:'))
    ])];
    function closeDetails() {
        ticket++;
        selected=null;
        axis.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded','false');
    }
    function marker() {
        const stamp=now(), line=el('now');
        line.dataset.label=t('Now');
        line.hidden=stamp<start || stamp>start+span;
        line.style.left='min(calc(100% - 2px), '+percent(stamp)+')';
    }
    function scale() {
        const width=axis.clientWidth;
        const step=[300,600,900,1800,3600,7200,10800,21600,43200,86400,172800,259200]
            .find(x => x*width/span >= (span>86400 ? 80 : 62)) || 259200;
        const ticks=document.createDocumentFragment();
        const offset=new Date(start*1000).getTimezoneOffset()*60;
        for(let ts=Math.ceil((start-offset)/step)*step+offset;ts<start+span;ts+=step) {
            const format=step>=86400?'day':span>86400?'date':'clock';
            const room=(start+span-ts)*width/span, untilNow=(now()-ts)*width/span;
            const labelWidth=format==='date'?98:50;
            const visible=room>=labelWidth && (untilNow< -26 || untilNow>labelWidth+21);
            const tick=make('span',visible?time(ts,format):'');
            tick.style.left=percent(ts);
            ticks.append(tick);
        }
        el('ticks').replaceChildren(ticks);
        el('period').textContent=time(start,'date')+' – '+time(start+span,'date');
        el('live').setAttribute('aria-pressed',String(live));
        el('prev').disabled=start<=earliest()+1;
        el('next').disabled=start>=furthest()-.5;
        uiActions.reason(el('prev'),el('prev').disabled?'Only the last seven days of event history are available.':'');
        uiActions.reason(el('next'),el('next').disabled?'You are viewing the latest events. Drag right to see earlier times.':'');
        marker();
    }
    function drawFootage() {
        const visible=footage.filter(r=>r.start<start+span && r.end>start);
        el('footage').replaceChildren(...visible.map(r=>{
            const mark=make('span');
            mark.style.left=percent(Math.max(start,r.start));
            mark.style.width=(Math.min(r.end,start+span)-Math.max(start,r.start))*100/span+'%';
            return mark;
        }));
        const last=visible.at(-1), text=el('available');
        text.classList.toggle('available',!!last);
        text.textContent=last ? t('Latest playable stretch')+' · '+time(Math.max(last.start,start),'full')+
            ' – '+time(Math.min(last.end,start+span),'full') : t('No video in this view');
    }
    function draw() {
        embeddingChart.sync(mode,camera.value,start,start+span);
        items=history.visible(mode,camera.value,start,start+span,server);
        drawFootage();
        const labels=el('labels'), lanes=el('lanes');
        const keys=order();
        const key=JSON.stringify(keys) + i18n.language;
        if (labels.dataset.key!==key) {
            labels.dataset.key=key;
            labels.replaceChildren(make('div',t(mode==='direct'?'Answer':'Event type')));
            lanes.replaceChildren();
            for(const name of keys) {
                const label=make('div'), lane=make('div',undefined,'timeline-lane');
                label.dataset.noI18n='';
                label.title=titleOf(name);
                label.append(make('span',titleOf(name)));
                lane.dataset.category=name;
                for(const node of [label,lane])node.style.setProperty('--lane-color',(kinds[name]||kinds.custom)[1]);
                labels.append(label);lanes.append(lane);
            }
        }
        const current=new Map([...lanes.querySelectorAll('button')].map(b=>[b.dataset.id,b]));
        const rows=new Map([...lanes.children].map(n=>[n.dataset.category,n]));
        const width=axis.clientWidth;
        let count=0;
        // A visible interval and its hit area need different widths. Keep every
        // timestamp intact and share a chooser only when touch areas collide.
        const targets=[], lastByLane=new Map();
        for(const item of [...items].sort((a,b)=>a.start-b.start)) {
            const lane=rows.get(item.category);
            if(!lane || !width || item.end<start || item.start>start+span)continue;
            count+=item.runs;
            const left=(Math.max(start,item.start)-start)*width/span;
            const right=(Math.min(start+span,item.end)-start)*width/span;
            const hitWidth=Math.max(44,right-left);
            const x=clamp((left+right-hitWidth)/2,0,width-hitWidth);
            let target=lastByLane.get(lane);
            if (!target || x>=target.end) {
                target={lane,x,end:x+hitWidth,marks:[]};
                lastByLane.set(lane,target);
                targets.push(target);
            }
            target.end=Math.max(target.end,x+hitWidth);
            target.marks.push({item,left,right});
        }
        const placed=new Map();
        for(const {lane,x,end,marks} of targets) {
            const id=String(marks[0].item.id);
            let bar=current.get(id);
            if(!bar) {
                bar=make('button',undefined,'trigger-bar');
                bar.dataset.id=id;
                bar.setAttribute('aria-haspopup','dialog');
            }
            // Resizing may split a shared target. Keep keyboard order chronological.
            const before=placed.has(lane)?placed.get(lane).nextElementSibling:lane.firstElementChild;
            if(bar!==before)lane.insertBefore(bar,before);
            placed.set(lane,bar);
            current.delete(id);
            bar.style.left=x+'px';
            bar.style.width=(end-x)+'px';
            while(bar.childElementCount>marks.length)bar.lastElementChild.remove();
            marks.forEach(({item,left,right},i)=>{
                const mark=bar.children[i] || make('span',undefined,'interval-mark');
                const markWidth=Math.max(2,right-left);
                mark.style.left=clamp(left-x,0,end-x-markWidth)+'px';
                mark.style.width=markWidth+'px';
                mark.classList.toggle('grouped',item.runs>1);
                if(!mark.parentNode)bar.append(mark);
            });
            bar.intervals=marks.map(m=>m.item);
            bar.title=bar.intervals.map(eventLabel).join(' · ');
            bar.setAttribute('aria-label',t('Event preview')+' · '+bar.title);
            bar.classList.toggle('grouped',marks.length>1 || marks[0].item.runs>1);
            bar.setAttribute('aria-expanded',String(bar.intervals.some(item=>item.id===selected)));
        }
        for(const node of current.values())node.remove();
        const names=mode==='cv'?['Change intervals','No changes in this range']:
            mode==='direct'?['VLM answers','No answers in this range']:['Trigger intervals','No triggers in this range'];
        el('count').textContent=count?t(names[0])+' · '+count:t(names[1]);
        el('scope').textContent=mode==='cv'?t('Minimum area')+' '+scenePreview.limit+'% · '+t('This tab only'):mode==='direct'?t('Only this tab keeps “No” answers'):'';
    }
    function scheduleDraw(){
        if(redraw || drag || document.hidden || !live || document.body.dataset.page!=='monitor')return;
        redraw=setTimeout(()=>{
            redraw=0;
            if(!drag && live && !describing && !document.hidden && document.body.dataset.page==='monitor'){
                start=latest();scale();draw();
            }
        },400);
    }
    async function load() {
        if(describing || !camera.value || document.hidden || document.body.dataset.page!=='monitor' || drag)return;
        const v=++version;
        controller?.abort();
        controller=new AbortController();
        const params=new URLSearchParams({source_id:camera.value,start,end:start+span,
            bins:clamp(Math.floor(axis.clientWidth/15),12,240)});
        try {
            const response=await fetch('/api/monitor/timeline?'+params,{signal:controller.signal});
            if(!response.ok)throw Error();
            const data=await response.json();
            if(v!==version || drag)return;
            server=data.intervals;
            footage=data.footage || [];
            draw();
        } catch(e) {
            if(v===version && e.name!=='AbortError')el('count').textContent=t('Timeline unavailable');
        }
    }
    function move(target, follow=false) {
        live=follow || Math.abs(target-latest())<.5;
        start=live?latest():clamp(target,earliest(),furthest());
        version++;
        scale();draw();
        clearTimeout(timer);
        timer=setTimeout(load,90);
    }
    const record=el('record');
    let recording, switching=false, requestId=0;
    const sourceName=id=> {
        const source=state.sources.find(s=>s.id===id);
        return source ? i18n.sourceLabel(source) : id;
    };
    function paintRecording() {
        const config=recording?.config;
        const active=config?.enabled && config.source_id===camera.value && config.mode==='loop';
        const writing=active && recording.writing && !recording.error;
        const indicator=document.getElementById('recording-indicator');
        const otherSource=config?.enabled && config.source_id!==state.selectedSourceId;
        const label=!recording?'…':!config?.enabled?t('Recording is off'):
            recording.error?t('Check recording'):recording.writing?t('Recording'):t('Waiting for the first recording…');
        indicator.textContent=otherSource ? sourceName(config.source_id)+' · '+label : label;
        indicator.dataset.state=!config?.enabled?'off':recording.writing && !recording.error?'writing':'waiting';
        record.disabled=switching;
        record.dataset.state=writing?'writing':active?'waiting':'off';
        record.textContent=t(switching?'Applying…':writing?'Loop recording on':active ?
            (recording.error?'Check recording':'Waiting for the first recording…'):'Start loop recording');
        record.title=active ? t(recording.error || 'Stop recording') : t('Start loop recording');
    }
    async function refreshRecording() {
        if(switching || document.hidden || document.body.dataset.page!=='monitor')return;
        const id=++requestId;
        try {
            const response=await fetch('/api/archive/recording');
            if(!response.ok)throw Error();
            const result=await response.json();
            if(id===requestId){recording=result;paintRecording();}
        } catch {
            if(id===requestId){recording=null;paintRecording();record.textContent=t('Check recording');document.getElementById('recording-indicator').textContent=t('Check recording');}
        }
    }
    async function changeRecording(source, startOnly=false) {
        if(switching)return;
        if(!recording)await refreshRecording();
        if(!recording)return uiActions.notice('Request failed');
        const config=recording.config;
        const active=config?.enabled && config.source_id===source && config.mode==='loop';
        if(active && startOnly)return uiActions.notice(recording.error || 'Loop recording on');
        switching=true;requestId++;paintRecording();
        try {
            if(active && recording.error)await uiActions.notice(recording.error);
            const result=await uiActions.record({config,source,mode:'loop',enabled:!active,
                label:sourceName(source),previous:recording.label || config?.source_id,
                ready:state.sources.some(s=>s.id===source && s.ready===true)});
            if(result)recording=result;
        } catch(e) { await uiActions.notice(e.message); }
        finally { switching=false;paintRecording();refreshRecording(); }
    }
    record.onclick=()=>changeRecording(camera.value);
    setInterval(refreshRecording,6000);
    document.addEventListener('visibilitychange',refreshRecording);
    refreshRecording();
    function eventLabel(item) {
        return titleOf(item.category)+' · '+time(item.start,'full')+' – '+time(item.end,'full')+' × '+item.runs;
    }
    function chooseInterval(bar,stamp) {
        const open=item=>reveal(item,[item.id],0,stamp);
        if(bar.intervals.length===1)return open(bar.intervals[0]);
        const {box,body}=uiActions.dialog('Event preview');
        body.classList.add('interval-picker');
        for(const item of bar.intervals) {
            const choice=make('button',eventLabel(item));
            choice.onclick=()=>{box.close();open(item);};
            body.append(choice);
        }
        box.showModal();
    }
    document.addEventListener('embedding-review',({detail})=>{
        if(detail.source!==camera.value || !Number.isFinite(detail.stamp) || describing || mode==='cv')return;
        reveal({local:true,id:'image-'+detail.stamp,start:detail.stamp,end:detail.stamp,category:'sample'});
    });
    function reveal(group, ids=[group.id], index=0, stamp) {
        const v=++ticket, source=camera.value, id=ids[index];
        selected=group.id;
        // Snapshot the visible run. A live answer can keep growing during playback.
        const local=group.local?{...group}:null;
        // A long run may span days. Preview the tapped moment, or the first
        // visible instant for a keyboard selection. Keep the full span in details.
        if(local && local.end-local.start>60){
            const first=Math.max(local.start,start), last=Math.min(local.end,start+span);
            local.start=local.end=clamp(stamp??first,first,last);
        }
        axis.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded','false');
        for(const bar of axis.querySelectorAll('.trigger-bar')) {
            if(bar.intervals.some(item=>item.id===group.id))bar.setAttribute('aria-expanded','true');
        }
        const label=titleOf(group.category)+' · '+camera.selectedOptions[0].textContent;
        const detail=make('section');
        detail.id='timeline-detail';
        detail.hidden=true;
        eventReview.open({label,setup:()=>changeRecording(source,true),
            preview:{detail,color:(kinds[group.category]||kinds.custom)[1],
                     url:group.local?null:'/api/monitor/timeline/'+id+'/thumbnail',
                     close:()=>{if(v===ticket)closeDetails();}},
            async read(signal,refresh) {
                if(group.local){
                    const {start,end}=local;
                    const params=new URLSearchParams({source_id:source,start:start-10,end:end+10});
                    const response=await fetch('/api/archive/playback?'+params,{signal});
                    if(!response.ok || v!==ticket)throw Error();
                    const config=recording?.config;
                    const active=config?.enabled && config.mode==='loop' && config.source_id===source;
                    if(!refresh){
                        const lines=[time(group.start,'full')+' – '+time(group.end,'full')];
                        if(local.category==='motion')lines.push(t('Largest changed area')+' '+local.peak.toFixed(2)+'%');
                        detail.append(make('p',lines.join(' · ')));detail.hidden=false;
                    }
                    return MonitorIntervals.review(await response.json(),start,end,!!active,now());
                }
                const response=await fetch('/api/monitor/timeline/'+id,{signal});
                if(!response.ok)throw Error();
                const row=await response.json();
                if(v!==ticket || row.source!==source)throw Error();
                if(!refresh)renderDetail(row);
                return row.review;
            }
        });
        function renderDetail(row) {
            const actions=make('div',undefined,'timeline-detail-actions');
            if(group.runs>1) {
                const prev=make('button',t('Previous event')), next=make('button',t('Next event'));
                prev.disabled=index===0; next.disabled=!row.next || index+1>=group.runs;
                prev.onclick=()=>reveal(group,ids,index-1);
                next.onclick=()=>{ids[index+1]=row.next;reveal(group,ids,index+1);};
                actions.append(prev,make('span',(index+1)+' / '+group.runs),next);
            }
            const more=make('details');
            const stats=[t('Trigger samples')+' '+row.samples, row.model, t('Last inference')+' '+row.latency+' ms'];
            if(row.peak!=null)stats.push(t('Peak score')+' '+(100*row.peak).toFixed(1));
            more.append(make('summary',t('Event details')),make('p',time(row.start,'full')+' – '+time(row.end,'full')),
                        make('p',stats.join(' · ')));
            if(row.playback!=null) {
                const a=make('a',t('Recordings'));
                a.href='/archive?'+new URLSearchParams({source_id:row.source,at:row.playback});
                more.append(a);
            }
            if(actions.childElementCount)detail.append(actions);
            detail.append(more);
            detail.hidden=false;
        }
    }
    el('ranges').onclick=e=>{
        const button=e.target.closest('[data-hours]');
        if(!button)return;
        const center=start+span/2;
        span=Number(button.dataset.hours)*3600;
        for(const b of el('ranges').children)b.setAttribute('aria-pressed',String(b===button));
        move(center-span/2,live);
    };
    el('prev').onclick=()=>move(start-span/2);
    el('next').onclick=()=>move(start<latest()-.5?Math.min(start+span/2,latest()):furthest());
    el('live').onclick=()=>move(0,true);
    el('handle').onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        move(e.key==='Home'?earliest():start+(e.key==='ArrowLeft'?-.15:.15)*span,e.key==='End');
    };
    axis.addEventListener('pointerdown',e=>{
        if(describing || e.button!==0 || !e.isPrimary || drag)return;
        drag={id:e.pointerId,x:e.clientX,width:axis.clientWidth,dx:0,moved:false};
    });
    let animation=0, suppress=false;
    axis.addEventListener('pointermove',e=>{
        if(!drag || drag.id!==e.pointerId)return;
        const dx=e.clientX-drag.x;
        if(!drag.moved && Math.abs(dx)<5)return;
        if(!drag.moved) {
            drag.moved=true;
            axis.setPointerCapture(e.pointerId);
            axis.classList.add('dragging');
        }
        drag.dx=clamp(dx,(start-furthest())*drag.width/span,(start-earliest())*drag.width/span);
        if(!animation)animation=requestAnimationFrame(()=>{
            animation=0;
            if(drag)plane.style.transform='translateX('+drag.dx+'px)';
        });
    });
    function drop(e) {
        if(!drag || drag.id!==e.pointerId)return;
        const d=drag;drag=null;
        plane.style.transform='';
        axis.classList.remove('dragging');
        if(!d.moved)return;
        suppress=true;setTimeout(()=>suppress=false,0);
        if(e.type!=='pointercancel')move(start-d.dx*span/d.width);
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,drop);
    axis.onclick=e=>{
        const bar=e.target.closest('.trigger-bar');
        if(!describing && !suppress && bar){
            const rect=axis.getBoundingClientRect();
            chooseInterval(bar,e.detail?start+(e.clientX-rect.left)*span/rect.width:undefined);
        }
    };
    camera.onchange=()=>{eventReview.close();closeDetails();paintRecording();footage=[];server=[];move(start,live);};
    function sources() {
        const list=state.sources.length?[...state.sources]:[{id:state.selectedSourceId,label:state.selectedSourceLabel}];
        for(const id of historical) {
            if(!list.some(s=>s.id===id))list.push({id,label:id+' · '+t('Offline')});
        }
        const key=JSON.stringify(list.map(s=>[s.id,i18n.sourceLabel(s)]));
        if(sourceKey===key && focus===state.selectedSourceId)return;
        const chosen=focus===state.selectedSourceId?camera.value:state.selectedSourceId;
        sourceKey=key;focus=state.selectedSourceId;
        camera.replaceChildren(...list.map(s=>new Option(i18n.sourceLabel(s),s.id)));
        if(list.some(s=>s.id===chosen))camera.value=chosen;
        camera.onchange();
    }
    function applyMode(){
        const next=scenePreview.selected?'cv':settings.mode;
        const labels=['cv','direct','describe'].includes(next)?[]:
            (settings.custom_scenarios||[]).map(r=>'custom:'+r.name);
        const signature=JSON.stringify([next,labels]);
        if(lastMode===signature)return;
        lastMode=signature;
        if(next!==mode){
            history.break();
            controller?.abort();version++;
            clearTimeout(timer);clearTimeout(redraw);redraw=0;
            drag=null;plane.style.transform='';axis.classList.remove('dragging');
            eventReview.close();closeDetails();server=[];
        }
        mode=next;saved=labels;describing=mode==='describe';
        const timeline=document.getElementById('event-timeline');
        timeline.dataset.mode=mode;
        timeline.classList.toggle('recording-only',describing);
        for(const panel of timeline.querySelectorAll('#timeline-ranges,.timeline-nav,.timeline-grid')) {
            panel.inert=describing;
            for(const button of panel.querySelectorAll('button'))button.disabled=describing;
        }
        i18n.text(el('title'),mode==='cv'?'Change intervals':mode==='direct'?'VLM answers':
            describing?'Loop recording':'Event timeline');
        if(describing)draw();
        else move(start,live);
    }
    document.addEventListener('cv-mode',applyMode);
    document.addEventListener('cv-limit',()=>{if(mode==='cv')scheduleDraw();});
    document.addEventListener('cv-interval',({detail:d})=>{
        if(mode!=='cv')return;
        if(d.alert){
            history.add(d.source,'motion',d.stamp,1.25,d.limit,{peak:d.area});
            if(camera.value===d.source)scheduleDraw();
        }else history.break(d.source);
    });
    document.addEventListener('monitor-status',({detail:data})=>{
        settings=data.decision_settings;
        applyMode();
        sources();
        if(mode==='direct'){
            const revision=history.revision;
            history.answers(data);
            if(history.revision!==revision)scheduleDraw();
        }
    });
    async function historyCameras() {
        try {
            const r=await fetch('/api/monitor/timeline/cameras');
            if(r.ok){historical=(await r.json()).cameras;sources();}
        } catch { /* Offline history is optional when viewing live cameras. */ }
    }
    let sourceIds='';
    document.addEventListener('camera-list',()=>{
        sources();
        const ids=JSON.stringify(state.sources.map(s=>s.id));
        if(sourceIds!==ids){sourceIds=ids;historyCameras();}
    });
    document.addEventListener('language-changed',()=>{paintRecording();closeDetails();sources();scale();draw();});
    const refresh=()=>{
        if(describing || drag || document.hidden || document.body.dataset.page!=='monitor' || document.querySelector('.event-review[open]'))return;
        if(live)start=latest();
        scale();load();
    };
    new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(refresh,100);}).observe(axis);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('hashchange',refresh);
    setInterval(()=>{if(!describing && !document.hidden && !drag)marker();},1000);
    setInterval(()=>{if(live)refresh();},5000);
    move(0,true);sources();
})();

// Keep the exact server limit until the user edits the amount. Switching units
// alone must never round the saved value or evict the oldest clip.
(() => {
    const get = id => document.getElementById('recording-'+id);
    const input=get('limit'), unit=get('unit'), usage=get('usage'), fill=get('fill');
    const t = key => i18n.t(key);
    let info, shown, saving=false, version=0;
    const amount = bytes => Number((bytes/Number(unit.value)).toFixed(unit.value==='1048576'?2:4));
    function lock(value) { input.disabled=unit.disabled=value; }
    function paint() {
        if (!info) return;
        input.min=info.min_bytes/unit.value;
        input.max=info.max_bytes/unit.value;
        input.value=amount(info.limit_bytes);
        shown=input.value;
        fill.max=info.limit_bytes;
        fill.value=info.used_bytes;
        fill.hidden=false;
        usage.textContent=t('Storage used')+' '+amount(info.used_bytes)+' / '+shown+' '+unit.selectedOptions[0].textContent;
        lock(false);
    }
    window.refreshRecordingLimit=async () => {
        if (saving) return;
        const ticket=++version;
        lock(true);
        try {
            const response=await fetch('/api/archive/capacity');
            if (!response.ok) throw Error();
            const data=await response.json();
            if (ticket!==version) return;
            info=data;
            paint();
        } catch {
            if (ticket===version) usage.textContent=t('Request failed');
        }
    };
    async function save() {
        if (!info || saving || input.value===shown) return;
        const bytes=Math.round(input.valueAsNumber*unit.value);
        if (!Number.isSafeInteger(bytes) || bytes<info.min_bytes || bytes>info.max_bytes) {
            const range=input.min+' – '+input.max+' '+unit.selectedOptions[0].textContent;
            paint();
            return uiActions.ask('Storage limit',range);
        }
        if (bytes===info.limit_bytes) return paint();
        const change={limit_bytes:bytes,expected_bytes:info.limit_bytes};
        saving=true;
        lock(true);
        try {
            for (;;) {
                const r=await fetch('/api/archive/capacity',{method:'POST',headers:{'Content-Type':'application/json'},
                    body:JSON.stringify(change)});
                const data=await r.json();
                if (r.ok) { info=data; break; }
                if (r.status!==409) throw Error();
                info=data;
                if (!data.confirmation || change.confirm) {
                    await uiActions.notice('Storage limit changed');
                    break;
                }
                const warning=t('This will remove the oldest {count} clips.').replace('{count}',data.confirmation.count);
                if (!await uiActions.ask('Reduce storage limit?',warning,'Reduce limit')) break;
                change.confirm=data.confirmation;
            }
        } catch { await uiActions.notice('Request failed'); }
        finally { saving=false; paint(); }
    }
    input.onchange=save;
    input.onkeydown=e=>{
        if (e.key==='Enter') input.blur();
        if (e.key==='Escape') { paint(); input.blur(); }
    };
    unit.onchange=paint;
    document.addEventListener('language-changed',()=>{if (!saving && input!==document.activeElement) paint();});
})();
