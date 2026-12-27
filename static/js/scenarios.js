/* A name belongs to a saved scenario. Only the decision model sees its condition. */
window.scenarioEditor=(()=>{
    const t=key=>i18n.t(key);
    const {dialog,node}=uiActions;
    const clean=value=>value.trim().replace(/\s+/gu,' ');
    const normalize=value=>clean(value).normalize('NFKC').toLowerCase();
    const newId=()=> 'user_'+Array.from(crypto.getRandomValues(new Uint8Array(6)),
        n=>n.toString(16).padStart(2,'0')).join('');
    function check(row,items){
        if(!row.name || !row.prompt || [...row.name].length>24 || [...row.prompt].length>240)
            return 'Enter a name (1–24 characters) and a condition (1–240 characters).';
        const used=scenarios.slice(0,-1).flatMap(([key,,label])=>[key,label,t(label)]);
        for(const item of items)if(item.id!==row.id)used.push(item.name);
        if(used.some(label=>normalize(label)===normalize(row.name)))return 'This scenario name is already in use.';
        if(items.length>=12 && !items.some(r=>r.id===row.id))return 'You can save up to 12 custom scenarios.';
        return '';
    }
    function create({item,initial='',inSettings=false}={}){
        const ui=dialog(item?'Edit scenario':'Add scenario');
        const {box,body,buttons,cancel}=ui;
        const form=node('form');
        form.className='scenario-form';
        function field(label,id,placeholder,tag='input'){
            const title=node('label',t(label)), input=node(tag,null,'form-control');
            input.id=id;title.htmlFor=id;input.placeholder=t(placeholder);
            input.autocomplete='off';form.append(title,input);return input;
        }
        const name=field('Scenario name','scenario-name','Delivery package');
        const condition=field('Visible condition','scenario-condition','Is a package visible by the door?','textarea');
        condition.rows=3;
        name.value=item?.name||'';condition.value=item?.prompt||initial;
        const count=node('small'), warning=node('p',null,'review-notice');
        warning.setAttribute('role','alert');
        const help=node('p',null,'scenario-help');
        const target=node('div',null,'scenario-target');
        const save=node('button',t(item?'Update scenario':'Add and enable'),'action-confirm');
        cancel.textContent=t('Cancel');cancel.autofocus=false;
        save.type='submit';
        function input(){
            count.textContent=[...condition.value].length+' / 240';
            warning.textContent='';
        }
        form.oninput=input;input();
        form.append(count,target,help,warning,buttons);
        body.append(form);buttons.append(save);
        box.showModal();
        name.focus();
        const id=item?.id||newId();
        function bind(items,submit){
            form.onsubmit=async event=>{
                event.preventDefault();
                if(save.disabled)return;
                const row={id,name:clean(name.value),prompt:clean(condition.value)};
                const problem=check(row,items);
                if(problem){
                    warning.textContent=t(problem);
                    (!row.name || [...row.name].length>24 || problem.includes('already')?name:condition).focus();
                    return;
                }
                const caption=save.textContent;
                save.textContent=t('Applying…');
                form.setAttribute('aria-busy','true');
                for(const el of form.elements)el.disabled=true;
                const wait=setTimeout(()=>{warning.textContent=t('Waiting for the current analysis to finish…');},600);
                box.oncancel=e=>e.preventDefault();
                try{
                    if(await submit(row))box.close();
                }catch(error){warning.textContent=t(error.message);}
                finally{
                    clearTimeout(wait);
                    save.textContent=caption;
                    form.removeAttribute('aria-busy');
                    for(const el of form.elements)el.disabled=false;
                    box.oncancel=null;
                }
            };
        }
        form.onsubmit=e=>e.preventDefault();
        return {box,bind,help,target,warning,save};
    }
    function stage(draft,item,render){
        const editor=create({item,inSettings:true});
        editor.help.textContent=t('Changes are automatic. Earlier events keep their original names.');
        editor.bind(draft.custom_scenarios,row=>{
            if(item)Object.assign(item,row);
            else {draft.custom_scenarios.push(row);draft.scenarios.push(row.id);}
            render(row.id);
            return true;
        });
    }
    function reveal(id,auto){
        const card=document.querySelector('[data-scenario="'+id+'"]');
        card?.focus({preventScroll:true});
        card?.scrollIntoView({block:'center'});
        requestAnimationFrame(()=>{
            const plot=document.querySelector('.decision-plot');
            if(plot)plot.scrollLeft=plot.scrollWidth;
        });
        showToast(auto?'Scenario added. Waiting for the next frame.':'Scenario added. Turn on AI monitoring to see scores.');
    }
    async function add(initial=''){
        const editor=create({initial});
        const {box,bind,help,target,save,warning}=editor;
        save.disabled=true;
        help.textContent=t('Loading…');
        try{
            if(window.flushDecisionEdits && !await window.flushDecisionEdits())throw Error('Refresh settings and try again.');
            if(!await flushMonitorPrompt())throw Error('Failed to update prompt');
            const r=await fetch('/api/settings/decisions');
            if(!r.ok)throw Error('Request failed');
            const {settings,providers,engine,auto,epoch}=await r.json();
            if(!box.open)return;
            const {category,needsEngine,modes}=profilePlan;
            const single=category(settings.mode)==='vlm';
            const items=settings.custom_scenarios||[];
            const model=node('select',null,'form-control');
            if(single){
                save.textContent=t('Add and switch to JEV');
                help.textContent=t('Switch to local multi-scenario analysis. Your VLM prompt is kept. Each scenario gets a score and a timeline row.');
                const label=node('label',t('Decision model'));
                model.id='scenario-model';label.htmlFor=model.id;
                target.append(label,model);
                for(const key of ['laya','smolvlm','siglip2','parallel_decision','ollama_laya']){
                    if(providers[key]?.ready && (!needsEngine(key) || engine.model))
                        model.add(new Option(analysisProfile.summary(key,engine.model),key));
                }
                if(!model.value)throw Error('Configure a local JEV model in Settings first.');
            }else{
                target.append(node('strong',analysisProfile.summary(settings.mode,engine.model)));
                help.textContent=t(settings.mode==='jev'?modes.jev[2]:'Each scenario gets a score and a timeline row.');
            }
            save.disabled=false;
            bind(items,async row=>{
                const mode=single?model.value:settings.mode;
                const body={epoch,mode,category:'jev',custom_scenarios:[...items,row],scenarios:[...settings.scenarios,row.id]};
                if(needsEngine(mode))body.engine=engine;
                if(auto && mode==='jev'){
                    if(!await uiActions.ask('Pause monitoring?',
                        'Jev needs a new transfer confirmation. Pause monitoring before changing these settings.', 'Pause monitoring'))return false;
                    body.pause=true;
                }
                const response=await fetch('/api/settings/profile',{method:'POST',
                    headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
                const data=await response.json();
                if(!response.ok)throw Error(data.error||'Request failed');
                updateRiskStatus(data.status);
                box.close();
                reveal(row.id,data.status.auto_analyze);
                return true;
            });
        }catch(error){
            help.textContent='';
            warning.textContent=t(error.message);
        }
    }
    return {stage,add,reveal};
})();
