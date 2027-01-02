// Loaded only by scripts/docs_preview.py, never by the running application.
window.livePlayer={
 mount(video,source) {
   video.poster='/docs/assets/'+(source.is_local?'scenario-person-pet.png':'scenario-fire-smoke.png');
   video.title='Synthetic demonstration';
   return ()=>video.removeAttribute('poster');
 }
};
document.addEventListener('DOMContentLoaded',()=>{
 const banner=document.createElement('aside');
 banner.className='docs-demo-banner';
 const translate=()=>{banner.textContent=document.documentElement.lang==='zh-TW'?
   '操作示範 · 合成場景，分數與事件皆為示意':
   'UI demo · Synthetic scenes, illustrative scores & events';};
 translate();document.body.prepend(banner);
 document.addEventListener('language-changed',translate);
 document.querySelectorAll('.system-stats').forEach(el=>el.hidden=true);
 const optional=document.querySelector('.optional-ai');if(optional&&location.search.includes('scores'))optional.open=true;
});
// Never ask for real camera/microphone permission from a documentation demo.
document.addEventListener('click',event=>{
 if(event.target.closest('#start-publishing')){
  event.preventDefault();event.stopImmediatePropagation();
  document.getElementById('publish-message').textContent=document.documentElement.lang==='zh-TW'?'僅供合成場景預覽，不會啟用相機。':'Synthetic preview only. Camera access is disabled.';
 }
},true);
