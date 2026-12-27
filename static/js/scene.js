/* This visual preview lives in one visible tab. It never publishes a camera or writes events. */
window.scenePreview=(()=>{
    'use strict';
    const el=id=>document.getElementById(id), t=key=>i18n.t(key);
    const limits=[.1,.25,.5,1,2];
    const cameras=new Map();
    let selected=false, running=false, limit=.5, worker, timer, serial=0;
    const onScreen=()=>!document.hidden && document.body.dataset.page!=='connect';
    const current=()=>cameras.get(tiles.get(state.selectedSourceId));
    function reference(cam){
        const map=el('scene-map');
        const frame=cam?.learning?null:cam?.edges;
        map.toggleAttribute('data-ready',!!cam && !cam.error);
        if(map.frame===frame)return;
        map.frame=frame;
        const ctx=map.getContext('2d');
        ctx.clearRect(0,0,map.width,map.height);
        if(!map.frame)return;
        map.width=cam.w;map.height=cam.h;
        const edges=ctx.createImageData(cam.w,cam.h);
        for(let p=0;p<map.frame.length;p++){
            if(!map.frame[p])continue;
            const i=p*4;
            edges.data[i]=102;edges.data[i+1]=221;edges.data[i+2]=205;edges.data[i+3]=230;
        }
        ctx.putImageData(edges,0,0);
    }
    function setLabel(id,text){
        if(el(id).textContent!==text)el(id).textContent=text;
    }
    function readout(){
        const cam=current(), video=cam?.video || tiles.get(state.selectedSourceId)?.querySelector('video');
        reference(cam);
        const area=cam?.area;
        setLabel('scene-area',area==null?'—':area.toFixed(2)+'%');
        setLabel('scene-threshold',limit+'%');
        const side=video && Math.round(Math.sqrt(video.videoWidth*video.videoHeight*limit/100));
        setLabel('scene-size',side?t('Equivalent square')+' ≈ '+side+' × '+side+' px':'');
        const reset=el('scene-reset');
        reset.disabled=!running || !cam?.ready;
        uiActions.reason(reset,reset.disabled?(running?'Waiting for a result':'Turn on monitoring to set the reference.'):'');
    }
    function paint(cam){
        const {canvas,w,h,heat}=cam;
        const ctx=canvas.getContext('2d');
        ctx.clearRect(0,0,w,h);
        if(!cam.ready)return;
        if(heat && cam.area>0){
            // Draw each iso-density band with a translucent fill and a crisp outline.
            const data=ctx.createImageData(w,h), out=data.data;
            const colors=[[0,0,0],[51,226,245],[255,211,72],[255,133,44]];
            for(let p=0;p<heat.length;p++){
                const level=heat[p];
                if(!level)continue;
                const color=colors[level], i=p*4;
                out[i]=color[0];out[i+1]=color[1];out[i+2]=color[2];
                const boundary=p%w===0 || p%w===w-1 || p<w || p>=heat.length-w ||
                    heat[p-1]<level || heat[p+1]<level || heat[p+w]<level || heat[p-w]<level;
                out[i+3]=boundary?248:45+level*25;
            }
            ctx.putImageData(data,0,0);
        }
        const side=Math.sqrt(w*h*limit/100), y=h*.79-side;
        ctx.save();
        ctx.fillStyle='#052a3988';ctx.fillRect(16,y,side,side);
        ctx.lineWidth=2;ctx.strokeStyle='#05141b';ctx.strokeRect(16,y,side,side);
        ctx.lineWidth=1.4;ctx.setLineDash([3,2]);ctx.strokeStyle='white';ctx.strokeRect(16,y,side,side);
        ctx.restore();
    }
    function report(cam,reset=false){
        document.dispatchEvent(new CustomEvent('cv-interval',{detail:{
            source:cam.tile.dataset.sourceId,stamp:cam.captured,limit,area:cam.area,
            alert:!reset && badge(cam.tile)[0]==='alert'
        }}));
    }
    function release(tile){
        const cam=cameras.get(tile);
        if(!cam)return;
        if(cam.callback!=null)cam.video.cancelVideoFrameCallback(cam.callback);
        report(cam,true);
        cam.canvas.remove();
        worker?.postMessage({id:cam.id});
        cameras.delete(tile);
    }
    function attach(tile,video){
        const sample=document.createElement('canvas'), canvas=document.createElement('canvas');
        const width=video.videoWidth, height=video.videoHeight;
        const scale=Math.min(1,384/Math.max(width,height));
        const w=sample.width=canvas.width=Math.max(1,Math.round(width*scale));
        const h=sample.height=canvas.height=Math.max(1,Math.round(height*scale));
        canvas.className='scene-contours';
        canvas.setAttribute('aria-hidden','true');
        video.after(canvas);
        const ctx=sample.getContext('2d',{willReadFrequently:true});
        ctx.imageSmoothingQuality='high';
        const cam={id:++serial,tile,video,width,height,w,h,canvas,ctx,hits:[],last:performance.now()};
        cameras.set(tile,cam);
        return cam;
    }
    function sample(){
        if(!running || !onScreen())return;
        const now=performance.now();
        let changed=false;
        for(const [tile,cam] of cameras){
            if(!tile.isConnected || !cam.video.isConnected || cam.video.videoWidth!==cam.width ||
                cam.video.videoHeight!==cam.height || !navigator.onLine || (!cam.error && now-cam.last>2500)){
                release(tile);changed=true;
            }
        }
        for(const tile of tiles.values()){
            const video=tile.querySelector('video');
            if(!tile.activeStream || !video?.videoWidth || !video.videoHeight || video.readyState<2 ||
               video.paused || video.ended || !navigator.onLine)continue;
            let cam=cameras.get(tile);
            // Leave the failed camera idle until the user resets it or the player reconnects.
            // A playback clock can advance even when the decoder repeats a frame.
            if(cam?.error || cam?.pending || cam?.callback!=null || cam?.stamp===video.currentTime)continue;
            cam??=attach(tile,video);
            cam.stamp=video.currentTime;
            cam.captured=Date.now()/1000;
            try{
                const {ctx,w,h,id}=cam;
                ctx.drawImage(video,0,0,w,h);
                const pixels=ctx.getImageData(0,0,w,h).data;
                worker.postMessage({id,w,h,pixels,stamp:cam.stamp},[pixels.buffer]);
                if(video.requestVideoFrameCallback){
                    cam.callback=video.requestVideoFrameCallback(()=>{cam.callback=null;});
                }
                cam.pending=true;
            }catch{cam.error=true;cam.ready=false;paint(cam);changed=true;}
        }
        if(changed){readout();updateSourceTileStates();}
    }
    function receive({data:{id,stamp,initial,learning,resetVotes,area,heat,edges}}){
        const cam=[...cameras.values()].find(item=>item.id===id);
        if(!cam || cam.stamp!==stamp || !running || !onScreen())return;
        const wasReady=cam.ready, previous=cam.learning, wasAlert=cam.hits.filter(Boolean).length>=3;
        cam.last=performance.now();
        cam.pending=false;
        cam.ready=!learning;
        cam.learning=learning;
        if(learning || initial || resetVotes)cam.hits=[];
        if(edges)cam.edges=edges;
        cam.heat=heat;
        cam.area=area;
        if(area!=null){
            cam.hits.push(area>=limit);
            if(cam.hits.length>5)cam.hits.shift();
        }
        report(cam);
        paint(cam);
        if(cam===current())readout();
        if(wasReady!==cam.ready || previous!==learning || wasAlert!==(cam.hits.filter(Boolean).length>=3))updateSourceTileStates();
    }
    function badge(tile){
        const cam=cameras.get(tile);
        if(!running)return ['idle',''];
        if(cam?.error)return ['waiting',t('Could not read the video. Reconnect the camera.')];
        if(!cam?.ready || !onScreen()){
            const message=cam?.learning==='view'?'Relearning view…':'Setting reference…';
            return ['waiting',t(message),'starting'];
        }
        if(cam.hits.filter(Boolean).length>=3)return ['alert',t('Scene changed')];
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
        if(running || !selected || state.autoAnalysis)return;
        try{
            worker=new Worker('/static/js/scene-worker.js?v=cv-ref-1');
            worker.onmessage=receive;
            worker.onerror=()=>{stop();uiActions.notice('Analysis unavailable. Try again.');};
            running=true;
            timer=setInterval(sample,250);
            sample();
        }catch{stop();uiActions.notice('Analysis unavailable. Try again.');}
    }
    function select(value){
        selected=value;
        document.body.classList.toggle('scene-mode',value);
        el('scene-settings').hidden=el('scene-panel').hidden=!value;
        if(!value)stop();
        else {el('category-cv').checked=true;readout();}
        updateSourceTileStates();
        window.refreshMonitorProfile?.();
        document.dispatchEvent(new Event('cv-mode'));
    }
    for(const pct of limits){
        const button=uiActions.node('button',pct+'%');
        button.type='button';
        button.setAttribute('aria-pressed',String(limit===pct));
        button.onclick=()=>{
            if(limit===pct)return;
            limit=pct;
            document.dispatchEvent(new Event('cv-limit'));
            for(const other of el('scene-levels').children)other.setAttribute('aria-pressed',String(other===button));
            for(const cam of cameras.values()){cam.hits=[];report(cam,true);paint(cam);}
            readout();updateSourceTileStates();
        };
        el('scene-levels').append(button);
    }
    el('scene-reset').onclick=()=>{
        const cam=current();
        if(cam){release(cam.tile);readout();updateSourceTileStates();sample();}
    };
    document.addEventListener('visibilitychange',()=>{
        if(!running)return;
        if(document.hidden){
            clearInterval(timer);
            for(const cam of cameras.values()){
                report(cam,true);
                worker.postMessage({id:cam.id,paused:true});
                cam.hits=[];cam.pending=false;cam.stamp=null;cam.heat=null;cam.area=null;cam.ready=false;
                paint(cam);
            }
            updateSourceTileStates();
        }else {
            // Keep the last stable reference across tab switches, but do not count hidden time.
            for(const cam of cameras.values())cam.last=performance.now();
            timer=setInterval(sample,250);sample();
        }
    });
    document.addEventListener('language-changed',()=>{if(selected)readout();});
    window.addEventListener('pagehide',()=>{if(selected)stop();});
    return {get selected(){return selected;},get limit(){return limit;},get running(){return running;},select,start,stop,badge,release,readout};
})();
