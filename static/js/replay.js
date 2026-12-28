/* A single wall-clock cursor for recorded video, sampled frames and AI events. */
(() => {
    const el = id => document.getElementById(id);
    const tr = key => window.i18n.t(key);
    const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
    const clock = ts => new Date(ts * 1000).toLocaleTimeString(i18n.language, {
        hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
    });
    const make = (tag, value, cls) => {
        const n = document.createElement(tag);
        if (value !== undefined) n.textContent = value;
        if (cls) n.className = cls;
        return n;
    };
    const names = {person:'Person', baby:'Baby distress', fire:'Fire', smoke:'Smoke', pet:'Pets', custom:'Custom', motion:'Motion change'};
    const categoryTitle = key => key.startsWith('custom:') ? key.slice(7) : tr(names[key] || key);
    const categories = event => event.categories.map(categoryTitle).join(' · ');
    const eventTime = event => clock(event.ts)+(event.end!=null?' – '+clock(event.end):'');
    const imageURL = id => '/api/archive/frame/' + encodeURIComponent(id);
    const video = el('playback-video'), image = el('playback-image'), seek = el('playback-seek');
    const zoom = el('playback-zoom'), badge = document.querySelector('.playback-badge');
    const kind = el('playback-kind');
    let availableClips = [], lastData;
    const note = document.querySelector('.playback-note');
    let clips = [], frames = [], events = [], dayStart = 0, dayEnd = 0;
    let first = 0, last = 0, cursor = 0, left = 0, right = 1, playing = false, timer;
    let active = null, frameIndex = 0, selected = '', detailVersion = 0, mediaVersion = 0;
    let signature = '', eventKey = '', eventLimit = 50, dragging = false;
    const rate = () => Number(el('playback-speed').value);
    const clipAt = ts => clips.find(c => c.start <= ts && ts < c.end);
    const enabled = () => clips.length > 0 || frames.length > 0;
    const pct = ts => 100 * (ts - left) / (right - left);
    const setNote = key => i18n.text(note, key);
    const defaultNote = () => clips.length ? 'Gaps in recording are skipped.' :
        frames.length ? 'Scene changes are kept. Quiet periods are condensed.' : '';
    function pause() {
        playing = false;
        clearTimeout(timer);
        video.pause();
        i18n.text(el('play-toggle'), 'Play');
    }
    function paintPosition(ts) {
        cursor = ts;
        if (!dragging && (ts < left || ts > right)) drawScale();
        seek.value = clamp(ts, left, right)-left;
        const label = clock(ts);
        seek.setAttribute('aria-valuetext', label);
        el('playback-time').textContent = label;
        el('playback-time').dateTime = new Date(ts * 1000).toISOString();
    }
    function drawScale() {
        const span = Number(zoom.value);
        left = span ? clamp(cursor - span/2, first, Math.max(first, last - span)) : first;
        right = Math.max(left + 1, span ? Math.min(last, left + span) : last);
        seek.min = 0;
        seek.max = right-left;
        seek.value = cursor-left;
        const intervals = [];
        for (const row of clips.length ? clips : frames) {
            const a = Math.max(left, row.start ?? row.ts);
            const b = Math.min(right, row.end ?? row.ts + 1);
            if (a > b) continue;
            const recent = intervals.at(-1);
            if (recent && a - recent.end <= .15) recent.end = Math.max(b, recent.end);
            else intervals.push({start:a, end:b});
        }
        el('recorded-spans').replaceChildren(...intervals.map(range => {
            const span = make('span');
            span.style.left = pct(range.start) + '%';
            span.style.width = Math.max(.25, pct(range.end)-pct(range.start)) + '%';
            return span;
        }));
        const ticks = Array.from({length:5}, (_,i) => make('time', enabled() ?
            clock(left + i * (right-left)/4) : ['00:00','06:00','12:00','18:00','24:00'][i]));
        el('ruler-ticks').replaceChildren(...ticks);
        // Closely spaced events share one marker. Each remains selectable in the list.
        const bands = events.filter(e=>e.end!=null && e.end>=left && e.ts<right).map(e=>{
            const band=make('span',undefined,'motion-band');
            const from=pct(Math.max(left,e.ts)), to=pct(Math.min(right,e.end));
            band.style.left=from+'%';
            band.style.width=(to-from)+'%';
            band.setAttribute('aria-hidden','true');
            return band;
        });
        const groups = [];
        const markerWidth = Math.max(44, el('event-markers').clientWidth);
        const minDistance = 44 / markerWidth * 100;
        for (const event of events) {
            if ((event.end??event.ts) < left || event.ts > right) continue;
            const x = Math.min(100-minDistance/2,Math.max(minDistance/2,pct(Math.max(event.ts,left))));
            if (groups.length && groups.at(-1).x - x < minDistance) groups.at(-1).items.push(event);
            else groups.push({x, items:[event]});
        }
        const markers = groups.map(({x, items}) => {
            const event = items.find(e => e.id===selected) || items[0];
            const btn = make('button', items.length>1 ? String(items.length) : '', 'marker');
            btn.style.left = x + '%';
            // Clamp the hit area at the ends, but point to the actual timestamp.
            const offset = (pct(Math.max(event.ts,left)) - x) * markerWidth / 100;
            btn.style.setProperty('--event-position', (22 + offset) + 'px');
            btn.type = 'button';
            btn.classList.toggle('selected', event.id===selected);
            btn.setAttribute('aria-label', tr('Events')+' · '+eventTime(event)+' · '+categories(event)+
                (items.length>1 ? ' ('+items.length+')' : ''));
            btn.onclick = () => {
                const current = items.findIndex(e => e.id===selected);
                openEvent(items[(current+1)%items.length], true);
            };
            return btn;
        });
        el('event-markers').replaceChildren(...bands,...markers);
    }
    function clearVideo() {
        mediaVersion++;
        video.onloadedmetadata = video.ontimeupdate = video.onended = video.onerror = null;
        if (active) {
            video.pause();
            video.removeAttribute('src');
            video.load();
        }
        video.hidden = true;
        active = null;
    }
    function fail() {
        pause();
        setNote('This recording has expired. Choose another moment.');
    }
    function playVideo() {
        const generation = mediaVersion;
        video.playbackRate = rate();
        video.play().catch(error => {
            if (generation===mediaVersion && error.name!=='AbortError') fail();
        });
    }
    function showClip(clip, ts) {
        clearTimeout(timer);
        image.hidden = true;
        el('playback-empty').hidden = true;
        badge.hidden = !kind.hidden;
        i18n.text(badge,'Recorded video');
        const target = clamp(ts, Math.max(dayStart,clip.start), Math.min(dayEnd,clip.end)-.001);
        paintPosition(target);
        const position = () => {
            video.currentTime = clamp(target-clip.start, 0, Math.max(0,video.duration-.025));
            video.playbackRate = rate();
            if (playing) playVideo();
        };
        if (active?.id === clip.id && video.readyState>=1 && !video.error) {
            position();
            return;
        }
        clearVideo();
        active = clip;
        video.hidden = false;
        video.onloadedmetadata = position;
        video.ontimeupdate = () => {
            if (!active || dragging || video.readyState<1) return;
            const now = clip.start + video.currentTime;
            if (now>=dayEnd) pause();
            paintPosition(Math.min(now, dayEnd-.001, clip.end));
        };
        video.onerror = fail;
        video.onended = () => {
            if (!playing) return;
            const next = clips[clips.findIndex(c => c.id===clip.id)+1];
            if (next && next.start<dayEnd) showClip(next,next.start);
            else pause();
        };
        video.src = '/api/archive/clip/'+encodeURIComponent(clip.id);
    }
    function showFrame(index) {
        const frame = frames[index];
        if (!frame) return;
        clearVideo();
        frameIndex = index;
        el('playback-empty').hidden = true;
        image.hidden = false;
        badge.hidden = !kind.hidden;
        i18n.text(badge,'Timelapse');
        image.onerror = fail;
        image.src = imageURL(frame.id);
        paintPosition(frame.ts);
        clearTimeout(timer);
        if (playing) timer = setTimeout(() => {
            if (frameIndex+1 >= frames.length) pause();
            else showFrame(frameIndex+1);
        }, 1000/rate());
    }
    function go(ts, autoplay=false, direction=0) {
        pause();
        if (!enabled()) return;
        playing = autoplay;
        if (playing) i18n.text(el('play-toggle'), 'Pause');
        setNote(defaultNote());
        if (clips.length) {
            const exact = clipAt(ts);
            const next = clips.find(c => c.start >= ts);
            const prev = clips.findLast(c => c.end<=ts);
            const clip = exact || (direction<0 ? prev || next : next || prev);
            if (!exact && next && prev) setNote('No video here. Moved to the nearest recording.');
            let target = ts;
            if (!exact && prev && next && !direction && ts-prev.end<next.start-ts) {
                showClip(prev, prev.end-.1);
                return;
            }
            if (clip === prev) target = prev.end-.1;
            showClip(clip, target);
        } else {
            let nearest=0;
            for (let i=1;i<frames.length;i++)
                if (Math.abs(frames[i].ts-ts)<Math.abs(frames[nearest].ts-ts)) nearest=i;
            showFrame(nearest);
        }
    }
    el('play-toggle').onclick = () => {
        if (playing) { pause(); return; }
        if (active && (video.ended || cursor>=last-.1)) { go(first,true); return; }
        playing = true;
        i18n.text(el('play-toggle'),'Pause');
        if (active) playVideo();
        else if (clips.length) go(cursor,true);
        else showFrame(frameIndex>=frames.length-1 ? 0 : frameIndex);
    };
    for (const [id,seconds] of [['skip-back',-10],['skip-forward',10]]) {
        el(id).onclick = () => go(cursor+seconds, playing, seconds);
    }
    el('playback-speed').onchange = () => {
        if (active) video.playbackRate=rate();
        else if (playing) showFrame(frameIndex);
    };
    el('fullscreen').onclick = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else if (document.fullscreenEnabled) await document.querySelector('.playback-panel').requestFullscreen();
            else if (active && video.webkitEnterFullscreen) video.webkitEnterFullscreen();
            else await uiActions.notice('Full screen is unavailable for this recording.');
        } catch { await uiActions.notice('Full screen is unavailable for this recording.'); }
    };
    el('fullscreen').hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen;
    document.addEventListener('fullscreenchange', () => {
        const button = el('fullscreen');
        const label = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
        button.setAttribute('data-i18n-aria-label',label);
        button.setAttribute('aria-label',tr(label));
    });
    seek.oninput = () => {
        const ts = left+Number(seek.value);
        dragging = true;
        pause();
        paintPosition(ts);
    };
    seek.onchange = () => {
        dragging=false;
        go(left+Number(seek.value));
    };
    seek.onpointercancel = () => { dragging=false; go(cursor); };
    zoom.onchange = drawScale;
    new ResizeObserver(drawScale).observe(el('recorded-spans'));

    function renderDetails(panel, item) {
        const d = item.details;
        panel.replaceChildren();
        if (item.frame_id) {
            const img = make('img');
            img.alt = tr('Event snapshot');
            img.src = imageURL(item.frame_id);
            img.onerror = () => img.replaceWith(make('p',tr('Snapshot expired.')));
            panel.append(img);
        }
        const meta = make('dl');
        function pair(label,value) {
            const v = make('dd',value);
            v.dataset.noI18n='';
            meta.append(make('dt',tr(label)),v);
        }
        pair('Recording camera',el('archive-source').selectedOptions[0]?.textContent || item.source_id);
        pair('Event time',new Date(item.ts*1000).toLocaleString(i18n.language)+
            (item.end!=null?' – '+new Date(item.end*1000).toLocaleString(i18n.language):''));
        if(item.level!=null)pair('Detection sensitivity',tr(['Very low','Low','Medium','High','Very high'][item.level]));
        if (d?.model) pair('Model',d.model);
        if (Number.isFinite(d?.latency_ms)) pair('Analysis time',(d.latency_ms/1000).toFixed(2)+' s');
        panel.append(meta);
        if (d?.explanation && (!d.results || d.mode==='parallel_decision')) {
            const explanation=make('p',d.explanation,'event-explanation');
            explanation.dataset.noI18n='';
            panel.append(explanation);
        }
        if (item.clip_id) {
            const link=make('a',tr('Download this video segment'),'clip-download');
            link.href='/api/archive/clip/'+encodeURIComponent(item.clip_id);
            link.download='';
            panel.append(link);
        }
        if (d?.results) {
            panel.append(make('strong',tr('Relative scores')));
            for (const [key,result] of Object.entries(d.results)) {
                const row=make('div',undefined,'score-row');
                row.append(make('span',categoryTitle(key)),make('span',tr({present:'Present',absent:'Absent',unknown:'Unknown'}[result.state])));
                const value=result.probabilities?.present;
                row.append(make('b',Number.isFinite(value) ? (value*100).toFixed(1)+'%' : '—'));
                panel.append(row);
            }
            panel.append(make('small',tr('Scores are not calibrated probabilities.')));
        } else if (!d && item.end==null) panel.append(make('p',tr('No analysis details were saved for this event.')));
        if (!item.clip_id) panel.append(make('small',tr('No continuous video at this time.')));
        const btn=make('button',tr('Replay at event'),'quiet replay-event');
        btn.onclick=()=>openEvent(item);
        panel.append(btn);
        const close=make('button',tr('Close'),'quiet');
        close.onclick=()=>{selected=''; detailVersion++; renderEvents(); drawScale();};
        panel.append(close);
    }
    function openEvent(event, fromMarker=false) {
        const generation=++detailVersion;
        selected=event.id;
        const idx=events.findIndex(e=>e.id===event.id);
        if (idx>=eventLimit) { eventLimit=idx+1; renderEvents(); }
        for (const btn of el('timeline').querySelectorAll('.timeline-event')) {
            const current=btn.dataset.event===selected;
            btn.setAttribute('aria-expanded',String(current));
            const body=btn.nextElementSibling;
            body.hidden=!current;
            if (!current) body.replaceChildren();
        }
        drawScale();
        pause();
        const button = el('timeline').querySelectorAll('.timeline-event')[idx];
        const panel = button.nextElementSibling;
        panel.textContent=tr('Loading event…');
        if (fromMarker) {
            button.focus({preventScroll:true});
            button.scrollIntoView({block:'nearest'});
        }
        const source=el('archive-source');
        const label=()=>categories(event)+' · '+source.selectedOptions[0].textContent;
        eventReview.open({label,setup:()=>window.startArchiveLoop(),
            async read(signal,refresh) {
                try {
                    const response=await fetch('/api/archive/event/'+encodeURIComponent(event.id),{signal});
                    if (!response.ok) throw Error();
                    const item=await response.json();
                    if(generation!==detailVersion || selected!==item.id)throw Error();
                    if(!refresh)renderDetails(panel,item);
                    return item.review;
                } catch(e) {
                    if(!refresh && generation===detailVersion) {
                        if(e.name==='AbortError'){selected=''; renderEvents();}
                        else panel.textContent=tr('This recording has expired. Choose another moment.');
                    }
                    throw e;
                }
            }
        });
    }
    function renderEvents() {
        const timeline=el('timeline');
        const keep=selected && document.getElementById('detail-'+selected);
        el('event-count').textContent=String(events.length);
        const rows=events.slice(0,eventLimit).map(event=>{
            const row=make('div',undefined,'event-item');
            const btn=make('button',undefined,'timeline-event');
            const time=make('time',eventTime(event));
            time.dateTime=new Date(event.ts*1000).toISOString();
            const label=make('span',categories(event));
            label.dataset.noI18n='';
            btn.dataset.event=event.id;
            btn.setAttribute('aria-expanded',String(event.id===selected));
            btn.setAttribute('aria-controls','detail-'+event.id);
            btn.onclick=()=>openEvent(event);
            btn.append(time,label);
            const panel=event.id===selected && keep ? keep : make('div',undefined,'event-detail');
            panel.id='detail-'+event.id;
            panel.hidden=event.id!==selected;
            row.append(btn,panel);
            return row;
        });
        if (!rows.length) rows.push(make('p',tr(enabled() ? 'No AI events. You can still replay the day.' :
            'Record and analyze the same camera to save AI events.'),'empty-events'));
        if (events.length>eventLimit) {
            const more=make('button',tr('Older events'),'quiet more-events');
            more.onclick=()=>{ eventLimit+=50; renderEvents(); };
            rows.push(more);
        }
        timeline.replaceChildren(...rows);
    }
    function update(data, start, end, reset=false) {
        const nextKey=JSON.stringify([data.clips,data.frames,data.events,start,end,i18n.language]);
        if (!reset && nextKey===signature) return;
        signature=nextKey;
        const wasPlayable=enabled(), wasVideo=!!clips.length, prev=frames[frameIndex]?.id;
        if (reset) {
            eventReview.close();
            kind.value='video';
            pause(); clearVideo(); image.removeAttribute('src'); image.hidden=true;
            selected=''; detailVersion++; eventLimit=50; dragging=false;
            zoom.value='0'; frameIndex=0; eventKey='';
        }
        dayStart=start; dayEnd=end;
        lastData=data;
        availableClips=data.clips||[];
        frames=data.frames; events=data.events;
        kind.hidden=!frames.length || !availableClips.length;
        if (!frames.length) kind.value='video';
        clips=kind.value==='frames' ? [] : availableClips;
        badge.hidden = !kind.hidden || !(clips.length || frames.length);
        if (selected && !events.some(e=>e.id===selected)) { selected=''; detailVersion++; }
        first=Math.max(start,clips[0]?.start ?? frames[0]?.ts ?? start);
        last=Math.min(end,clips.at(-1)?.end ?? frames.at(-1)?.ts ?? end);
        const ready = enabled();
        for (const id of ['play-toggle','playback-seek','skip-forward','skip-back','fullscreen','playback-zoom'])
        {
            el(id).disabled=!ready;
            uiActions.reason(el(id),ready ? '' : 'Choose another day or start recording.');
        }
        if (!ready) {
            pause(); clearVideo(); image.hidden=badge.hidden=true;
            el('playback-empty').hidden=false;
            el('playback-time').textContent='';
            cursor=first;
        }
        i18n.text(el('playback-empty').querySelector('strong'),'No recordings for this day.');
        if (ready && (reset || !wasPlayable || (!wasVideo && clips.length && !selected))) go(first);
        else if (ready && active && !clips.some(c=>c.id===active.id)) go(first);
        else if (ready && !active && !dragging) {
            const i=frames.findIndex(f=>f.id===prev);
            if (i>=0) frameIndex=i;
            else if (!selected) go(first);
        }
        if (!dragging) drawScale();
        setNote(defaultNote());
        const key=JSON.stringify([events,ready,i18n.language]);
        if (eventKey!==key) { eventKey=key; renderEvents(); }
    }
    kind.onchange = () => {
        const ts=cursor;
        pause(); clearVideo();
        signature='';
        update(lastData,dayStart,dayEnd);
        go(ts);
    };
    function seekAt(ts) {
        const videoHere=availableClips.some(c=>c.start<=ts && ts<c.end);
        if (!videoHere && frames.length && clips.length) {
            kind.value='frames';
            pause(); clearVideo(); signature='';
            update(lastData,dayStart,dayEnd);
        }
        go(ts);
    }
    window.archivePlayer = {update,pause,seek:seekAt};
})();
