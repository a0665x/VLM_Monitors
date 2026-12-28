/* Only downsampled video enters the worker. Timeline consumers receive times, never pixels. */
window.scenePreview=(()=>{
    'use strict';
    const el=id=>document.getElementById(id), t=key=>i18n.t(key);
    const levels=uiActions.sensitivityNames;
    const cameras=new Map();
    let selected=false, running=false, level=2, worker, timer, serial=0;
    const onScreen=()=>!document.hidden && document.body.dataset.page!=='connect';
    const current=()=>cameras.get(tiles.get(state.selectedSourceId));
    function mapView(cam){
        const map=el('scene-map');
        map.toggleAttribute('data-ready',!!cam?.heat);
        if(!cam?.heat){map.frame=null;return;}
        if(map.frame===cam.heat)return;
        map.frame=cam.heat;
        const {w,h,heat}=cam;
        if(map.width!==w || map.height!==h){map.width=w;map.height=h;}
        const ctx=map.getContext('2d'), image=ctx.createImageData(w,h);
        const colors=[[0,0,0],[51,226,245],[255,211,72],[255,133,44]];
        for(let p=0;p<heat.length;p++){
            if(!heat[p])continue;
            const i=p*4, color=colors[heat[p]];
            image.data[i]=color[0];image.data[i+1]=color[1];image.data[i+2]=color[2];image.data[i+3]=255;
        }
        ctx.putImageData(image,0,0);
    }
    function setLabel(id,text){
        if(el(id).textContent!==text)el(id).textContent=text;
    }
    function readout(){
        const cam=current();
        mapView(cam);
        const status=!running?'Paused':cam?.error?'Could not read the video. Reconnect the camera.':
            !cam?.ready?'Waiting for video':!cam.alert?'Stable':cam.settling?'Settling':'Changing';
        setLabel('scene-activity',t(status));
        setLabel('scene-sensitivity',t(levels[level]));
        uiActions.sensitivity(el('scene-levels'),level,changeLevel);
    }
    function report(cam,reset=false){
        document.dispatchEvent(new CustomEvent('cv-interval',{detail:{
            source:cam.tile.dataset.sourceId,stamp:cam.captured,level,
            start:cam.start,alert:!reset && cam.alert
        }}));
    }
    function release(tile){
        const cam=cameras.get(tile);
        if(!cam)return;
        if(cam.callback!=null)cam.video.cancelVideoFrameCallback(cam.callback);
        report(cam,true);
        worker?.postMessage({id:cam.id});
        cameras.delete(tile);
    }
    function attach(tile,video){
        const sample=document.createElement('canvas');
        const width=video.videoWidth, height=video.videoHeight;
        const scale=Math.min(1,320/Math.max(width,height));
        const w=sample.width=Math.max(1,Math.round(width*scale));
        const h=sample.height=Math.max(1,Math.round(height*scale));
        const ctx=sample.getContext('2d',{willReadFrequently:true});
        ctx.imageSmoothingQuality='high';
        const cam={id:++serial,tile,video,width,height,w,h,ctx,last:performance.now()};
        cameras.set(tile,cam);
        return cam;
    }
    function schedule(){
        // One decoder read per tick. Only the focus camera needs the extra map frames.
        timer=setInterval(sample,1000/12);
        sample();
    }
    function sample(){
        if(!running)return;
        if(!onScreen()){
            for(const tile of cameras.keys())release(tile);
            return;
        }
        const now=performance.now();
        let changed=false;
        for(const [tile,cam] of cameras){
            if(!tile.isConnected || !cam.video.isConnected || cam.video.videoWidth!==cam.width ||
                cam.video.videoHeight!==cam.height || !navigator.onLine || (!cam.error && now-cam.last>2500)){
                release(tile);changed=true;
            }
        }
        for(const tile of tiles.values()){
            if(cameraView.mode(tile.dataset.sourceId)!=='cv')continue;
            const focused=tile.dataset.sourceId===state.selectedSourceId;
            let cam=cameras.get(tile);
            // An intermediate map update must not consume a slow camera's only fresh frame.
            const detect=!cam || now>=cam.nextAnalysis;
            if(!detect && !focused)continue;
            const video=tile.querySelector('video');
            if(!tile.activeStream || !video?.videoWidth || !video.videoHeight || video.readyState<2 ||
               video.paused || video.ended || !navigator.onLine)continue;
            // A failed camera stays idle until the preview or player restarts.
            // A playback clock can advance even when the decoder repeats a frame.
            if(cam?.error || cam?.pending || cam?.callback!=null || cam?.stamp===video.currentTime)continue;
            cam??=attach(tile,video);
            if(detect)cam.nextAnalysis=now+235;
            cam.stamp=video.currentTime;
            cam.captured=Date.now()/1000;
            try{
                const {ctx,w,h,id}=cam;
                ctx.drawImage(video,0,0,w,h);
                const pixels=ctx.getImageData(0,0,w,h).data;
                worker.postMessage({id,w,h,pixels,level,detect,focused,stamp:cam.stamp},[pixels.buffer]);
                if(video.requestVideoFrameCallback){
                    cam.callback=video.requestVideoFrameCallback(()=>{cam.callback=null;});
                }
                cam.pending=true;
            }catch{cam.error=true;cam.ready=false;cam.heat=null;report(cam,true);changed=true;}
        }
        if(changed){readout();updateSourceTileStates();}
    }
    function receive({data:{id,stamp,result,heat}}){
        const cam=[...cameras.values()].find(item=>item.id===id);
        if(!cam || cam.stamp!==stamp || !running || !onScreen())return;
        Object.assign(cam,{last:performance.now(),pending:false,heat});
        if(cam===current())mapView(cam);
        if(!result)return;
        const {ready,alert,settling,start}=result;
        const changed=cam.ready!==ready || cam.alert!==alert || cam.settling!==settling;
        // Recover the first positive capture, not the later confirmation time.
        if(alert && !cam.alert)cam.start=cam.captured-(stamp-start);
        Object.assign(cam,{ready,alert,settling});
        report(cam);
        if(cam===current())readout();
        if(changed)updateSourceTileStates();
    }
    function badge(tile){
        const cam=cameras.get(tile);
        if(!running)return ['idle',''];
        if(cam?.error)return ['waiting',t('Could not read the video. Reconnect the camera.')];
        if(!cam?.ready || !onScreen())return ['waiting',t('Waiting for video'),'starting'];
        if(cam.alert)return ['alert',t(cam.settling?'Settling':'Scene changed')];
        return ['detecting',t('Detecting')];
    }
    function stop(){
        clearInterval(timer);
        worker?.terminate();
        worker=null;
        running=false;
        for(const tile of cameras.keys())release(tile);
        readout();
        updateSourceTileStates();
    }
    function start(){
        if(running || (!cameraView.routed() && (!selected || state.autoAnalysis)))return;
        try{
            worker=new Worker('/static/js/scene-worker.js?v=controls-1');
            worker.onmessage=receive;
            worker.onerror=()=>{stop();uiActions.notice('Analysis unavailable. Try again.');};
            running=true;
            readout();
            schedule();
        }catch{stop();uiActions.notice('Analysis unavailable. Try again.');}
    }
    function select(value){
        selected=value;
        document.body.classList.toggle('scene-mode',value);
        el('scene-settings').hidden=el('scene-panel').hidden=!value;
        if(!value && !cameraView.routed())stop();
        if(value){el('category-cv').checked=true;readout();}
        updateSourceTileStates();
        window.refreshMonitorProfile?.();
        document.dispatchEvent(new Event('cv-mode'));
    }
    function changeLevel(i){
        if(level===i)return;
        // Retire in-flight responses along with the previous sensitivity.
        for(const tile of cameras.keys())release(tile);
        level=i;
        document.dispatchEvent(new Event('cv-limit'));
        readout();updateSourceTileStates();sample();
    }
    uiActions.sensitivity(el('scene-levels'),level,changeLevel);
    document.addEventListener('visibilitychange',()=>{
        if(!running)return;
        if(document.hidden){
            clearInterval(timer);
            for(const tile of cameras.keys())release(tile);
            readout();updateSourceTileStates();
        }else {
            schedule();
        }
    });
    document.addEventListener('language-changed',()=>{readout();});
    window.addEventListener('pagehide',()=>{if(running)stop();});
    return {get selected(){return selected;},sensitivity:(i=level)=>t(levels[i]),get running(){return running;},select,start,stop,badge,release,readout};
})();
