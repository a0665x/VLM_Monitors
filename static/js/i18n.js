(function(){
    const languages=['en','zh-TW','ja','ko'];
    const preference='vlm-language';
    let language='en';
    try{
        const saved=localStorage.getItem(preference);
        if(languages.includes(saved))language=saved;
    }catch{}
    const catalog=new Map();
    for(const row of window.UI_TRANSLATIONS){
        for(const key of [row[0],row[1],row[4]])if(key&&!catalog.has(key))catalog.set(key,row);
    }
    // A dialog can be constructed in any supported language.
    for(const row of window.UI_TRANSLATIONS){
        for(const key of row.slice(2,4))if(key&&!catalog.has(key))catalog.set(key,row);
    }
    const entries=new Map(), originals=new WeakMap();
    const attributes=['placeholder','aria-label','aria-description','aria-valuetext','title','alt'];
    const attributeSelector=attributes.map(a=>'['+a+']').join(',');
    const skip='script,style,textarea,code,[data-no-i18n],[data-language-select],#model-select option:not([value=""]),#engine-model,#timeline-camera,#archive-source,.source-tile-title,.source-stream-overlay-text,#explanation-text,#client-result,#view-title,#inference-model,#selected-source-label,#network-engine';
    function t(key){
        const row=catalog.get(String(key));
        return row?row[languages.indexOf(language)]||row[0]:String(key??'');
    }
    function text(element,key){
        if(!element)return;
        const value=typeof key==='function'?key():t(key);
        entries.set(element,key);
        if(element.textContent!==value)element.textContent=value;
    }
    // Remember the source string, but discard it when a builder reuses the node
    // for a new action. Never rewrite values, selected IDs or user content.
    function translate(node,attr){
        const raw=attr?node.getAttribute(attr):node.data;
        const key=raw?.trim();
        if(!key)return;
        const saved=originals.get(node)||{};
        const previous=saved[attr];
        const source=previous?.value===key?previous.source:key;
        if(!catalog.has(source))return;
        const value=t(source);
        saved[attr]={source,value};
        originals.set(node,saved);
        if(key===value)return;
        if(attr)node.setAttribute(attr,value);
        else node.data=raw.replace(key,()=>value);
    }
    function labels(element){
        if(element.closest('[data-no-i18n]'))return;
        for(const name of attributes)if(element.hasAttribute(name))translate(element,name);
    }
    function annotate(root=document.body){
        if(root.matches(attributeSelector))labels(root);
        root.querySelectorAll(attributeSelector).forEach(labels);
        if(root.closest(skip))return;
        const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
        while(walker.nextNode()){
            const node=walker.currentNode,parent=node.parentElement;
            if(!node.data.trim()||parent.closest(skip)||entries.has(parent))continue;
            if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.value=parent.textContent;
            translate(node);
        }
    }
    const pageTitle=document.title;
    function apply(){
        document.documentElement.lang=language;
        document.title=t(pageTitle);
        document.querySelectorAll('[data-language-select]').forEach(s=>s.value=language);
        for(const [element,key] of entries){
            if(!element.isConnected)entries.delete(element);
            else text(element,key);
        }
        annotate();
    }
    function change(value){
        language=value;
        apply();
        document.dispatchEvent(new CustomEvent('language-changed',{detail:value}));
    }
    function setLanguage(value){
        if(!languages.includes(value))return;
        try{localStorage.setItem(preference,value);}catch{}
        change(value);
    }
    window.i18n={sourceLabel:source=>(source?.id==='agx-local'||(source?.is_local&&!source.label))?t('Host camera'):(source?.label||t('Camera')),t,text,annotate,apply,setLanguage,get language(){return language;}};
    document.documentElement.lang=language;
    document.addEventListener('DOMContentLoaded',()=>{
        document.querySelectorAll('[data-language-select]').forEach(s=>s.addEventListener('change',e=>setLanguage(e.target.value)));
        apply();
        // Builders finish during the same DOMContentLoaded dispatch.
        queueMicrotask(apply);
        const observer=new MutationObserver(records=>{
            const roots=new Set();
            for(const record of records){
                if(record.type==='attributes')labels(record.target);
                else if(record.type==='characterData')roots.add(record.target.parentElement);
                else for(const node of record.addedNodes)roots.add(node.nodeType===Node.ELEMENT_NODE?node:node.parentElement);
            }
            if(entries.size>180)for(const element of entries.keys())if(!element.isConnected)entries.delete(element);
            for(const root of roots)if(root?.isConnected)annotate(root);
        });
        observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributeFilter:attributes});
    });
    window.addEventListener('storage',e=>{
        if(e.key===preference||e.key===null)change(languages.includes(e.newValue)?e.newValue:'en');
    });
})();
