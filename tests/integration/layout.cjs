// node tests/integration/vision-browser.cjs --layout-only
// Exercise the real pages with an isolated account. Never start model workers
// or touch a real camera, recording, notification, or monitor setting.
const assert = require('node:assert/strict');

module.exports = async ({browser, baseURL, context}) => {
  const headers = {'X-CSRF-Token':(await (await context.request.get('/auth/status')).json()).csrf};
  for (const fixture of ['profiles','timeline']) {
    assert.equal((await context.request.post('/seed-'+fixture,{headers})).status(),200);
  }
  const storageState = await context.storageState();
  for (const [width,height] of [[1440,960],[1007,738],[390,844],[320,720]]) {
    const touch = width < 700;
    const ctx = await browser.newContext({baseURL,storageState,hasTouch:touch,isMobile:touch,
      viewport:{width,height},locale:'zh-TW',reducedMotion:'reduce'});
    const page = await ctx.newPage();
    try {
      const errors = [];
      page.setDefaultTimeout(6500);
      page.on('pageerror',e=>errors.push(e.message));
      const pick = selector=>page.locator(selector).first();
      const press = selector=>touch ? pick(selector).tap() : pick(selector).click();
      const on = tab=>page.waitForFunction(t=>document.body?.dataset.page===t,tab);
      let active=false, once=0;
      await page.route('**/proxy/**',route=>route.abort());
      await page.route('**/api/analysis/auto',route=>{
        active=route.request().postDataJSON().enabled;
        return route.fulfill({json:{success:true}});
      });
      await page.route('**/api/analysis/trigger',route=>{
        once++;
        return route.fulfill({json:{success:true}});
      });
      const idle=await (await ctx.request.get('/api/status')).json();
      // A captured pre-load timestamp is stale once the authenticated socket connects.
      await page.route('**/api/status',async route=>{
        if(!active)return route.continue();
        const response=await route.fetch();
        return route.fulfill({response,json:{...await response.json(),auto_analyze:active}});
      });
      // Two different events almost coincide at this scale. Both must remain accessible.
      await page.route('**/api/monitor/timeline?*',async route=>{
        const data=await (await route.fetch()).json();
        const item=data.intervals.find(i=>i.category==='person');
        if(item)data.intervals.push({...item,id:-2,start:item.end+3,end:item.end+4});
        return route.fulfill({json:data});
      });
      await page.goto('/#monitor');
      await page.waitForFunction(()=>state.loaded && document.querySelectorAll('.scenario-card').length===6);
      await pick('#source-grid video').waitFor();
      const control=pick('#monitor-toggle');
      const start=await control.boundingBox(),nav=await pick('.app-sidebar').boundingBox();
      assert.ok(start.height>=48 && start.width>=48 && start.y+start.height<=(touch?nav.y:height));
      assert.equal(await page.getByRole('switch',{name:'AI 智能監控'}).count(),1);
      assert.equal(await control.getAttribute('aria-checked'),'false');
      assert.equal(await page.locator('#analyze-once-btn').count(),0);
      for (const id of ['#model-performance','.risk-status','#frame-settings']) {
        assert.equal(await pick(id).isVisible(),false,id);
      }
      const geometry=()=>page.evaluate(()=>{
        const rect=id=>document.querySelector(id).getBoundingClientRect();
        const plot=document.querySelector('.decision-plot');
        const chart=rect('#decision-panel'),events=rect('#event-timeline'),axis=rect('#timeline-plot');
        return {gap:Math.max(Math.abs(chart.left-events.left),Math.abs(chart.right-events.right)),
          top:events.top+scrollY,now:(rect('#timeline-now').x-axis.x)/axis.width,
          labels:plot.querySelector('canvas').getAttribute('aria-label'),overflow:plot.scrollWidth-plot.clientWidth};
      });
      const bar='[data-category=person] .trigger-bar';
      await pick(bar).waitFor();
      const initial=await geometry();
      assert.ok(initial.gap<=1 && initial.overflow===0 && Math.abs(initial.now-.75)<.01,JSON.stringify(initial));
      for(const label of ['有人出現','寶寶哭鬧','火焰警示','煙霧警示','寵物活動'])assert.ok(initial.labels.includes(label),initial.labels);
      for(const enabled of [true,false]) {
        await press('#monitor-toggle');
        await page.waitForFunction(v=>state.autoAnalysis===v && !state.savingAuto,enabled);
        assert.equal(active,enabled);
        assert.equal(await control.getAttribute('aria-checked'),String(enabled));
        if (!enabled) {
          assert.equal(await page.locator('[data-ai-light]:not([data-ai-light=""])').count(),0);
          assert.equal(await page.evaluate(()=>getComputedStyle(document.body,'::after').content),'none');
        }
        const rect=await control.boundingBox();
        assert.ok(Math.abs(start.x-rect.x)<=1 && Math.abs(start.y-rect.y)<=1,'switch moved');
      }
      assert.equal(once,0);
      assert.equal(await page.locator('.window-summary').count(),0);
      assert.doesNotMatch(initial.labels,/\d\/5/);
      const toggle=async id=>{
        await press('.scenario-card[data-scenario='+id+']');
        await page.evaluate(()=>window.flushDecisionEdits());
      };
      const base=(await geometry()).top;
      for(const key of ['baby','fire','smoke','pet'])await toggle(key);
      assert.equal((await geometry()).labels.split(':').length,2);
      assert.ok(Math.abs((await geometry()).top-base)<=1,'timeline moved with one scenario');
      for(const key of ['baby','fire','smoke','pet'])await toggle(key);
      assert.ok(Math.abs((await geometry()).top-base)<=1,'timeline moved on restore');
      await press('.decision-panel summary');
      assert.ok(await pick('.decision-table').isVisible());
      await press('.decision-panel summary');
      await press(bar);
      assert.equal(await page.locator('.interval-picker button').count(),2);
      await press('.interval-picker button');
      await page.waitForFunction(()=>document.querySelector('.event-review[open] img')?.naturalWidth===480);
      await page.keyboard.press('Escape');
      await pick('.event-review[open]').waitFor({state:'hidden'});
      await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
      for(const visible of [true,false]) {
        const reached=await page.evaluate(visible=>{
          if(visible)showToast('測試操作提示');
          else document.querySelector('#toast').classList.remove('show');
          return [...document.querySelectorAll('.app-sidebar nav > *')].map(link=>{
            const {x,y,width:w,height:h}=link.getBoundingClientRect();
            return w>=44 && h>=44 && [[w/2,h/2],[6,h/2],[w-6,h/2],[w/2,h-6]].every(
              ([a,b])=>link.contains(document.elementFromPoint(x+a,y+b)));
          });
        },visible);
        assert.deepEqual(reached,[true,true,true,true]);
      }
      for(const tab of ['connect','settings','monitor','archive','monitor']){
        const selector=tab==='archive'?'nav [href="/archive"]':'nav :is([data-page-link="'+tab+'"],[href="/#'+tab+'"])';
        if(tab==='settings')await page.evaluate(()=>showToast('已連線'));
        await press(selector);
        await on(tab);
        if(tab==='settings'){
          await page.waitForFunction(()=>!document.querySelector('#profile-fields').disabled);
          await press('#show-performance');
          assert.ok(await pick('#model-performance-title').evaluate(n=>n===document.activeElement &&
            n.getBoundingClientRect().top>=0 && n.getBoundingClientRect().bottom<innerHeight));
          const performance=await page.evaluate(status=>{
            // Test the same UI bus used by polling and socket updates. No live model or camera.
            const start=Date.now()-10000;
            const emit=(model,ms,offset,error='')=>document.dispatchEvent(new CustomEvent('monitor-status',{detail:{
              ...status,auto_analyze:true,active_model:model,last_inference_model:model,
              last_inference_at:new Date(start+offset).toISOString(),last_inference_latency_ms:ms,last_inference_error:error
            }}));
            const rows=()=>[...document.querySelectorAll('.model-record')].map(n=>({
              model:n.querySelector('h4').textContent,meta:n.querySelector('p').textContent,
              values:[...n.querySelectorAll('dd')].map(v=>v.textContent)
            }));
            emit('Camera A',400,0);
            modelPerformance.sample({gpu:{utilization_percent:0},ram:{used_gb:12}});
            emit('Camera A',400,0);
            emit('Camera A',5000,900,'fixture error');
            modelPerformance.sample({gpu:{utilization_percent:95}});
            emit('Camera A',600,2000);
            modelPerformance.sample({gpu:{utilization_percent:40},ram:{used_gb:14}});
            emit('Camera A',600,100);
            emit('Camera B',100,5000);
            modelPerformance.sample({gpu:null});
            const before=rows();
            emit('Camera A',200,7000);
            const after=rows();
            document.dispatchEvent(new CustomEvent('monitor-status',{detail:status}));
            return {before,after};
          },idle);
          assert.deepEqual(performance.before[1].values,['500 ms','0.50','20.0%','13.0 GB']);
          assert.match(performance.before[1].meta,/2 筆/);
          assert.deepEqual(performance.before[0].values,['100 ms','—','—','—']);
          assert.deepEqual(performance.after.map(n=>n.model),['Camera A','Camera B']);
          assert.deepEqual(performance.after[0].values,['200 ms','—','—','—']);
          await press('#inference-tools summary');
          assert.equal(await page.locator('#inference-tools button').count(),0);
          assert.equal(await pick('#inference-tools summary').textContent(),'上次結果');
          assert.equal(await page.getByRole('switch',{name:'AI 智能監控'}).count(),1);
          assert.equal(once,0);
          await page.setViewportSize({width,height:460});
          const field=pick('#recording-limit');
          await field.focus();
          await field.evaluate(n=>n.scrollIntoView({block:'center'}));
          const b=await field.boundingBox();
          assert.ok(b.y>=0 && b.y+b.height<=(touch?(await pick('.app-sidebar').boundingBox()).y:460));
          await page.setViewportSize({width,height});
        }
      }
      await pick('#decision-panel canvas').waitFor();
      assert.equal(await page.locator('.model-record h4').first().textContent(),'Camera A');
      // Exercise localization and a sixth long name without persisting fake scenarios.
      const status=await (await ctx.request.get('/api/status')).json();
      const result=await page.evaluate(data=>{
        const custom={id:'custom:test',name:'門口出現未穿反光背心的訪客'};
        const settings=data.decision_settings;
        const send=detail=>document.dispatchEvent(new CustomEvent('monitor-status',{detail}));
        const canvas=()=>document.querySelector('#decision-panel canvas');
        const root=document.documentElement;
        const languages=['en','ja','ko','zh-TW'].map(lang=>{
          i18n.setLanguage(lang);
          return root.scrollWidth<=innerWidth+1 && canvas().parentElement.scrollWidth===canvas().parentElement.clientWidth;
        });
        send({...data,decision_settings:{...settings,custom_scenarios:[custom],
          scenarios:[...settings.scenarios,custom.id]}});
        const label=canvas().getAttribute('aria-label').includes(custom.name);
        const table=document.querySelector('.decision-table').textContent.includes(custom.name);
        const contained=root.scrollWidth<=innerWidth+1;
        send(data);
        return {languages,label,table,contained};
      },status);
      assert.deepEqual(result,{languages:[true,true,true,true],label:true,table:true,contained:true});
      await pick('#monitor-toggle').focus();
      await page.keyboard.press('Tab');
      assert.ok(await page.evaluate(()=>document.activeElement.matches(':focus-visible')));
      await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
      if(process.env.RULE_SHOTS)await page.screenshot({path:process.env.RULE_SHOTS+'/zoom-'+width+'.png'});
      const metrics=await page.locator('.stat-item').evaluateAll(rows=>rows.map(n=>{
        const b=n.querySelector('.stat-value').getBoundingClientRect();
        return {x:b.left,y:b.top,right:b.right,bottom:b.bottom};
      }));
      assert.equal(metrics.length,3);
      for(const [i,a] of metrics.entries())for(const b of metrics.slice(i+1)){
        assert.ok(a.right<=b.x || a.bottom<=b.y,JSON.stringify(metrics));
      }
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>
        e.getBoundingClientRect().right>innerWidth+1 && !e.closest('.decision-plot,#timeline-plot')).map(e=>e.id||e.className).slice(0,8));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify(overflow));
      if (width===390) {
        // Mobile viewer gets only the focused camera's alert and never copies it onto a second feed.
        let warning=false, enabled=true;
        await page.route('**/api/v1/cameras',async route=>{
          const data=await (await route.fetch()).json();
          const source=data.sources.find(s=>s.id===data.selected_source_id);
          data.sources=[{...source,ready:true},{...source,id:'other',label:'Other',ready:true}];
          data.media_ready=true;
          Object.assign(data.analysis,{auto_analyze:enabled,mode:'smolvlm',
            last_inference_at:new Date().toISOString(),last_inference_error:'',
            decision_result:{triggers:{person:{active:warning}}}});
          await route.fulfill({json:data});
        });
        await page.goto('/join?mode=watch');
        const live=pick('.gallery-picture[data-ai-light=detecting]');
        await live.waitFor();
        assert.equal(await page.locator('.gallery-picture[data-ai-light=""]').count(),1);
        const edge=()=>page.evaluate(()=>['::before','::after'].every(
          pseudo=>getComputedStyle(document.body,pseudo).content==='none')?'none':'viewport');
        assert.equal(await edge(),'none');
        assert.equal(await live.evaluate(e=>getComputedStyle(e,'::after').animationName),'none');
        await page.emulateMedia({reducedMotion:'no-preference'});
        await page.waitForFunction(()=>getComputedStyle(document.querySelector('.gallery-picture[data-ai-light=detecting]'),'::after').animationName==='vision-orbit');
        assert.equal(await edge(),'none');
        await press('.gallery-picture[data-ai-light=detecting]');
        await pick('#viewer[data-ai-light=detecting]').waitFor();
        warning=true;
        await page.evaluate(()=>refresh());
        await pick('#viewer[data-ai-light=alert]').waitFor();
        assert.equal(await edge(),'none');
        assert.equal(await pick('#viewer .detection-badge').textContent(),'已觸發');
        await press('#publish-tab');
        assert.equal(await edge(),'none');
        await press('#watch-tab');
        await pick('#viewer[data-ai-light=alert]').waitFor();
        await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
        assert.equal(await edge(),'none');
        enabled=false;
        await page.evaluate(()=>refresh());
        assert.equal(await edge(),'none');
        console.log('PASS mobile viewer, alert priority, share tab, reduced motion, disconnect and off');
      }
      assert.deepEqual(errors,[]);
      console.log('PASS layout',width,touch?'touch':'mouse',start, 'timeline delta',initial.gap);
    } finally {
      await page.unrouteAll({behavior:'wait'});
      await ctx.close();
    }
  }
};
