(()=>{
 const el=id=>document.getElementById(id),t=key=>i18n.t(key);
 const player=window.archivePlayer;
 let exporting=false, exportError='';
 for(const id of ['export-day','export-button','archive-source','archive-enabled','record-mode'])el(id).disabled=true;
 let data,sources=[],refreshId=0,version=0,viewKey='',changing=false,modeKey='',daySignature='';
 const localDay=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const calendar=el('playback-day');
 function syncCalendar(){
  const today=localDay(new Date());
  if(calendar.max!==today)calendar.max=today;
  el('next-day').disabled=!calendar.value || calendar.value>=today;
  uiActions.reason(el('next-day'),el('next-day').disabled?'Today is the latest available day.':'');
 }
 function chooseDay(value){
  const today=localDay(new Date());
  calendar.value=value && value<=today ? value : today;
  syncCalendar();
  recordingState();
  loadDay();
 }
 const params=new URLSearchParams(location.search);
 let seek=Number(params.get('at')), targetSource=params.get('source_id');
 if(!Number.isFinite(seek)||seek<=0||seek>Date.now()/1000+60||!targetSource)seek=0;
 calendar.value=localDay(seek?new Date(seek*1000):new Date());
 syncCalendar();
 async function request(path,body){const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;}
 function message(text){el('archive-message').textContent=t(text||'');}
 async function loadDay(force=false){
  const source=el('archive-source').value,day=calendar.value;
  if(!day)return;
  const key=source+'/'+day;
  if(!force && key===viewKey)return;
  const changed=key!==viewKey, token=++version, loadedVersion=playbackSignature();
  viewKey=key;
  const date=new Date(day+'T00:00:00'),tomorrow=new Date(date);
  tomorrow.setDate(tomorrow.getDate()+1);
  const start=date.getTime()/1000,end=tomorrow.getTime()/1000;
  if(changed){
   daySignature='';
   player.update({frames:[],events:[],clips:[]},start,end,true);
  }
  if(!source)return;
  try{
   const result=await request('/api/archive/playback?'+new URLSearchParams({source_id:source,start,end}));
   if(token===version){
    player.update(result,start,end);
    if(seek && targetSource===source && seek>=start && seek<end) {
     player.seek(seek);
     seek=0;
    }
    daySignature=loadedVersion;
   }
  }catch(e){if(token===version)message(e.message);}
 }
 function playbackSignature(){
  const u=data?.usage;
  return JSON.stringify([u?.latest,u?.oldest,u?.clips,u?.latest_clip,u?.n,data?.events?.[0]?.id,data?.events?.[0]?.end,i18n.language]);
 }
 const cameraConfig=source=>data.recordings ? data.recordings[source]?.config : data.config;
 function recordingState(){
  if(!data)return;
  const source=el('archive-source').value;
  const config=cameraConfig(source);
  const toggle=el('archive-enabled');
  toggle.checked=!!config?.enabled&&config.source_id===source;
  uiActions.busy(toggle,changing);
  toggle.title=!toggle.checked&&!sources.some(s=>s.id===source&&s.ready===true) ? t(uiActions.offline) : '';
  const mode=el('record-mode');
  const nextKey=JSON.stringify([source,config?.source_id,config?.mode]);
  if(nextKey!==modeKey){
   modeKey=nextKey;
   mode.value=config?.mode||'loop';
  }
  mode.disabled=changing;
  el('archive-source').disabled=changing;
  i18n.text(el('empty-hint'),toggle.checked&&calendar.value===localDay(new Date())
    ? 'Waiting for the first recording…' : 'Choose another day or start recording.');
  const activeSource=sources.find(s=>s.id===config?.source_id);
  const active=activeSource?i18n.sourceLabel(activeSource):data.source_labels?.[config?.source_id]||config?.source_id;
  el('recording-state').textContent=config?.enabled ?
   t((data.recordings?data.recordings[source]?.error:data.error)?'Check recording':'Recording')+' · '+active+' · '+t(config.mode==='loop'?'Loop recording':'Timelapse') : t('Recording is off');
 }
 function showExport(){
  const state=data?.job?.state;
  const pending=exporting || state==='working';
  const empty=!data?.days.length;
  uiActions.busy(el('export-button'),pending,empty);
  el('export-day').disabled=empty || pending;
  uiActions.reason(el('export-button'),empty?'Choose another day or start recording.':'');
  const text=pending?'Creating video…':exportError || (state==='ready'?'Video ready':state==='error'?'Video export failed':'');
  el('export-status').textContent=t(text);
  el('downloads').hidden=state!=='ready' || pending;
 }
 async function refresh(){try{
  const id=++refreshId, next=await request('/api/archive');
  if(id!==refreshId)return;
  data=next;
  renderArchive();
  await loadDay(daySignature!==playbackSignature());
 }catch(e){message(e.message);}}
 function renderArchive(){
  if(!data)return;
  const chosen=seek?targetSource:el('archive-source').value;
  const ids=new Map(sources.map(s=>[s.id,i18n.sourceLabel(s)]));
  // Preserve the selected camera when its publisher disappears. Do not silently
  // switch the recording checkbox to the host camera.
  for(const id of [data.config?.source_id,...Object.keys(data.recordings||{}),...(data.recorded_sources||[])]){
    if(id&&!ids.has(id))ids.set(id,(data.source_labels?.[id]||id)+' · '+t('Offline')+' · '+id.slice(-4));
  }
  const sourceKey=JSON.stringify([...ids]);if(el('archive-source').dataset.options!==sourceKey){el('archive-source').replaceChildren(...[...ids].map(([id,label])=>new Option(label,id)));el('archive-source').dataset.options=sourceKey;}el('archive-source').value=ids.has(chosen)?chosen:ids.has(data.config?.source_id)?data.config.source_id:[...ids.keys()][0]||'';recordingState();message(data.error|| (data.storage?.paused?'Host disk space is low. Recording paused.':''));
  el('retention').textContent=`${t('Retention')}: ${data.retention_days} ${t('days')}`;el('usage-meter').value=100*data.usage.bytes/data.quota_bytes;el('usage').textContent=`${(data.usage.bytes/1048576).toFixed(1)} / ${(data.quota_bytes/1048576).toFixed(0)} MB`;
  const dayKey=JSON.stringify(data.days.map(d=>d.day));if(el('export-day').dataset.options!==dayKey){const old=el('export-day').value;el('export-day').replaceChildren(...data.days.map(d=>new Option(d.day,d.day)));if(data.days.some(d=>d.day===old))el('export-day').value=old;el('export-day').dataset.options=dayKey;}
  showExport();
 }
 el('archive-source').onchange=()=>{recordingState();loadDay();};
 calendar.onchange=()=>chooseDay(calendar.value);
 for(const [id,step] of [['previous-day',-1],['next-day',1]])el(id).onclick=()=>{
  const date=new Date((calendar.value||localDay(new Date()))+'T12:00:00');
  date.setDate(date.getDate()+step);
  chooseDay(localDay(date));
 };
 async function changeRecording(enabled,mode) {
  if(changing || !data)return;
  changing=true;
  refreshId++;
  const source=el('archive-source').value, config=cameraConfig(source);
  const label=id=>{
   const current=sources.find(s=>s.id===id);
   return current ? i18n.sourceLabel(current) : data.source_labels?.[id]||id;
  };
  const original=config?.enabled && config.source_id===source ? config.mode : el('record-mode').value;
  el('record-mode').value=original;
  recordingState();
  try {
   const result=await uiActions.record({source,label:label(source),enabled,mode,config,independent:!!data.recordings,
     previous:label(config?.source_id),ready:sources.some(s=>s.id===source && s.ready===true)});
   if(result){data.config=result.config;data.recordings=result.recordings;modeKey='';}
  }catch(e){await uiActions.notice(e.message);}
  finally {
   changing=false;
   recordingState();
   await refresh();
  }
 }
 window.startArchiveLoop=()=>changeRecording(true,'loop');
 el('archive-enabled').onchange=()=>changeRecording(el('archive-enabled').checked,el('record-mode').value);
 el('record-mode').onchange=()=>{
  if(el('archive-enabled').checked)changeRecording(true,el('record-mode').value);
 };
 el('export-day').onchange=()=>{exportError='';showExport();};
 el('export-form').onsubmit=async event=>{
  event.preventDefault();
  if(exporting || el('export-button').disabled || !el('export-day').value)return;
  exporting=true;
  exportError='';
  showExport();
  try{
   await request('/api/archive/export',{day:el('export-day').value});
   data.job={state:'working'};
   await refresh();
  }catch(error){
   exportError='Video export failed';
   uiActions.notice(error instanceof TypeError?'Cannot connect to host.':error.message);
  }finally{
   exporting=false;
   showExport();
  }
 };
 let polling=false;
 async function sync(){
  if(polling||changing||exporting||document.hidden||document.querySelector('.event-review[open]'))return;
  syncCalendar();
  polling=true;
  try{
   sources=(await request('/api/v1/cameras')).sources;
   if(!changing)await refresh();
  }catch(e){message(e.message);}finally{polling=false;}
 }
 sync();
 let nextPoll=0;
 setInterval(()=>{
  const active=data?.job?.state==='working'||data?.config?.enabled||Object.values(data?.recordings||{}).some(r=>r.config.enabled);
  if(active||Date.now()>=nextPoll){nextPoll=Date.now()+10000;sync();}
 },2000);
 document.addEventListener('language-changed',()=>{renderArchive();sync();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)player.pause();else sync();});
 window.addEventListener('pagehide',player.pause);
})();
