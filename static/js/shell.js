let navigation=0;
window.navigateHost = async function(page, preset) {
    const id=++navigation;
    if(!['monitor','connect','settings'].includes(page))page='monitor';
    if(!preset && page==='settings' && document.body.dataset.page===page)return;
    stopDictation?.();
    if(document.body.dataset.page==='settings' && page!=='settings')await analysisProfile.leave();
    if(id!==navigation)return;
    const changed = document.body.dataset.page !== page;
    document.body.dataset.page=page;
    if (changed) window.scrollTo({top:0,behavior:'instant'});
    document.getElementById('settings-dialog').hidden=page!=='settings';
    document.querySelectorAll('[data-page-link]').forEach(b=>{if(b.dataset.pageLink===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    if(location.hash!=='#'+page) history.replaceState(null,'','#'+page);
    // Move only the chart. The live player and the chart's expanded table keep their state.
    const chart=document.getElementById('decision-panel');
    if(chart){
        const slot=page==='settings'?document.getElementById('settings-chart'):document.getElementById('monitor-chart');
        if(chart.parentElement!==slot)slot.append(chart);
    }
    renderSourceGrid();
    if(page==='monitor')loadSources();
    if(page==='connect')updateConnectEntry();
    if(page==='settings'){
        window.modelPerformance.render();
        window.refreshRecordingLimit();
        loadVideoDevices();
        loadAudioDevices();
        const opening=window.analysisProfile.open(preset);
        window.scrollTo(0,0);
        await opening;
    }
};
document.addEventListener('DOMContentLoaded',()=>{
    document.querySelectorAll('[data-page-link]').forEach(b=>b.addEventListener('click',()=>navigateHost(b.dataset.pageLink)));
    window.addEventListener('hashchange',()=>navigateHost(location.hash.slice(1)));
    navigateHost(location.hash.slice(1)||'monitor');
});
