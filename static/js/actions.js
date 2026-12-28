/* Shared confirmations. Keep the previous selection until the server accepts a change. */
window.uiActions = (() => {
    const t = key => i18n.t(key);
    function node(tag, value, cls) {
        const el = document.createElement(tag);
        if (value != null) el.textContent = value;
        if (cls) el.className = cls;
        if (tag === 'button') el.type = 'button';
        return el;
    }
    let id = 0;
    function dialog(title) {
        const box = node('dialog', null, 'action-dialog');
        const heading = node('h2', t(title));
        heading.id = 'action-title-' + ++id;
        box.setAttribute('aria-labelledby', heading.id);
        const body = node('div', null, 'action-body');
        const buttons = node('div', null, 'action-buttons');
        const cancel = node('button', t('Close'), 'action-cancel');
        cancel.autofocus = true;
        cancel.onclick = () => box.close();
        buttons.append(cancel);
        box.append(heading, body, buttons);
        document.body.append(box);
        box.addEventListener('close', () => box.remove(), {once:true});
        return {box, heading, body, buttons, cancel};
    }
    function ask(title, message, accept) {
        const {box, body, buttons, cancel} = dialog(title);
        const description=node('p');
        i18n.text(description,message);
        body.append(description);
        if (accept) {
            cancel.textContent = t('Cancel');
            const ok = node('button', t(accept), 'action-confirm');
            ok.onclick = () => box.close('ok');
            buttons.append(ok);
        }
        return new Promise(resolve => {
            box.addEventListener('close', () => resolve(box.returnValue === 'ok'), {once:true});
            box.showModal();
        });
    }
    const notice = message => ask('Before you continue', message);
    const offline = 'Connect this camera first. Check the USB connection or start sharing on the phone.';
    async function record({source, label, enabled, mode, ready, config, previous, independent=false}) {
        if (enabled && !ready) { await notice(offline); return false; }
        const replacing = enabled && config?.enabled && (config.source_id !== source || mode !== config.mode);
        const reason = !enabled ? 'Saved footage stays available. New events will have no video.'
            : mode === 'loop' ? 'Loop recording saves video without sound. Old footage is overwritten when storage fills up.'
            : 'Timelapse saves snapshots only. New events will have no continuous video.';
        const action = !enabled ? 'Stop recording' : replacing ? 'Switch recording' :
            mode === 'loop' ? 'Start loop recording' : 'Start timelapse';
        const description=()=>{
            const cameraName=(id,name)=>id==='agx-local'?t('Host camera'):name;
            const from = replacing ? t('Stop recording') + ' · ' + cameraName(config.source_id,previous) + ' · ' +
                t(config.mode === 'loop' ? 'Loop recording' : 'Timelapse') + '\n' : '';
            const to = cameraName(source,label) + ' · ' + t(mode === 'loop' ? 'Loop recording' : 'Timelapse');
            return from + to + '\n\n' + t(reason);
        };
        if (!await ask(action, description, action)) return false;
        const expected = config ? {source_id:config.source_id, mode:config.mode, enabled:config.enabled} : null;
        const r = await fetch('/api/archive/config', {method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({source_id:source, enabled, mode, expected, independent})});
        const data = await r.json();
        if (!r.ok) throw Error(data.error || 'Request failed');
        return data;
    }
    // A disabled control cannot dispatch click. Explain the prerequisite on pointer
    // down and expose the same reason as a title, including on its associated label.
    function blocked(control) {
        return control?.disabled && control.getAttribute('aria-busy')!=='true' && control.dataset.reason;
    }
    document.addEventListener('pointerdown', e => {
        const control = e.target.closest('[data-reason]') || e.target.closest('label')?.control ||
            e.target.closest('.toggle-switch')?.querySelector('input');
        if (blocked(control)) {
            e.preventDefault();
            notice(control.dataset.reason);
        }
    }, true);
    function reason(control, key) {
        if (!control) return;
        if (key) {
            control.dataset.reason = key;
            control.title = t(key);
            control.setAttribute('aria-description',control.title);
        } else if (control.dataset.reason) {
            delete control.dataset.reason;
            control.removeAttribute('title');
            control.removeAttribute('aria-description');
        }
    }
    function busy(control, pending, disabled=false) {
        control.setAttribute('aria-busy',String(pending));
        control.disabled=pending || disabled;
    }
    // Bound read-only checks. A cancelled POST could still be applied by the host.
    async function read(url, timeout=15000) {
        const signal=AbortSignal.timeout?.(timeout);
        try {
            const response=await fetch(url,{cache:'no-store',signal});
            if(!response.ok)throw Error('Request failed');
            return await response.json();
        } catch(error) {
            throw Error(error.message==='Request failed' ? error.message : 'Cannot connect to host.');
        }
    }
    // Visual order and keyboard direction always run from low to high sensitivity.
    const sensitivityNames=['Very low','Low','Medium','High','Very high'];
    function sensitivity(group,selected,choose) {
        if(!group.childElementCount){
            sensitivityNames.forEach((name,i)=>{
                const button=node('button');
                button.onclick=()=>choose(i);
                group.append(button);
            });
            group.onkeydown=e=>{
                const index=Array.from(group.children).indexOf(e.target);
                const next={ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:4}[e.key];
                if(index<0 || next===undefined)return;
                e.preventDefault();
                const target=group.children[next];
                if(target){target.focus();target.click();}
            };
        }
        for(const [i,button] of Array.from(group.children).entries()){
            const label=t(sensitivityNames[i]);
            if(button.title!==label){
                button.title=label;
                button.setAttribute('aria-label',label);
            }
            if(button.getAttribute('aria-pressed')!==String(i===selected))
                button.setAttribute('aria-pressed',String(i===selected));
        }
    }
    return {node, dialog, ask, notice, record, reason, offline, busy, read, sensitivity, sensitivityNames};

})();
