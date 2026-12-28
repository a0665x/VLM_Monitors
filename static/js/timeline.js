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
        if (format === 'full' || (format === 'clock' && span<600)) options.second = '2-digit';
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
    const all='@all';
    const allSources=()=>[...camera.options].map(o=>o.value).filter(id=>id!==all);
    const titleOf = key => key.startsWith('camera:')?sourceName(key.slice(7)):
        key.startsWith('custom:')?key.slice(7):t(kinds[key][0]);
    const order = () => mode===all?allSources().map(id=>'camera:'+id):mode==='cv'?['motion']:mode==='direct'?['yes','no']:describing?[]:[...new Set([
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
        const step=[1,2,5,10,15,30,60,120,300,600,900,1800,3600,7200,10800,21600,43200,86400,172800,259200]
            .find(x => x*width/span >= (span>86400 ? 80 : 62)) || 259200;
        const ticks=document.createDocumentFragment();
        const offset=new Date(start*1000).getTimezoneOffset()*60;
        for(let ts=Math.ceil((start-offset)/step)*step+offset;ts<start+span;ts+=step) {
            const format=step>=86400?'day':span>86400?'date':'clock';
            const room=(start+span-ts)*width/span, untilNow=(now()-ts)*width/span;
            const labelWidth=format==='date'?98:span<600?60:50;
            const visible=room>=labelWidth && (untilNow< -26 || untilNow>labelWidth+21);
            const tick=make('span',visible?time(ts,format):'');
            tick.style.left=percent(ts);
            ticks.append(tick);
        }
        el('ticks').replaceChildren(ticks);
        const format=span<600?'full':'date';
        el('period').textContent=time(start,format)+' – '+time(start+span,format);
        for(const b of el('ranges').children)b.setAttribute('aria-pressed',String(Number(b.dataset.hours)*3600===span));
        el('zoom-in').disabled=span<=10;
        el('zoom-out').disabled=span>=604800;
        el('live').setAttribute('aria-pressed',String(live));
        el('prev').disabled=start<=earliest()+1;
        el('next').disabled=start>=furthest()-.5;
        uiActions.reason(el('prev'),el('prev').disabled?'Only the last seven days of event history are available.':'');
        uiActions.reason(el('next'),el('next').disabled?'You are viewing the latest events. Drag right to see earlier times.':'');
        marker();
    }
    function drawFootage() {
        el('footage').hidden=mode===all;
        el('available').hidden=mode===all;
        if(mode===all)return;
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
        embeddingChart.sync(mode===all || mode==='off'?'':mode,camera.value,start,start+span);
        if(mode===all){
            items=allSources().flatMap(source=>{
                const rows=server.filter(item=>item.source===source);
                return ['cv','direct','jev'].flatMap(kind=>history.visible(kind,source,start,start+span,rows))
                    .map(item=>({...item,source}));
            });
        }else items=history.visible(mode,camera.value,start,start+span,server);
        drawFootage();
        const labels=el('labels'), lanes=el('lanes');
        const keys=order();
        const key=JSON.stringify(keys) + i18n.language + (mode===all?sourceKey:'');
        if (labels.dataset.key!==key) {
            labels.dataset.key=key;
            labels.replaceChildren(make('div',t(mode===all?'Choose camera':mode==='direct'?'Answer':'Event type')));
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
            const lane=rows.get(mode===all?'camera:'+item.source:item.category);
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
            // Server groups know which individual runs overlap. For local
            // samples use only closed clips returned for the selected camera.
            const video=item.video ?? footage.some(r=>(mode!==all || r.source===item.source) && r.start<=item.end && r.end>item.start);
            target.marks.push({item:{...item,video},left,right});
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
                if(mode===all)mark.style.setProperty('--lane-color',(kinds[item.category]||kinds.custom)[1]);
                else mark.style.removeProperty('--lane-color');
                mark.classList.toggle('grouped',item.runs>1);
                mark.classList.toggle('recorded',!!item.video);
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
        el('scope').textContent=mode==='cv'?t('Detection sensitivity')+' · '+scenePreview.sensitivity():
            mode==='direct'?t('Only this tab keeps “No” answers'):'';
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
        if(mode==='cv')params.set('mode','cv');
        try {
            const overview=mode===all;
            if(overview)params.set('mode','all');
            const sources=overview?allSources():[camera.value];
            const signal=controller.signal;
            const windows=await Promise.all(sources.map(async source=>{
                const query=new URLSearchParams(params);
                query.set('source_id',source);
                const response=await fetch('/api/monitor/timeline?'+query,{signal});
                if(!response.ok)throw Error();
                const data=await response.json();
                const identify=row=>({...row,source});
                return {events:data.intervals.map(identify),footage:(data.footage||[]).map(identify)};
            }));
            if(v!==version || drag)return;
            server=windows.flatMap(w=>w.events);
            footage=windows.flatMap(w=>w.footage);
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
    let recording, switching=false, requestId=0, clockOffset=0;
    const sourceName=id=> {
        const source=state.sources.find(s=>s.id===id);
        return source ? i18n.sourceLabel(source) : id;
    };
    const recordingFor=id=>recording?.recordings?recording.recordings[id]:recording;
    function paintRecording() {
        for(const [id,tile] of tiles){
            const row=recordingFor(id);
            const active=row?.config?.enabled && row.config.source_id===id;
            const status=active ? row.error?'error':row.writing?'writing':'waiting' : 'off';
            if(tile.dataset.recording!==status)tile.dataset.recording=status;
            const dot=tile.querySelector('.source-recording');
            dot.hidden=!active;
            dot.title=t(row?.error?'Check recording':row?.writing?'Recording':'Waiting for the first recording…');
            dot.setAttribute('aria-label',dot.title);
        }
        const current=recordingFor(camera.value);
        const config=current?.config;
        const active=config?.enabled && config.source_id===camera.value && config.mode==='loop';
        const writing=active && current.writing && !current.error;
        const indicator=document.getElementById('recording-indicator');
        const focus=recordingFor(state.selectedSourceId);
        const label=!recording?'…':!focus?.config?.enabled?t('Recording is off'):
            focus.error?t('Check recording'):focus.writing?t('Recording'):t('Waiting for the first recording…');
        indicator.textContent=focus?.config?.enabled && focus.config.source_id!==state.selectedSourceId ?
            sourceName(focus.config.source_id)+' · '+label : label;
        indicator.dataset.state=!focus?.config?.enabled?'off':focus.writing && !focus.error?'writing':'waiting';
        record.hidden=camera.value===all;
        record.disabled=switching || camera.value===all;
        record.dataset.state=writing?'writing':active?'waiting':'off';
        record.textContent=t(switching?'Applying…':writing?'Loop recording on':active ?
            (current.error?'Check recording':'Waiting for the first recording…'):'Start loop recording');
        record.title=active ? t(current.error || 'Stop recording') : t('Start loop recording');
    }
    async function refreshRecording() {
        if(switching || document.hidden || (document.body.dataset.page!=='monitor' && !scenePreview.running))return;
        const id=++requestId;
        try {
            const sent=now();
            const response=await fetch('/api/archive/recording');
            if(!response.ok)throw Error();
            const result=await response.json();
            if(id===requestId){
                if(Number.isFinite(result.server_time))clockOffset=result.server_time-(now()+sent)/2;
                recording=result;paintRecording();
            }
        } catch {
            if(id===requestId){recording=null;paintRecording();record.textContent=t('Check recording');document.getElementById('recording-indicator').textContent=t('Check recording');}
        }
    }
    async function changeRecording(source, startOnly=false) {
        if(switching)return;
        if(!recording)await refreshRecording();
        if(!recording)return uiActions.notice('Request failed');
        const current=recordingFor(source);
        const config=current?.config;
        const active=config?.enabled && config.source_id===source && config.mode==='loop';
        if(active && startOnly)return uiActions.notice(current.error || 'Loop recording on');
        switching=true;requestId++;paintRecording();
        try {
            if(active && current.error)await uiActions.notice(current.error);
            const result=await uiActions.record({config,source,mode:'loop',enabled:!active,independent:!!recording.recordings,
                label:sourceName(source),previous:current?.label || config?.source_id,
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
        return (mode===all?sourceName(item.source)+' · ':'')+titleOf(item.category)+' · '+time(item.start,'full')+' – '+time(item.end,'full')+' × '+item.runs+
            ' · '+t(item.video?'Video available':'No recording at this time');
    }
    function chooseInterval(bar,stamp) {
        const open=item=>reveal(item,[item.id],0,stamp);
        if(bar.intervals.length===1)return open(bar.intervals[0]);
        const {box,body}=uiActions.dialog('Event preview');
        body.classList.add('interval-picker');
        for(const item of bar.intervals) {
            const choice=make('button');
            i18n.text(choice,()=>eventLabel(item));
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
        const v=++ticket, source=group.source || camera.value, id=ids[index];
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
        const label=()=>titleOf(group.category)+' · '+sourceName(source);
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
                    const config=recordingFor(source)?.config;
                    const active=config?.enabled && config.mode==='loop' && config.source_id===source;
                    if(!refresh){
                        const summary=make('p');
                        i18n.text(summary,()=>{
                            const lines=[time(group.start,'full')+' – '+time(group.end,'full')];
                            if(local.category==='motion')lines.push(t('Detection sensitivity')+' · '+scenePreview.sensitivity(local.level));
                            return lines.join(' · ');
                        });
                        detail.append(summary);detail.hidden=false;
                    }
                    return MonitorIntervals.review(await response.json(),start,end,!!active,now()+clockOffset);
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
            const summary=make('p'),range=make('p');
            i18n.text(summary,()=>{
                const stats=[t('Trigger samples')+' '+row.samples, row.model, t('Last inference')+' '+row.latency+' ms'];
                if(row.peak!=null)stats.push(t('Peak score')+' '+(100*row.peak).toFixed(1));
                return stats.join(' · ');
            });
            i18n.text(range,()=>time(row.start,'full')+' – '+time(row.end,'full'));
            more.append(make('summary',t('Event details')),range,summary);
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
    function zoom(factor,fraction=.5){
        if(drag || describing)return;
        const previous=span;
        span=clamp(previous*factor,10,604800);
        if(span!==previous)move(start+(previous-span)*fraction);
    }
    axis.addEventListener('wheel',e=>{
        if(!(e.ctrlKey || e.metaKey) || describing || !e.deltaY)return;
        e.preventDefault();
        const rect=axis.getBoundingClientRect();
        const delta=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?240:1);
        zoom(2**clamp(delta/240,-1,1),clamp((e.clientX-rect.left)/rect.width,0,1));
    },{passive:false});
    el('zoom-in').onclick=()=>zoom(.5);
    el('zoom-out').onclick=()=>zoom(2);
    el('ranges').onclick=e=>{
        const button=e.target.closest('[data-hours]');
        if(!button)return;
        const center=start+span/2;
        span=Number(button.dataset.hours)*3600;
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
    camera.onchange=()=>{applyMode();eventReview.close();closeDetails();paintRecording();footage=[];server=[];move(start,live);};
    function sources(translateOnly=false) {
        const list=state.sources.length?[...state.sources]:[{id:state.selectedSourceId,label:state.selectedSourceLabel}];
        for(const id of historical) {
            if(!list.some(s=>s.id===id))list.push({id,label:id+' · '+t('Offline')});
        }
        const key=JSON.stringify(list.map(s=>[s.id,i18n.sourceLabel(s)]));
        if(sourceKey===key && focus===state.selectedSourceId)return;
        const chosen=camera.value===all || focus===state.selectedSourceId?camera.value:state.selectedSourceId;
        sourceKey=key;focus=state.selectedSourceId;
        camera.replaceChildren(...list.map(s=>new Option(i18n.sourceLabel(s),s.id)));
        if(list.length>1)camera.add(new Option(t('All cameras'),all));
        if([...camera.options].some(o=>o.value===chosen))camera.value=chosen;
        if(translateOnly!==true || camera.value!==chosen)camera.onchange();
    }
    function applyMode(){
        const next=camera.value===all?all:cameraView.routed() && state.sources.some(s=>s.id===camera.value)?
            cameraView.mode(camera.value):scenePreview.selected?'cv':settings.mode;
        const labels=['cv','direct','describe'].includes(next)?[]:
            (settings.custom_scenarios||[]).map(r=>'custom:'+r.name);
        const signature=JSON.stringify([next,labels]);
        if(lastMode===signature)return;
        lastMode=signature;
        if(next!==mode){
            if(!cameraView.routed())history.break();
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
    document.addEventListener('cv-mode',()=>{applyMode();if(scenePreview.selected)refreshRecording();});
    document.addEventListener('cv-limit',()=>{if(mode==='cv')scheduleDraw();});
    // Capture the onset promptly, then checkpoint long intervals and flush on close.
    // Reordered writes only extend the same event. Never queue video or pixel data.
    async function saveMotion(row,closing=false){
        if(!row?.session || row.category!=='motion' || row.sent===row.end ||
            (!closing && row.sent!=null && row.end-row.sent<2))return;
        const {id,source,start,end,level,session}=row;
        row.sent=end;
        const warning=document.getElementById('scene-save-error');
        try{
            const response=await fetch('/api/archive/motion',{method:'POST',keepalive:true,
                headers:{'Content-Type':'application/json'},
                body:JSON.stringify({id,source_id:source,start,end,level,session})});
            if(response.status===409){refreshRecording();return;}
            if(!response.ok)throw Error();
            warning.hidden=true;
        }catch{
            if(row.sent===end)row.sent=null;
            warning.hidden=false;
        }
    }
    document.addEventListener('cv-interval',({detail:d})=>{
        if(!cameraView.routed() && mode!=='cv')return;
        const previous=history.open.get(d.source);
        if(d.alert){
            const current=recordingFor(d.source);
            const config=current?.config;
            const session=config?.enabled && config.source_id===d.source ? current.motion_session : null;
            const stamp=d.stamp+clockOffset;
            const measurement={level:d.level,start:(d.start??d.stamp)+clockOffset};
            if(previous && (previous.session!==session || stamp-previous.end>1.25)){
                saveMotion(previous,true);
                history.break(d.source);
                measurement.start=stamp;
            }
            if(session && !history.open.has(d.source)){
                const bytes=crypto.getRandomValues(new Uint8Array(16));
                measurement.id='cv-'+Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
            }
            const row=history.add(d.source,'motion',stamp,1.25,session,measurement);
            saveMotion(row);
            if(camera.value===d.source || camera.value===all)scheduleDraw();
        }else if(previous){
            saveMotion(previous,true);
            history.break(d.source);
        }
    });
    document.addEventListener('monitor-status',({detail:data})=>{
        settings=data.decision_settings;
        applyMode();
        sources();
        if(cameraView.routed() || mode==='direct'){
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
        paintRecording();
        sources();
        const ids=JSON.stringify(state.sources.map(s=>s.id));
        if(sourceIds!==ids){sourceIds=ids;historyCameras();}
    });
    document.addEventListener('language-changed',()=>{paintRecording();sources(true);scale();draw();});
    const refresh=()=>{
        if(describing || drag || document.hidden || document.body.dataset.page!=='monitor' || document.querySelector('.event-review[open]'))return;
        if(live)start=latest();
        scale();load();
    };
    new ResizeObserver(()=>{
        if(!axis.clientWidth || describing)return;
        scale();draw();
        clearTimeout(timer);
        timer=setTimeout(refresh,100);
    }).observe(axis);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('hashchange',refresh);
    document.addEventListener('recording-limit-changed',()=>{
        footage=[];server=[];version++;
        draw();refresh();
    });
    setInterval(()=>{if(!describing && !document.hidden && !drag)marker();},1000);
    // A close-up freezes the viewport, not the availability of nearby video.
    setInterval(()=>{if(live || start+span>now()-30)refresh();},5000);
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
    function warning({confirmation:c,server_time}){
        const lang=i18n.language;
        const date=stamp=>new Date(stamp*1000).toLocaleString(lang,{dateStyle:'medium',timeStyle:'medium'});
        const age=Math.max(0,server_time-c.end);
        const [unit,scale]=age>=86400?['day',86400]:age>=3600?['hour',3600]:age>=60?['minute',60]:['second',1];
        const relative=new Intl.RelativeTimeFormat(lang).format(-Math.floor(age/scale),unit);
        const mb=bytes=>(bytes/1048576).toLocaleString(lang,{maximumFractionDigits:2})+' MB';
        return [t('Storage limit')+' · '+mb(c.limit_bytes),
            t('This will remove the oldest {count} clips.').replace('{count}',c.count)+' ('+mb(c.bytes)+')',
            date(c.start)+' – '+date(c.end)+' ('+relative+')',
            t('Deleted video cannot be recovered.')].join('\n');
    }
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
                if (r.ok) {
                    info=data;
                    document.dispatchEvent(new Event('recording-limit-changed'));
                    showToast('Storage limit updated');
                    break;
                }
                if (r.status!==409) throw Error();
                info=data;
                if (!data.confirmation || change.confirm) {
                    await uiActions.notice('Storage limit changed');
                    break;
                }
                if (!await uiActions.ask('Reduce storage limit?',()=>warning(data),'Reduce limit')) break;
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
