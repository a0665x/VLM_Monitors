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
  const isMulti = () => !!settings && !['direct','describe'].includes(settings.mode);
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
      const response=await fetch('/api/settings/decisions',next?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...next,epoch:status?.analysis_epoch})}:{});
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
    const hint=document.getElementById('scenario-mode-hint');if(hint)i18n.text(hint,active?'Select scenarios to score. Edit names and conditions in Settings.':'One VLM prompt at a time. Add a scenario for multiple scores.');
    if(desired)previewCards();
  }
  function chart(canvas, current, selected) {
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
    c.textAlign='center';
    selected.forEach((id,index)=>{
      const x=left+slot*(index+.5), result=current?.results?.[id], score=result?.probabilities?.present;
      c.font=slot<54?'600 12px ui-monospace,monospace':'600 13px ui-monospace,monospace';
      if(Number.isFinite(score)){
        const h=score*(bottom-top);
        c.fillStyle=colors[outcomes.indexOf(result.state)]||colors[2];
        c.beginPath();c.roundRect(x-bar/2,bottom-Math.max(1,h),bar,Math.max(1,h),[4,4,0,0]);c.fill();
        const text=(score*100).toFixed(1), alarm=current?.triggers?.[id]?.active;
        const labelX=x+(alarm?5:0);
        if(alarm)triggerPreview.draw(c,labelX-c.measureText(text).width/2-5,bottom-h-11,color('data-alarm'));
        c.fillStyle=color('ink');c.fillText(text,labelX,bottom-h-7);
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
    const key=JSON.stringify([data.source_id,data.analysis_epoch,current?.frame_id,current?.timestamp,
      current?.triggers,data.last_inference_error,customKey,selected,current?false:data.analysis_running]);
    if(key===renderKey&&!force)return;
    renderKey=key;
    if(structureKey!==customKey){
      const expanded=panel.querySelector('details')?.open;
      structureKey=customKey;
      panel.replaceChildren();
      const header=node('div',undefined,'profile-header');
      const meta=node('span','','score-meta');
      header.append(node('h3',t('Latest inference scores')),meta);
      const legend=node('div',undefined,'window-legend');
      legend.dataset.noI18n='';
      legend.append(node('span',t('Hit'),'hit'),node('span',t('Miss'),'miss'),node('span',t('Unknown'),'unknown'),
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
      panel.append(header,plot,legend,details);
      view={meta,canvas,cells};
    }
    view.meta.textContent=data.last_inference_error?t('Analysis unavailable. Try again.'):
      current?new Date(current.timestamp).toLocaleTimeString(i18n.language):
        t(data.analysis_running?'Updating scores…':'Turn on AI monitoring to see scores.');
    for(const id of slots){
      const probs=enabled.has(id) && current?.results?.[id]?.probabilities;
      view.cells[id][0].parentElement.classList.toggle('inactive',!enabled.has(id));
      outcomes.forEach((outcome,index)=>view.cells[id][index].textContent=probs?(100*probs[outcome]).toFixed(1):'—');
    }
    view.canvas.setAttribute('aria-label',selected.map(id=>{
      const score=current?.results?.[id]?.probabilities?.present;
      const value=Number.isFinite(score)?(score*100).toFixed(1):t(current?.results?.[id]?'Insufficient visual evidence':'尚未分析');
      return labelFor(id)+': '+value+(current?.triggers?.[id]?.active?triggerPreview.label():'');
    }).join(' · '));
    chart(view.canvas,current,selected);
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const host=document.querySelector('.scenario-workspace');
    panel=node('section',undefined,'decision-panel');panel.id='decision-panel';panel.hidden=true;
    if(host){
      host.append(document.getElementById('describe-template').content.cloneNode(true));
      const add=document.getElementById('describe-add');
      add.disabled=true;
      uiActions.reason(add,'Descriptions do not trigger events.');
      const question = document.getElementById('describe-question');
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
