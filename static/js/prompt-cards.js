// Both YES/NO editors use the same shortcuts. Selecting one follows normal text autosave.
const promptCards=(()=>{
    const {node}=uiActions, t=key=>i18n.t(key);
    const editors=new Map();
    let saved=[], recent=[], revision=0, failure=false;

    function highlight(input){
        const view=editors.get(input);
        if(!view)return;
        const value=input.value.trim();
        for(const [button,text] of view.options)
            button.setAttribute('aria-pressed',String(value===text));
    }
    function choose(input,text){
        stopDictation?.();
        input.value=text;
        input.dispatchEvent(new Event('input',{bubbles:true}));
        input.scrollTop=0;
        input.focus({preventScroll:true});
        input.scrollIntoView({block:'nearest'});
        if(input.id==='prompt-textarea')flushMonitorPrompt();
    }
    function render(input,view){
        const {host,options}=view;
        options.clear();
        const presets=node('div',null,'prompt-presets');
        const used=new Set();
        function option(text,cls){
            const button=node('button',null,cls);
            button.title=text;
            button.dataset.noI18n='';
            button.onclick=()=>choose(input,text);
            options.set(button,text);
            used.add(text);
            return button;
        }
        for(const [id,,label,,text] of scenarios){
            if(!text)continue;
            const button=option(text,'prompt-preset');
            button.dataset.promptKey=id;
            button.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="'+scenarioPaths[id]+'"/></svg>';
            button.append(node('span',t(label)));
            presets.append(button);
        }
        const add=node('button',t('Add card'),'prompt-add');
        add.onclick=()=>edit(input);
        presets.append(add);
        host.replaceChildren(presets);
        if(failure){
            const retry=node('button',t('Reload prompt cards'),'btn quiet');
            retry.onclick=load;
            host.append(retry);
        }
        if(saved.length){
            const cards=node('div',null,'saved-prompts');
            for(const item of saved){
                const row=node('div',null,'saved-prompt');
                const button=option(item.text,'prompt-use');
                button.append(node('strong',item.name),node('span',item.text));
                const change=node('button',null,'prompt-edit');
                change.dataset.noI18n='';
                change.setAttribute('aria-label',t('Edit card')+' · '+item.name);
                change.title=t('Edit card');
                change.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15z"/></svg>';
                change.onclick=()=>edit(input,item);
                row.append(button,change);cards.append(row);
            }
            host.append(cards);
        }
        const history=[...new Set(recent)].filter(text=>text && !used.has(text));
        if(history.length){
            const title=node('div',null,'prompt-recent-heading');
            title.append(node('span',t('Recent prompts')));
            const cards=node('div',null,'recent-prompts');
            cards.id=host.id+'-recent';
            for(const text of history){
                const button=option(text,'prompt-recent');
                button.append(node('span',text));
                cards.append(button);
            }
            const more=node('button',null,'prompt-more');
            more.setAttribute('aria-controls',cards.id);
            function expand(){
                more.textContent=t(view.expanded?'Show fewer':'Show all');
                more.setAttribute('aria-expanded',String(view.expanded));
                for(const [i,button] of Array.from(cards.children).entries())button.hidden=!view.expanded && i>=3;
            }
            more.onclick=()=>{view.expanded=!view.expanded;expand();};
            expand();
            if(history.length>3)title.append(more);
            host.append(title,cards);
        }
        highlight(input);
    }
    function refresh(){for(const [input,view] of editors)render(input,view);}
    async function load(){
        const id=++revision;
        try{
            const data=await uiActions.read('/api/prompt/history');
            if(id!==revision)return;
            recent=data.history;
            saved=data.cards||[];
            failure=false;
        }catch{
            if(id!==revision)return;
            failure=true;
        }
        refresh();
    }
    function edit(input,item){
        stopDictation?.();
        const {box,body,buttons,cancel}=uiActions.dialog(item?'Edit card':'Add card');
        const form=node('form',null,'prompt-card-form');
        const name=node('input',null,'form-control'), text=node('textarea',null,'form-control');
        function field(control,key,id,value,limit){
            const label=node('label',t(key));
            label.htmlFor=control.id=id;
            control.maxLength=limit;
            control.value=value;
            form.append(label,control);
        }
        field(name,'Card name','prompt-name',item?.name||'',24);
        field(text,'Detection prompt','prompt-content',item?.text??input.value,1000);
        text.rows=4;
        bindDictation(text);
        const notice=node('p',null,'review-notice');
        notice.setAttribute('role','alert');
        cancel.textContent=t('Cancel');
        cancel.autofocus=false;
        const save=node('button',t('Save and use'),'action-confirm');
        save.type='submit';
        buttons.append(save);
        form.append(notice,buttons);
        body.append(form);
        async function change(action){
            if(save.disabled)return;
            stopDictation?.();
            const data={action,previous:item,name:name.value.trim(),text:text.value.trim()};
            if(action!=='remove'){
                if(!data.name || !data.text){
                    notice.textContent=t('Enter a card name and a prompt.');
                    (!data.name?name:text).focus();return;
                }
                if(scenarios.some(([id,,label])=>id!=='custom' && t(label).toLowerCase()===data.name.toLowerCase())){
                    notice.textContent=t('This card name is already in use.');name.focus();return;
                }
            }
            for(const el of form.elements)el.disabled=true;
            box.oncancel=e=>e.preventDefault();
            try{
                const response=await fetch('/api/prompt/cards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
                const result=await response.json();
                if(response.status===409)await load();
                if(!response.ok)throw Error(result.error);
                revision++;
                saved=result.cards;
                box.close();
                refresh();
                if(action!=='remove')choose(input,data.text);
                else input.focus({preventScroll:true});
            }catch(error){
                notice.textContent=t(error instanceof TypeError?'Cannot connect to host.':error.message);
            }finally{
                for(const el of form.elements)el.disabled=false;
                box.oncancel=null;
            }
        }
        if(item){
            const remove=node('button',t('Remove card'),'prompt-remove');
            remove.onclick=async()=>{
                stopDictation?.();
                if(await uiActions.ask('Remove card?','The current prompt and its history will be kept.','Remove card'))change('remove');
            };
            buttons.prepend(remove);
        }
        form.onsubmit=e=>{e.preventDefault();change(item?'edit':'add');};
        box.showModal();
        name.focus();
    }
    function mount(host,input){
        const view={host,options:new Map(),expanded:false};
        editors.set(input,view);
        input.addEventListener('input',()=>highlight(input));
        render(input,view);
    }
    document.addEventListener('language-changed',refresh);
    return {load,mount,highlight};
})();
