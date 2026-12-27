(async()=>{
 const el=id=>document.getElementById(id),show=(id,key)=>i18n.text(el(id),key);let info;
 const next=new URLSearchParams(location.search).get('next');
 const destination=['/','/#monitor','/#settings','/#connect','/join','/join?mode=watch','/join?mode=publish','/archive'].includes(next)?next:(matchMedia('(max-width:700px)').matches?'/join':'/');
 el('reveal').onclick=()=>{
    const hide=el('password').type==='text';
    el('password').type=hide?'password':'text';
    show('reveal',hide?'Show password':'Hide password');
 };
 el('google').href='/auth/google?next='+encodeURIComponent(destination);
 const submit=el('submit');
 const busy=value=>{submit.disabled=value;submit.setAttribute('aria-busy',String(value));};
 el('form').addEventListener('submit',event=>event.preventDefault());
 busy(true);
 try{
    const response=await fetch('/auth/status',{signal:AbortSignal.timeout?.(10000)});
    if(!response.ok)throw Error();
    info=await response.json();
    if(!info?.csrf)throw Error();
 }catch{
    show('message','Cannot connect to host.');
    submit.hidden=true;
    el('retry-login').hidden=false;
    el('retry-login').onclick=()=>location.reload();
    return;
 }
 if(info.user){location.replace(destination);return;}
 el('google').hidden=!info.google_enabled||info.setup_required;
 if(info.setup_required){show('title','Set up your host');show('intro','Use the one-time code shown by ./run.sh docker-account or ./run.sh account-setup on the server.');el('code-label').hidden=false;el('code').required=true;el('password').minLength=6;el('password').autocomplete='new-password';show('submit','Create administrator');}
 if(location.search.includes('error=google'))show('message','Google sign-in could not be completed. Ask the host administrator to check account access and OAuth settings.');
 busy(false);
 el('form').addEventListener('submit',async ()=>{
 if(submit.disabled)return;
 busy(true);
 show('message','');
 try{
 const r=await fetch(info.setup_required?'/auth/setup':'/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':info.csrf},body:JSON.stringify({code:el('code').value,email:el('email').value,password:el('password').value})});const data=await r.json();if(!r.ok)throw Error(data.error||'Sign-in failed');location.replace(destination);
 }catch(error){show('message',error instanceof TypeError?'Cannot connect to host.':error.message);busy(false);}});
})();
