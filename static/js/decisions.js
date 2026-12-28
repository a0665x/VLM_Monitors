/* Parallel decisions use candidate scores, never invented model percentages. */
(() => {
  const defaults = {person:'有人出現',baby:'寶寶哭鬧',fire:'火焰警示',smoke:'煙霧警示',pet:'寵物活動'};
  let labels=defaults, customKey='';
  const labelFor=id=>Object.hasOwn(defaults,id)?t(defaults[id]):labels[id];
  const outcomes = ['present','absent','unknown'];
  const outcomeLabels = {present:'Present',absent:'Absent',unknown:'Unknown'};

  let status, settings, pending=false, renderKey='', panel, structureKey='', view;
  const t = key => window.i18n.t(key);
  const node = (tag, text, cls) => {const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const isMulti = () => !!settings && !['direct','describe','cv','off'].includes(settings.mode);
  let cardKey='', desired=null, savingCards=false, saveTimer;
  function previewCards() {
    if(!desired)return;
    for(const button of document.querySelectorAll('.scenario-card:not([data-scenario="custom"])'))
      button.setAttribute('aria-pressed',String(desired.scenarios.includes(button.dataset.scenario)));
    i18n.text(document.getElementById('scenario-mode-hint'),'Applying…');
  }
  async function saveCards() {
    if(!desired || savingCards)return;
    if(pending){saveTimer=setTimeout(saveCards,80);return;}
    savingCards=true;
    let saved=false;
    try {
      while(desired && desired.mode===settings.mode) {
        const request=desired;
        saved=await requestSettings(request);
        if(!saved || request===desired)break;
      }
      return saved;
    } finally {
      desired=null;savingCards=false;cardKey='';if(status)render(status,true);else syncCards();
    }
  }
  async function flushEdits(){
    const limit=Date.now()+6000;
    while((savingCards || pending) && Date.now()<limit)await new Promise(resolve=>setTimeout(resolve,40));
    if(pending || savingCards){await uiActions.notice('Analysis is busy. Wait before switching.');return false;}
    if(!desired)return true;
    clearTimeout(saveTimer);
    return saveCards();
  }
  let questionSave = Promise.resolve(true);
  function saveQuestion() {
    const input = document.getElementById('describe-question');
    if (!input || settings?.mode !== 'describe') return questionSave;
    const value = input.value.trim();
    if (value === (settings.question || '')) return questionSave;
    if (pending) return questionSave.then(()=>pending?false:saveQuestion());
    questionSave = requestSettings({...settings,question:value}).then(ok => {
      setText('describe-state',ok ? 'Settings saved automatically' : 'Failed to update prompt');
      if(ok && value===input.value.trim()) input.dataset.edited = '';
      return ok;
    });
    return questionSave;
  }
  window.flushDescription = saveQuestion;

  async function requestSettings(next) {
    if(pending)return false;
    pending=true;
    try {
      if(next && status?.auto_analyze && next.mode==='jev'){
        if(!await uiActions.ask('Pause monitoring?',
            'Jev needs a new transfer confirmation. Pause monitoring before changing these settings.', 'Pause monitoring') ||
            !await pauseForChange()) {
          return false;
        }
      }
      const response=await fetch('/api/settings/decisions',next?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...next,...cameraView.target(),epoch:status?.analysis_epoch})}:{});
      const data=await response.json();if(!response.ok)throw new Error(data.error);
      settings=data.settings;
      syncCards();
      if(next && typeof loadStatus==='function') await loadStatus();
      return true;
    } catch(error) {
      if(next)await uiActions.notice(error.message);
      else if(typeof showToast==='function')showToast(t(error.message),'error');
      return false;
    } finally {pending=false;}
  }
  function syncCustom(){
    const items=settings?.custom_scenarios||[];
    const key=JSON.stringify([items.map(r=>[r.id,r.name]),i18n.language]);
    if(key===customKey)return;
    customKey=key;
    labels={...defaults,...Object.fromEntries(items.map(row=>[row.id,row.name]))};
    const add=document.querySelector('.scenario-card[data-scenario=custom]');
    if(!add)return;
    const grid=add.parentElement;
    grid.querySelectorAll('[data-user-card]').forEach(card=>card.remove());
    for(const [index,row] of items.entries()){
      const card=node('button',null,'scenario-card');
      card.type='button';card.dataset.scenario=row.id;
      card.dataset.userCard='';card.dataset.noI18n='';
      card.append(node('span',String(index+6).padStart(2,'0'),'scenario-number'),
        node('strong',row.name),node('small',t('Custom scenario')));
      grid.insertBefore(card,add);
    }
  }
  function syncCards() {
    const key=JSON.stringify([settings,i18n.language]);
    if(cardKey===key)return;
    cardKey=key;
    const active=isMulti();
    syncCustom();
    if(document.getElementById('describe-settings') && settings) {
      const describing = settings.mode === 'describe';
      document.body.classList.toggle('describing',describing);
      const input = document.getElementById('describe-question');
      if(input) {
        document.getElementById('describe-settings').hidden = !describing;
        if(!input.dataset.edited && document.activeElement !== input) input.value = settings.question || '';
      }
    }
    document.body.classList.toggle('parallel-decisions',active);
    document.querySelectorAll('.scenario-card').forEach(card=>{
      if(card.dataset.scenario==='custom')return;
      if(active)card.setAttribute('aria-pressed',String((desired||settings).scenarios.includes(card.dataset.scenario)));
      card.hidden=!active && card.hasAttribute('data-user-card');
      card.disabled=settings?.mode==='describe';
    });
    if(settings?.mode==='direct' && typeof markScenario==='function' &&
       document.getElementById('prompt-textarea')?.value === appliedPrompt)markScenario(appliedPrompt);
    if(panel)panel.hidden=!active;
    const hint=document.getElementById('scenario-mode-hint');if(hint)i18n.text(hint,'Select scenarios to score. Edit names and conditions in Settings.');
    if(desired)previewCards();
  }
  const percent=score=>(score*100).toFixed(2);
  function chart(canvas, current, selected, threshold) {
    // Reserve the scale first, then divide the actual plot into equal columns.
    // Five columns fit even in the 320px layout. Extra classes can scroll.
    const available=canvas.parentElement.clientWidth;
    if(!available)return;
    const compact=available<520;
    const left=compact?28:40, right=compact?4:12;
    const width=Math.max(available,left+right+selected.length*46),height=196;
    const top=28,bottom=154,slot=(width-left-right)/Math.max(1,selected.length);
    const bar=Math.min(64,slot*.54);
    const style=getComputedStyle(canvas);
    const color=name=>style.getPropertyValue('--'+name).trim();
    const colors=['data-hit','data-miss','data-unknown'].map(color);
    canvas.style.width=width+'px';
    canvas.parentElement.classList.toggle('can-scroll',width>available);
    if(canvas.width!==width*2||canvas.height!==height*2){canvas.width=width*2;canvas.height=height*2;}
    const c=canvas.getContext('2d');
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,width,height);
    c.textAlign='right';
    c.font='12px system-ui';c.fillStyle=color('secondary');c.strokeStyle='#30434d';c.lineWidth=1;
    for(const value of [0,.25,.5,.75,1]){
      const y=bottom-value*(bottom-top);
      c.beginPath();c.moveTo(left,y);c.lineTo(width-right,y);c.stroke();
      c.fillText(String(value*100),left-(compact?4:8),y+4);
    }
    selected.forEach((id,index)=>{
      const result=current?.results?.[id], score=result?.probabilities?.present;
      if(!Number.isFinite(score))return;
      const x=left+slot*(index+.5), h=Math.max(1,score*(bottom-top));
      const outcome=current.triggers?.[id]?.history?.at(-1) ?? result.state;
      c.fillStyle=outcome==='below'?colors[1]:colors[outcomes.indexOf(outcome)]||colors[2];
      c.beginPath();c.roundRect(x-bar/2,bottom-h,bar,h,[4,4,0,0]);c.fill();
    });
    // Keep the guide visible across filled bars and the numbers legible on top.
    const y=bottom-(bottom-top)*threshold/100;
    c.save();
    c.setLineDash([6,4]);
    c.beginPath();c.moveTo(left,y);c.lineTo(width-right,y);
    c.strokeStyle=color('surface-chart');c.lineWidth=3;c.stroke();
    c.strokeStyle=color('data-threshold');c.lineWidth=1.5;c.stroke();
    c.restore();
    c.textAlign='center';
    c.strokeStyle=color('surface-chart');c.lineWidth=4;c.lineJoin='round';
    selected.forEach((id,index)=>{
      const x=left+slot*(index+.5), result=current?.results?.[id], score=result?.probabilities?.present;
      c.font=slot<54?'600 12px ui-monospace,monospace':'600 13px ui-monospace,monospace';
      if(Number.isFinite(score)){
        const labelY=bottom-score*(bottom-top)-7;
        const text=percent(score), alarm=current?.triggers?.[id]?.active;
        const labelX=x+(alarm?5:0), max=slot-(alarm?13:4);
        c.strokeText(text,labelX,labelY,max);
        c.fillStyle=color('ink');c.fillText(text,labelX,labelY,max);
        if(alarm)triggerPreview.draw(c,labelX-Math.min(max,c.measureText(text).width)/2-5,labelY-4,color('data-alarm'));
      }else{
        c.fillStyle=color('secondary');c.fillText(result?t('Unknown'):'—',x,bottom-12,slot-5);
      }
      c.fillStyle=color('ink');c.font=slot<60?'500 12px system-ui':'500 13px system-ui';
      const label=labelFor(id), words=label.includes(' ')?label.split(' '):[...label];
      let line='',lines=[];
      if (words.length===4 && !label.includes(' ') && c.measureText(label).width>slot-6) {
        lines=[words.slice(0,2).join(''),words.slice(2).join('')];
        words.length=0;
      }
      for(const word of words){
        const next=line+(line&&label.includes(' ')?' ':'')+word;
        if(c.measureText(next).width>slot-6&&line){lines.push(line);line=word;}else line=next;
      }
      if(line)lines.push(line);
      lines.slice(0,2).forEach((text,i)=>c.fillText(i===1&&lines.length>2?text+'…':text,x,bottom+18+i*14,slot-6));
    });
  }

  function render(data, force=false) {
    status=data;settings=data.decision_settings||settings;syncCards();
    if(!isMulti()||!panel){renderKey='';return;}
    const current=data.decision_result;
    const enabled=new Set((desired||settings).scenarios);
    const slots=Object.keys(labels),selected=slots.filter(id=>enabled.has(id));
    const badge=document.getElementById('status-text');
    const triggered=data.source_results?.[data.source_id]?.triggers || [];
    if(badge && !data.sound_risk) {
      if (triggered.length && !data.last_inference_error) {
        badge.textContent=t('Triggered')+' · '+triggered.map(id=>labelFor(id)||id).join('、');
      } else {
        i18n.text(badge,data.last_inference_error?'分析失敗':data.analysis_running?'正在分析':current?'Scores ready':'尚未分析');
      }
    }
    const threshold=settings.score_threshold??50;
    const wait=data.continuous_analysis?t('Continuous analysis'):
      Number.isFinite(data.analysis_interval)?t('Wait between rounds')+' '+Math.max(.1,data.analysis_interval)+'s':'';
    const required=data.decision_window?.[1];
    const key=JSON.stringify([data.source_id,data.analysis_epoch,threshold,required,wait,current?.sequence,current?.frame_id,current?.timestamp,
      current?.triggers,data.last_inference_error,customKey,selected,current?false:data.analysis_running]);
    if(key===renderKey&&!force)return;
    renderKey=key;
    if(structureKey!==customKey){
      const expanded=panel.querySelector('details')?.open;
      structureKey=customKey;
      panel.replaceChildren();
      const header=node('div',undefined,'profile-header');
      const meta=node('span','','score-meta');
      meta.dataset.noI18n='';
      header.append(node('h3',t('Latest inference scores')),meta);
      const timing=node('div','','score-timing');
      timing.dataset.noI18n='';
      const legend=node('div',undefined,'window-legend');
      legend.dataset.noI18n='';
      const guide=node('span','','score-guide');
      legend.append(guide,node('span',t('Hit'),'hit'),node('span',t('Miss'),'miss'),node('span',t('Unknown'),'unknown'),
                    node('span',t('Alarm'),'alarm'));
      const canvas=node('canvas',undefined,'decision-distribution');
      canvas.setAttribute('role','img');
      const plot=node('div',undefined,'decision-plot');
      plot.tabIndex=0;plot.setAttribute('role','region');plot.setAttribute('aria-label',t('Scenario scores'));
      plot.append(canvas);
      const details=node('details');details.open=!!expanded;details.append(node('summary',t('Full distribution')));
      const table=node('table',undefined,'decision-table'),head=node('tr');
      [t('Scenario'),...outcomes.map(x=>t(outcomeLabels[x]))].forEach(label=>head.append(node('th',label)));table.append(head);
      const cells={};
      for(const id of slots){
        const row=node('tr');row.append(node('td',labelFor(id)));
        cells[id]=outcomes.map(()=>{const cell=node('td','—');row.append(cell);return cell;});table.append(row);
      }
      table.dataset.noI18n='';
      details.append(table,node('p',t('Relative scores only. Verify important events. Notifications are off in this mode.'),'decision-note'));
      panel.append(header,timing,plot,legend,details);
      guide.id='score-guide';
      canvas.setAttribute('aria-describedby',guide.id);
      const clock=new Intl.DateTimeFormat(i18n.language,
        {hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3});
      view={meta,canvas,cells,guide,timing,clock};
    }
    const camera=data.camera_modes && data.source_id && typeof cameraView!=='undefined'?cameraView.label(data.source_id):'';
    const sampledAt=current && new Date(current.timestamp);
    const clock=sampledAt && Number.isFinite(sampledAt.getTime())?view.clock.format(sampledAt):'—';
    view.meta.textContent=[camera,data.last_inference_error?t('Analysis unavailable. Try again.'):
      current?[current.sequence?'#'+current.sequence:'',clock].filter(Boolean).join(' · '):
        t(data.analysis_running?'Updating scores…':'Turn on AI monitoring to see scores.')].filter(Boolean).join(' · ');
    view.timing.textContent=[wait,current?.same_scores>1?t('Same scores')+' ×'+current.same_scores:''].filter(Boolean).join(' · ');
    view.guide.textContent=t('Score threshold')+' '+threshold+'%'+(required?' · '+t('Required hits')+' '+required+'/5':'');
    for(const id of slots){
      const probs=enabled.has(id) && current?.results?.[id]?.probabilities;
      view.cells[id][0].parentElement.classList.toggle('inactive',!enabled.has(id));
      outcomes.forEach((outcome,index)=>view.cells[id][index].textContent=Number.isFinite(probs?.[outcome])?percent(probs[outcome]):'—');
    }
    view.canvas.setAttribute('aria-label',selected.map(id=>{
      const score=current?.results?.[id]?.probabilities?.present;
      const value=Number.isFinite(score)?percent(score)+'%':t(current?.results?.[id]?'Insufficient visual evidence':'尚未分析');
      return labelFor(id)+': '+value+(current?.triggers?.[id]?.active?triggerPreview.label():'');
    }).join(' · '));
    chart(view.canvas,current,selected,threshold);
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const host=document.querySelector('.scenario-workspace');
    panel=node('section',undefined,'decision-panel');panel.id='decision-panel';panel.hidden=true;
    if(host){
      host.append(document.getElementById('describe-template').content.cloneNode(true));
      const question = document.getElementById('describe-question');
      bindDictation(question);
      let questionTimer;
      question.addEventListener('input',e => {
        clearTimeout(questionTimer);
        if(!e.isComposing)questionTimer=setTimeout(saveQuestion,600);
        question.dataset.edited = '1';
        setText('describe-state','Editing…');
      });
      question.addEventListener('change',saveQuestion);
      (document.body.dataset.page==='settings'?document.getElementById('settings-chart'):document.getElementById('monitor-chart')).append(panel);
      const hint=node('p',undefined,'decision-note');hint.id='scenario-mode-hint';host.insertBefore(hint,host.querySelector('.scenario-grid'));
      document.querySelector('.scenario-grid').addEventListener('click',async event=>{
        if(!isMulti())return;
        const card=event.target.closest('.scenario-card');if(!card)return;
        event.preventDefault();event.stopImmediatePropagation();
        const id=card.dataset.scenario;
        if(id==='custom')return scenarioEditor.add();
        if(!labels[id] || !settings)return;
        const prior=(desired||settings).scenarios;
        const selected=prior.includes(id)?prior.filter(x=>x!==id):[...prior,id];
        if(!selected.length){uiActions.notice('Keep at least one scenario selected.');return;}
        desired={mode:settings.mode,scenarios:selected};
        previewCards();
        if(status)render(status,true);
        clearTimeout(saveTimer);
        saveTimer=setTimeout(saveCards,110);
      },true);
      window.flushDecisionEdits=flushEdits;
      document.addEventListener('monitor-status',event=>render(event.detail));
    }else{
      document.querySelector('.optional-ai')?.append(panel);
      document.addEventListener('monitor-status',event=>render(event.detail));
      document.querySelector('.optional-ai')?.addEventListener('toggle',() => {if(status)render(status,true);});
    }
    document.addEventListener('language-changed',()=>{if(status)render(status,true);});
    if('ResizeObserver' in window){
      let width=0;
      new ResizeObserver(([entry])=>{
        const next=entry.contentRect.width;
        if(next && next!==width && status)render(status,true);
        width=next;
      }).observe(panel);
    }
    let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(status)render(status,true);},150);});
  });
})();
