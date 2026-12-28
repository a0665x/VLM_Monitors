// Web Speech is strictly on-device. Never fall back to a network recognizer.
let stopDictation;
function bindDictation(input){
    const {node}=uiActions;
    const wrap=node('div',null,'voice-entry');
    const button=node('button',null,'prompt-mic');
    const note=node('div',null,'voice-status');
    note.id=input.id+'-speech';
    note.setAttribute('role','status');
    button.setAttribute('aria-controls',input.id);
    button.setAttribute('aria-describedby',note.id);
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><g><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6"/></g><rect class="mic-stop" x="6" y="6" width="12" height="12" rx="2"/></svg>';
    const label=busy=>{
        button.setAttribute('aria-pressed',String(busy));
        const text=i18n.t(busy?'Cancel dictation':'Dictate on this device');
        button.setAttribute('aria-label',text);
        button.title=text;
    };
    label(false);
    input.before(wrap);
    wrap.append(input,button);
    wrap.after(note);
    input.addEventListener('input',()=>{if(note.textContent)i18n.text(note,'');});
    button.onclick=async()=>{
        if(button.getAttribute('aria-pressed')==='true'){stopDictation?.();return;}
        stopDictation?.();
        const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
        const unavailable='Local dictation unavailable. Type the condition or use keyboard dictation.';
        const noSpeech='No speech detected. Try again.';
        if(!window.isSecureContext || !Speech?.available || !('processLocally' in Speech.prototype)){
            i18n.text(note,unavailable);return;
        }
        const lang={ja:'ja-JP',en:'en-US',ko:'ko-KR','zh-TW':'zh-TW'}[i18n.language];
        const options={langs:[lang],processLocally:true};
        const [from,to,initial]=[input.selectionStart,input.selectionEnd,input.value];
        let active=true,heard=false,mic,timer;
        const modal=input.closest('dialog');
        function finish(message=''){
            if(!active)return;
            active=false;
            stopDictation=null;
            clearTimeout(timer);
            label(false);
            i18n.text(note,message);
            input.removeEventListener('input',cancel);
            modal?.removeEventListener('close',cancel);
        }
        function cancel(){
            finish();
            mic?.abort();
        }
        stopDictation=cancel;
        input.addEventListener('input',cancel);
        modal?.addEventListener('close',cancel);
        label(true);
        i18n.text(note,'Checking on-device speech recognition…');
        try{
            const status=await Speech.available(options);
            if(!active)return;
            if(status==='downloadable' && Speech.install){
                const accepted=await uiActions.ask('Download the speech pack?',
                    'Your browser needs a language pack for on-device dictation. Audio stays on this device.','Download');
                if(!active || !accepted)return finish();
                i18n.text(note,'Downloading speech pack…');
                const installed=await Speech.install(options);
                if(!active)return;
                const ready=installed && await Speech.available(options)==='available';
                return finish(ready?'Speech pack ready. Tap the microphone to dictate.':
                    'The speech pack is not ready. Restart your browser or use keyboard dictation.');
            }
            if(status==='downloading')return finish('The speech pack is downloading. Try again shortly.');
            if(status!=='available')return finish(unavailable);
            if(!input.offsetHeight || input.matches(':disabled'))return finish();
            mic=new Speech();
            mic.lang=lang;
            mic.processLocally=true;
            mic.onstart=()=>{if(active)i18n.text(note,'Listening on this device…');};
            mic.onerror=e=>finish(({
                'not-allowed':'Allow microphone access in your browser and try again.',
                'audio-capture':'No microphone available. Check your input device.',
                'no-speech':noSpeech
            })[e.error]||unavailable);
            mic.onspeechstart=()=>{heard=true;};
            mic.onnomatch=mic.onend=()=>finish(heard?
                'No transcript returned. Try again or use keyboard dictation.':noSpeech);
            mic.onresult=e=>{
                if(!active)return;
                if(!input.offsetHeight || input.matches(':disabled') || input.value!==initial)return cancel();
                const words=e.results[0]?.[0]?.transcript?.trim();
                if(!words)return finish(noSpeech);
                const next=from===to?words:initial.slice(0,from)+words+initial.slice(to);
                if(input.maxLength>0 && next.length>input.maxLength)
                    return finish('Dictation is too long. Try a shorter phrase.');
                finish();
                input.value=next;
                const end=(from===to?0:from)+words.length;
                input.setSelectionRange(end,end);
                input.dispatchEvent(new Event('input',{bubbles:true}));
                input.focus({preventScroll:true});
            };
            timer=setTimeout(()=>{finish(noSpeech);mic.abort();},45000);
            mic.start();
        }catch{finish(unavailable);}
    };
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopDictation?.();});
document.addEventListener('language-changed',()=>stopDictation?.());
document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && stopDictation)stopDictation();
});
document.addEventListener('change',event=>{
    if(event.target.matches('#decision-mode,[name=analysis-category],#engine-model,#engine-select,.source-mode'))stopDictation?.();
});
