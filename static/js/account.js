// Read session/CSRF before API mutations. Cookies remain HttpOnly.
(()=>{
 const original=window.fetch.bind(window);
 function session(){
  return original('/auth/status',{signal:AbortSignal.timeout?.(10000)}).then(async response=>{
    if(!response.ok)throw Error('Cannot connect to host.');
    return response.json();
  }).catch(()=>null);
 }
 window.accountReady=session();
 window.fetch=async(input,options={})=>{
  const url=new URL(typeof input==='string'?input:input.url,location.href);
  const method=(options.method||'GET').toUpperCase();
  if(url.origin===location.origin&&!['GET','HEAD','OPTIONS'].includes(method)){
   let auth=await window.accountReady;
   if(!auth)auth=await (window.accountReady=session());
   if(!auth?.csrf)throw Error('Cannot connect to host.');
   const headers=new Headers(options.headers);headers.set('X-CSRF-Token',auth.csrf);options={...options,headers};
  }
  const response=await original(input,options);
  if(response.status===401&&url.origin===location.origin)location.assign('/login?next='+encodeURIComponent(location.pathname+location.search+location.hash));
  return response;
 };
 document.addEventListener('DOMContentLoaded',async()=>{
  let auth=await window.accountReady;
  if(!auth)auth=await (window.accountReady=session());
  if(!auth?.user)return;
  const back=document.getElementById('host-link');
  if(back && auth.user.role==='admin'){
    back.hidden=false;
    document.querySelector('header .brand').href=back.href;
  }
  const area=document.querySelector('.sidebar-bottom')||document.querySelector('.client-footer');if(!area)return;
  const name=document.createElement('p');name.textContent=auth.user.name;name.dataset.noI18n='';
  if(auth.user.role==='admin' && auth.user.name==='Administrator') i18n.text(name,'Administrator');
  const archive=document.querySelector('.app-sidebar a[href="/archive"]')||document.createElement('a');archive.href='/archive';archive.textContent='Recordings';archive.className='quiet';
  const logout=document.createElement('button');logout.textContent='Sign out';logout.className='quiet';logout.onclick=async event=>{
    const action=event.currentTarget;
    action.disabled=true;
    try {
      const pending=[];
      window.dispatchEvent(new CustomEvent('before-sign-out',{detail:{waitFor:task=>pending.push(task)}}));
      await Promise.allSettled(pending);
      const response=await fetch('/auth/logout',{method:'POST'});
      if(response.ok)location.assign('/login');
      else location.reload();
    } catch {action.disabled=false;location.reload();}
  };
  area.append(name,logout);
  const mobile=document.getElementById('mobile-account');
  if(mobile){
    const action=document.createElement('button');
    i18n.text(action,'Sign out');
    action.onclick=logout.onclick;
    mobile.append(name.cloneNode(true),action);
  }
  if(auth.user.role!=='admin') {
    document.querySelectorAll('.app-sidebar a[href^="/#"]').forEach(link=>link.remove());
    const back=document.createElement('a');
    back.href='/join';back.className='sidebar-link';i18n.text(back,'Live view');
    document.querySelector('.app-sidebar nav')?.prepend(back);
  }
  const navigation=document.querySelector('.app-sidebar nav');if(navigation){archive.className='sidebar-link';navigation.append(archive);}else area.append(archive);
  if(auth.google_enabled){const link=document.createElement('a');link.href='/auth/google';i18n.text(link,'Link Google account');area.append(link);}
  if(window.i18n){i18n.text(archive,'Recordings');i18n.text(logout,'Sign out');}
 });
})();
