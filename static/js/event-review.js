/* Event times and the scrubber always use absolute seconds, even across midnight. */
window.eventReview = (() => {
    const {dialog, node} = uiActions;
    const t = key => i18n.t(key);
    const clock = (ts, date=false) => new Date(ts*1000).toLocaleString(i18n.language, {
        ...(date ? {month:'2-digit', day:'2-digit'} : {}),
        hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
    });
    const day = ts => new Date(ts*1000).toDateString();
    const range = (start,end) => clock(start,true) + ' – ' + clock(end, day(start)!==day(end));
    const expired = 'This recording has expired. Choose another moment.';
    let active;
    function close() { active?.close(); }
    async function open({label, read, setup, preview}) {
        close();
        const {box, heading, body, buttons, cancel} = dialog(preview?'Event preview':'Replay this event?');
        active = box;
        box.classList.add('event-review');
        const eventName=()=>typeof label==='function'?label():label;
        const caption = node('p', eventName(), 'review-caption');
        const times = node('p', null, 'review-range');
        const note = node('p', t('Loading event…'));
        note.setAttribute('role','status');
        const ok = node('button', t('Play'), 'action-confirm');
        ok.hidden = true;
        cancel.textContent = t('Cancel');
        const thumb = node('button', null, 'event-thumb');
        thumb.hidden = true;
        if (preview) {
            box.classList.add('review-preview');
            heading.textContent = eventName();
            caption.hidden = true;
            cancel.textContent = t('Close');
            thumb.style.setProperty('--event-color', preview.color);
            thumb.setAttribute('aria-label',t('Play'));
            thumb.onclick = () => ok.click();
        }
        body.append(caption, times, thumb, note);
        if (preview) body.append(preview.detail);
        buttons.append(ok);
        let video, timer, frame, playback, targetEnd, deadline, playRequested=false;
        const controller = new AbortController();
        box.addEventListener('close', () => {
            if (active === box) active = null;
            controller.abort();
            preview?.close();
            thumb.replaceChildren();
            clearTimeout(timer);
            cancelAnimationFrame(frame);
            if (video) {
                video.onended = video.onerror = video.onloadedmetadata = null;
                video.pause();
                video.removeAttribute('src');
                video.load();
            }
        }, {once:true});
        document.addEventListener('language-changed',()=>{
            if(!box.open)return;
            const state=box.dataset.mediaState;
            if(preview && !['snapshot','unavailable'].includes(state))heading.textContent=eventName();
            caption.textContent=eventName()+(playback?' · '+clock(playback.trigger):'');
            video?.setAttribute('aria-label',eventName());
            if(playback && !video && state!=='snapshot')times.textContent=range(playback.start,playback.end);
            if(state==='ready')describePlayback();
        },{signal:controller.signal});
        box.showModal();

        function readWithTimeout(refresh){
            const remaining=refresh?Math.max(1,deadline-Date.now()):15000;
            const signal=AbortSignal.any && AbortSignal.timeout
                ?AbortSignal.any([controller.signal,AbortSignal.timeout(remaining)]):controller.signal;
            return read(signal,refresh);
        }
        function unavailable(msg) {
            box.dataset.mediaState='unavailable';
            thumb.hidden = true;
            caption.hidden = false;
            heading.textContent = t('No recording at this time');
            cancel.textContent = t('Close');
            note.textContent = t(msg);
            note.className = 'review-notice';
            ok.hidden = !setup || !!playback?.recording;
            ok.textContent = t('Start loop recording');
            ok.onclick = () => { box.close(); setup(); };
        }
        function showFrame() {
            box.dataset.mediaState='snapshot';
            const img = node('img');
            img.alt = eventName();
            img.onerror = () => { img.remove(); unavailable(expired); };
            img.src = '/api/archive/frame/' + encodeURIComponent(playback.frame.id);
            heading.textContent = t('Event snapshot');
            times.textContent = clock(playback.frame.ts,true);
            box.classList.add('review-player');
            if (preview) {
                const wrap=node('div',null,'event-still');
                wrap.style.setProperty('--event-color',preview.color);
                wrap.append(img);
                thumb.before(wrap);
            } else thumb.before(img);
            note.textContent = t('No continuous video at this time.');
            ok.hidden = true;
            cancel.textContent = t('Close');
        }
        function describePlayback(){
            const msg='Play from 10 s before the event until 10 s after it ends.';
            const truncated=!playback.pending && playback.clips.length && playback.clips.at(-1).end<targetEnd-.05;
            const partial=truncated && !body.querySelector('.review-notice')?t('Only part of this time range was recorded.'):'';
            note.textContent=[preview?'':t(msg),partial,playback.pending?t('The latest segment is still being saved. Playback will continue when it is ready.'):''].filter(Boolean).join('\n');
        }
        function prepare() {
            const {clips, pending, frame, start, end, trigger} = playback;
            box.dataset.mediaState=clips.length?'ready':pending?'buffering':'snapshot';
            times.textContent = range(start, end);
            caption.textContent = eventName() + ' · ' + clock(trigger);
            if (!clips.length && !pending && !frame) {
                unavailable('No footage was saved here or it has been overwritten. Recording only saves future footage.');
                return;
            }
            ok.hidden = false;
            if (!clips.length && pending) {
                // Follow the open segment immediately, even before the user presses Play.
                // Pressing the button only queues playback, never a second poller.
                note.textContent=t('Saving event video… This preview will update automatically.');
                ok.textContent=t('Play when ready');
                ok.onclick=()=>{
                    playRequested=true;
                    ok.hidden=true;
                    cancel.focus();
                    note.textContent=t('Waiting for the next segment…');
                };
                waitForClip(null,()=>{
                    if(playRequested){
                        cancel.textContent=t('Close');
                        if(!preview)heading.textContent=t('Replay at event');
                        note.textContent='';
                        play();
                    }else prepare();
                });
                return;
            }
            if (!clips.length && !pending) {
                if (preview) return showFrame();
                note.textContent = t('Only a snapshot is available for this event.');
                ok.textContent = t('View snapshot');
                ok.onclick = showFrame;
                return;
            }
            if (preview && !preview.url && !frame && clips.length) {
                // Tab-only intervals have no server thumbnail. Seek a muted, paused
                // preview in the recording that actually overlaps the selected time.
                const clip=clips.find(c=>c.end>trigger) || clips[0];
                const still=node('video');
                still.muted=true;still.playsInline=true;still.preload='metadata';
                still.setAttribute('aria-hidden','true');
                still.onerror=()=>{thumb.hidden=true;};
                still.onloadedmetadata=()=>{
                    still.currentTime=Math.min(Math.max(0,still.duration-.05),Math.max(0,trigger-clip.start));
                };
                still.src='/api/archive/clip/'+encodeURIComponent(clip.id);
                thumb.replaceChildren(still,node('span',clock(Math.max(trigger,clip.start)),'thumb-time'));
                thumb.hidden=false;
                box.addEventListener('close',()=>{
                    still.onloadedmetadata=still.onerror=null;
                    still.removeAttribute('src');still.load();
                },{once:true});
            } else if (preview && (clips.length || frame)) {
                const img = node('img');
                img.alt = eventName() + ' · ' + clock(trigger);
                img.onerror = () => {
                    if (preview.url && frame && clips.length && !img.src.endsWith('/thumbnail')) img.src=preview.url;
                    else thumb.hidden = true;
                };
                img.src = frame ? '/api/archive/frame/' + encodeURIComponent(frame.id) : preview.url;
                thumb.replaceChildren(img, node('span',clock(trigger),'thumb-time'));
                thumb.hidden = false;
            }
            if (clips.length && (clips[0].start > start+.05 || (!pending && clips.at(-1).end < end-.05))) {
                const limited = node('p', t('Only part of this time range was recorded.'), 'review-notice');
                body.append(limited);
            }
            describePlayback();
            // A partial clip is already playable. Keep the saving notice accurate
            // while the preview stays open, without reloading its thumbnail.
            if(pending)waitForClip(null,describePlayback,()=>!video,true);
            ok.textContent = t(preview ? 'Play event' : 'Play');
            ok.onclick = () => {
                ok.hidden = true;
                cancel.textContent = t('Close');
                thumb.hidden = true;
                if (!preview) heading.textContent = t('Replay at event');
                note.textContent = '';
                cancel.focus();
                play();
            };
        }
        // Pin the end at selection time. A still-active event must not extend the
        // requested replay indefinitely, even when its interval keeps growing.
        function waitForClip(after, resume, stillWaiting, tailOnly=false) {
            if(after!=null)note.textContent = t('Waiting for the next segment…');
            if(!tailOnly)box.dataset.mediaState='buffering';
            clearTimeout(timer);
            timer = setTimeout(async () => {
                if (!box.open) return;
                try {
                    const next = await readWithTimeout(true);
                    if (!box.open || (stillWaiting && !stillWaiting())) return;
                    const clips = next.clips.filter(c => c.start < targetEnd && c.end > playback.start);
                    next.clips = clips;
                    next.end = targetEnd;
                    next.pending = next.pending && Date.now() < deadline &&
                        (!clips.length || clips.at(-1).end < targetEnd-.05);
                    if(tailOnly){
                        if(clips.length)playback=next;
                        if(next.pending)waitForClip(after,resume,stillWaiting,true);
                        else {playback.pending=false;resume();}
                        return;
                    }
                    if(after!=null && !clips.length){
                        if(next.pending)waitForClip(after,resume,stillWaiting);
                        else unavailable(expired);
                        return;
                    }
                    playback = next;
                    const ready = after == null ? clips.length :
                        clips.some(c => c.start <= after+.35 && c.end > after+.05);
                    if (ready || !next.pending) {
                        box.dataset.mediaState='ready';
                        note.textContent = '';
                        if (ready || after!=null) resume();
                        else if (next.frame) prepare();
                        else unavailable('No video was saved for this event.');
                    } else waitForClip(after, resume, stillWaiting);
                } catch {
                    if (!box.open || (stillWaiting && !stillWaiting())) return;
                    if(Date.now()<deadline)waitForClip(after,resume,stillWaiting,tailOnly);
                    else if(tailOnly){playback.pending=false;note.textContent=t('Only part of this time range was recorded.');}
                    else unavailable('Could not load the recording. Check the connection and try again.');
                }
            }, 1000);
        }
        function play() {
            box.dataset.mediaState='playing';
            box.classList.add('review-player');
            video = node('video');
            video.muted = true;
            video.playsInline = true;
            video.setAttribute('aria-label', eventName());
            const controls = node('div', null, 'review-controls');
            const track = node('div', null, 'review-track');
            const seek = node('input');
            seek.type = 'range';
            seek.step = '0.01';
            seek.setAttribute('aria-label', t('Playback time'));
            const toggle = node('button', t('Pause'), 'review-toggle');
            const jump = node('button', t('Event time'), 'review-jump');
            const output = node('output');
            track.append(seek);
            controls.append(track, toggle, jump, output);
            thumb.before(video, controls);
            let current, position, running=true, finished=false, revision=0;
            const first = Math.max(playback.start, playback.clips[0].start);
            const last = () => Math.min(targetEnd, playback.clips.at(-1).end);
            function boundaries() {
                seek.min = first;
                seek.max = last();
                track.style.setProperty('--event', Math.min(100, Math.max(0,
                    (playback.trigger-first)*100/(last()-first)))+'%');
                times.textContent = range(first,last());
            }
            function paint(ts) {
                position = ts;
                seek.value = ts;
                const text = clock(ts);
                if (output.textContent !== text) {
                    output.textContent = text;
                    seek.setAttribute('aria-valuetext', text);
                }
            }
            function stop(done=false) {
                box.dataset.mediaState=done?'ended':'paused';
                note.textContent='';
                running = false;
                finished = done;
                video.pause();
                cancelAnimationFrame(frame);
                clearTimeout(timer);
                toggle.textContent = t('Play');
            }
            function advance() {
                if (!running || !box.open) return;
                const end = current.end;
                if (end >= targetEnd-.05) { stop(true); paint(last()); return; }
                const next = playback.clips.find(c => c.end > end+.05 && c.start <= end+.35);
                if (next) { go(Math.max(end, next.start), true); return; }
                if (playback.pending) {
                    const v = revision;
                    waitForClip(end, () => { boundaries(); advance(); }, () => v===revision && running);
                } else {
                    stop(true);
                    paint(last());
                    note.textContent = t('Only part of this time range was recorded.');
                }
            }
            function tick() {
                if (!running || !box.open || !current) return;
                if (video.seeking) { frame=requestAnimationFrame(tick);return; }
                const ts = current.start + video.currentTime;
                if (ts >= Math.min(current.end, targetEnd)) {
                    video.pause();
                    advance();
                    return;
                }
                paint(ts);
                frame = requestAnimationFrame(tick);
            }
            function go(ts, autoplay) {
                box.dataset.mediaState=autoplay?'playing':'paused';
                const v = ++revision;
                clearTimeout(timer);
                cancelAnimationFrame(frame);
                video.pause();
                note.textContent = '';
                finished = false;
                running = autoplay;
                toggle.textContent = t(running ? 'Pause' : 'Play');
                ts = Math.max(first,Math.min(ts,last()-.03));
                const clip = playback.clips.find(c => c.end > ts) || playback.clips.at(-1);
                current = clip;
                paint(Math.max(ts, clip.start));
                const src = '/api/archive/clip/' + encodeURIComponent(clip.id);
                function ready() {
                    if (!box.open || v!==revision) return;
                    video.currentTime = Math.max(0, ts-clip.start);
                    if (!running) return;
                    video.play().then(() => {
                        if (v===revision && running) frame = requestAnimationFrame(tick);
                    }).catch(() => {
                        if (v===revision && running) {
                            stop();
                            note.textContent = t('Press Play to continue.');
                        }
                    });
                }
                video.onended = () => { if (v===revision) { cancelAnimationFrame(frame); advance(); } };
                video.onerror = () => { if (v===revision && box.open) { stop(); note.textContent = t(expired); } };
                video.onloadedmetadata = ready;
                if (video.getAttribute('src')!==src || video.error) video.src=src;
                else if (video.readyState>=1) ready();
            }
            seek.oninput = () => go(+seek.value, running);
            toggle.onclick = () => running ? stop() : go(finished ? first : position,true);
            jump.onclick = () => go(playback.trigger,true);
            document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); },
                {signal:controller.signal});
            document.addEventListener('language-changed',boundaries,{signal:controller.signal});
            boundaries();
            go(first,true);
        }
        try {
            playback = await readWithTimeout(false);
            if (!box.open) return;
            targetEnd = playback.end;
            deadline = Date.now()+27000;
            prepare();
        } catch {
            if (box.open) unavailable('Could not load the recording. Check the connection and try again.');
        }
    }
    window.addEventListener('pagehide', close);
    return {open, close};
})();
