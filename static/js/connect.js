// Shared, visible connection entry on the host and every client page.
let checkingShare=false;
async function updateConnectEntry() {
    if(checkingShare)return;
    checkingShare=true;
    const controls=document.querySelectorAll('[data-connect-refresh]');
    controls.forEach(control=>uiActions.busy(control,true));
    const unavailable='暫時無法確認主機，請按重新檢查。';
    let data;
    try {
        data=await uiActions.read('/api/share',8000);
    } catch {
        data={ready:false,message:unavailable};
    } finally {
        checkingShare=false;
        controls.forEach(control=>uiActions.busy(control,false));
    }
    const ready=!!(data?.ready && data.url);
    const status=key=>document.querySelectorAll('[data-connect-status]').forEach(el=>i18n.text(el,key));
    document.querySelectorAll('[data-connect-placeholder]').forEach(el=>{
        el.hidden=ready;
        i18n.text(el,'完成主機連線後，這裡會顯示 QR code。');
    });
    document.querySelectorAll('[data-scan-label]').forEach(el=>el.hidden=!ready);
    document.querySelectorAll('[data-share-setup]').forEach(el=>el.hidden=ready);
    document.querySelectorAll('[data-connect-link]').forEach(link=>{
        link.hidden=!ready;
        if(ready)link.href=data.url;
        else link.removeAttribute('href');
    });
    status(ready?'✓ 主機已就緒，可以掃碼加入':data?.message || unavailable);
    document.querySelectorAll('[data-connect-qr]').forEach(img=>{
        img.hidden=!ready;
        if(!ready){
            img.onerror=null;
            img.removeAttribute('src');
            delete img.dataset.route;
        } else if(img.dataset.route!==data.url){
            img.dataset.route=data.url;
            img.onerror=()=>{
                img.hidden=true;
                delete img.dataset.route;
                document.querySelectorAll('[data-scan-label]').forEach(el=>el.hidden=true);
                status(unavailable);
            };
            img.src='/api/share/qr.svg?t='+Date.now();
        }
    });
}
document.addEventListener('DOMContentLoaded',()=>{
    // The host may enable Serve at any point while this page is open.
    setInterval(()=>{
        if(!document.hidden && document.body.dataset.page==='connect' &&
            document.querySelector('[data-share-setup]:not([hidden])'))updateConnectEntry();
    },4000);
    document.querySelectorAll('[data-connect-refresh]').forEach(b=>b.addEventListener('click',updateConnectEntry));
    document.getElementById('invite-open')?.addEventListener('click',()=>{document.getElementById('invite-dialog').showModal();updateConnectEntry();});
    document.getElementById('invite-close')?.addEventListener('click',()=>document.getElementById('invite-dialog').close());
});
