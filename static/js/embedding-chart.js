/* Independent visualization. The optional encoder is allocated only after
 * explicit file selection. No backend changes, telemetry or camera uploads. */
window.embeddingChart=(()=>{
    const el=id=>document.getElementById('embedding-'+id),t=key=>i18n.t(key);
    const panel=el('panel'), canvas=el('chart'), slider=el('slider'), picker=el('file');
    const input=document.createElement('canvas');
    input.width=input.height=224;
    const ctx=input.getContext('2d',{willReadFrequently:true});
    const store=new EmbeddingSpace.Store();
    let worker, timer, watchdog, ready=false, pending=null, nextAt=0, generation=0, lastVideo;
    let points=[], selected=null, source='', start=0, end=0, signature='', notice='', ms=0;
    const clock=stamp=>new Date(stamp*1000).toLocaleString(i18n.language,{
        hourCycle:'h23',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'
    });
    const canCapture=()=>!panel.hidden && !document.hidden && document.body.dataset.page==='monitor' &&
        state.autoAnalysis && state.connected && navigator.onLine;
    function status(){
        const toggle=el('toggle');
        toggle.textContent=t(worker?'Stop sampling':store.rows.length?'Resume with model':'Load vision model');
        el('empty').hidden=!!worker || !!points.length;
        const detail=worker&&!ready?'Loading vision model…':notice;
        el('status').textContent=detail?t(detail):worker?
            [t('Every 15 s'),ms?ms+' ms':'',points.length?'':t('No samples in this range')].filter(Boolean).join(' · '):
            store.rows.length?t('Sampling stopped'):'';
    }
    function stop(message=''){
        clearInterval(timer);clearTimeout(watchdog);worker?.terminate();worker=null;
        pending=null;ready=false;generation++;lastVideo=null;nextAt=0;ms=0;
        ctx.clearRect(0,0,224,224);
        notice=message;status();
    }
    function waitForResult(){
        clearTimeout(watchdog);
        watchdog=setTimeout(()=>stop('Image sampling failed. Reload the model.'),90000);
    }
    function capture(){
        if(!ready || pending)return;
        if(!canCapture()){
            notice='Waiting for active monitoring';status();return;
        }
        const tile=tiles.get(source), video=tile?.querySelector('video');
        if(!tile?.activeStream || !video || video.readyState<2 || video.paused || video.ended || !video.videoWidth){
            notice='Waiting for camera';status();return;
        }
        if(Date.now()<nextAt)return;
        if(lastVideo?.video===video && lastVideo.time===video.currentTime){
            notice='Waiting for camera';status();return;
        }
        try{
            ctx.drawImage(video,0,0,224,224);
            const pixels=ctx.getImageData(0,0,224,224).data;
            ctx.clearRect(0,0,224,224);
            lastVideo={video,time:video.currentTime};
            pending={source,video,stamp:Date.now()/1000,generation,epoch:state.analysisEpoch};
            nextAt=Date.now()+15000;
            worker.postMessage({pixels},[pixels.buffer]);
            waitForResult();notice='Sampling image…';status();
        }catch{stop('Could not read the video. Reconnect the camera.');}
    }
    function receive({data}){
        clearTimeout(watchdog);
        if(data.type==='invalid')return stop('Choose the installed SigLIP 2 vision_model_fp16.onnx file.');
        if(data.type==='ready'){
            ready=true;notice='';status();timer=setInterval(capture,1000);capture();return;
        }
        if(data.type!=='vector')return stop('Image sampling failed. Reload the model.');
        const task=pending,tile=tiles.get(source);pending=null;notice='';
        if(task && canCapture() && task.source===source && task.generation===generation &&
           task.epoch===state.analysisEpoch && tile?.activeStream && task.video===tile.querySelector('video') &&
           task.video.readyState>=2 && !task.video.ended && !task.video.paused){
            ms=data.ms;
            store.add(source,task.stamp,data.vector,task.generation);
            render();
        }
        status();
    }
    picker.onchange=()=>{
        const file=picker.files[0];picker.value='';
        if(!file)return;
        stop();
        if(!state.autoAnalysis || panel.hidden)return stop('Start monitoring before loading the model.');
        if(!window.isSecureContext || !crypto.subtle)return stop('Open over localhost or HTTPS.');
        if(file.size!==186039516)return stop('Choose the installed SigLIP 2 vision_model_fp16.onnx file.');
        try{
            worker=new Worker('/static/js/embedding-worker.js?v=1',{type:'module'});
            worker.onmessage=receive;
            worker.onerror=()=>stop('Image sampling failed. Reload the model.');
            worker.postMessage({file});waitForResult();status();
        }catch{stop('Image sampling failed. Reload the model.');}
    };
    el('toggle').onclick=()=>{
        if(worker)return stop();
        if(!state.autoAnalysis)return stop('Start monitoring before loading the model.');
        picker.click();
    };
    function index(){
        const i=points.findIndex(row=>row.stamp===selected);
        return i>=0?i:points.length-1;
    }
    function choose(i){
        if(!points[i])return;
        selected=i===points.length-1?null:points[i].stamp;
        paint();
    }
    function marker(){
        const mark=el('marker');
        mark.hidden=panel.hidden || !points.length || selected==null;
        if(!mark.hidden)mark.style.left=100*(selected-start)/(end-start)+'%';
    }
    function paint(){
        marker();
        if(!points.length)return;
        const current=index(), point=points[current], time=clock(point.stamp);
        slider.max=String(points.length-1);slider.value=String(current);
        slider.disabled=points.length<2;
        slider.setAttribute('aria-label',t('Sample time'));
        el('prev').disabled=current===0;el('next').disabled=current===points.length-1;
        el('prev').setAttribute('aria-label',t('Previous sample'));
        el('next').setAttribute('aria-label',t('Next sample'));
        el('clock').textContent=time;
        el('step').textContent=point.delta==null?'—':point.delta.toFixed(3);
        el('origin').textContent=point.fromStart.toFixed(3);
        const summary=[time,t('From previous')+' '+el('step').textContent,t('From start')+' '+el('origin').textContent].join(' · ');
        slider.setAttribute('aria-valuetext',summary);
        canvas.setAttribute('aria-label',t('Image similarity')+' · '+summary);
        const c=canvas.getContext('2d'),dpr=Math.min(devicePixelRatio,2);
        const w=canvas.clientWidth,h=canvas.clientHeight;
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.scale(dpr,dpr);
        c.lineWidth=1;c.strokeStyle='#afc4cb19';c.beginPath();
        for(let x=w/2;x<=w;x+=32)for(const u of [x,w-x]){c.moveTo(u,0);c.lineTo(u,h);}
        for(let y=h/2;y<=h;y+=32)for(const v of [y,h-y]){c.moveTo(0,v);c.lineTo(w,v);}
        c.stroke();
        c.strokeStyle='#afc4cb77';c.setLineDash([3,4]);c.beginPath();
        points.forEach((p,i)=>{
            if(!i || p.delta==null || p.stamp-points[i-1].stamp>35)c.moveTo(p.x,p.y);
            else c.lineTo(p.x,p.y);
        });
        c.stroke();c.setLineDash([]);
        const style=getComputedStyle(canvas);
        const rgb=key=>style.getPropertyValue(key).trim().match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16));
        const blue=rgb('--data-miss'),green=rgb('--data-hit');
        points.forEach((p,i)=>{
            const k=points.length===1?1:i/(points.length-1);
            const color=blue.map((v,j)=>Math.round(v*(1-k)+green[j]*k)).join(',');
            c.beginPath();c.arc(p.x,p.y,p.r,0,2*Math.PI);
            c.fillStyle='rgba('+color+',.26)';c.fill();
            c.strokeStyle='rgb('+color+')';c.lineWidth=1.5;c.stroke();
        });
        c.strokeStyle=style.getPropertyValue('--ink');c.lineWidth=2;
        c.beginPath();c.arc(point.x,point.y,point.r+4,0,2*Math.PI);c.stroke();
        c.fillStyle=c.strokeStyle;c.beginPath();c.arc(point.x,point.y,2.5,0,2*Math.PI);c.fill();
    }
    function render(force=false){
        if(panel.hidden || !panel.clientWidth)return;
        const rows=store.window(source,start,end,panel.clientWidth<580?72:144);
        el('body').hidden=!rows.length;
        const key=[source,rows.length,rows[0]?.stamp,rows.at(-1)?.stamp,canvas.clientWidth,canvas.clientHeight,i18n.language].join('|');
        if(!force && signature===key){marker();return;}
        signature=key;
        points=EmbeddingSpace.project(rows,canvas.clientWidth,canvas.clientHeight);
        if(!points.some(row=>row.stamp===selected))selected=null;
        paint();status();
    }
    function sync(mode,id,from,to){
        panel.hidden=!mode || mode==='cv' || mode==='describe';
        if(panel.hidden && worker)stop();
        if(panel.hidden)el('marker').hidden=true;
        if(id!==source){
            generation++;selected=null;nextAt=0;lastVideo=null;
        }
        source=id;start=from;end=to;
        render();
    }
    slider.oninput=()=>choose(Number(slider.value));
    el('prev').onclick=()=>choose(index()-1);
    el('next').onclick=()=>choose(index()+1);
    canvas.onclick=e=>{
        const rect=canvas.getBoundingClientRect();
        let nearest=-1,best=Infinity;
        for(const [i,row] of points.entries()){
            const dist=Math.hypot(e.clientX-rect.left-row.x,e.clientY-rect.top-row.y);
            if(dist<=Math.max(22,row.r) && dist<=best){nearest=i;best=dist;}
        }
        choose(nearest);
    };
    el('review').onclick=()=>{
        if(points.length)document.dispatchEvent(new CustomEvent('embedding-review',{detail:{source,stamp:points[index()].stamp}}));
    };
    document.addEventListener('language-changed',()=>{render(true);status();});
    new ResizeObserver(()=>render()).observe(canvas);
    document.addEventListener('visibilitychange',()=>{generation++;lastVideo=null;});
    document.addEventListener('monitor-status',()=>{
        if(!state.autoAnalysis && worker)stop();
        if(state.autoAnalysis && notice==='Start monitoring before loading the model.'){notice='';status();}
    });
    window.addEventListener('pagehide',()=>stop());
    return {sync};
})();
