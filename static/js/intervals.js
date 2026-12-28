/* Presentation history only. Capture timestamps, never poll times or inferred negatives. */
const MonitorIntervals = (() => {
    const seconds = stamp=>typeof stamp==='number' ? (stamp>1e11?stamp/1000:stamp) : Date.parse(stamp)/1000;
    const maxRuns=4096;
    class History {
        constructor(){
            this.rows=[];
            this.open=new Map();
            this.latest=new Map();
            this.serial=0;
            this.revision=0;
        }
        break(source){
            if(source)this.open.delete(source);
            else this.open.clear();
        }
        add(source,category,stamp,gap,session,measurement={}){
            if(!source || !Number.isFinite(stamp) || !category){
                this.break(source);
                return;
            }
            const key=(category==='motion'?'cv:':'direct:')+source;
            if(this.latest.get(key)>=stamp)return;
            this.latest.set(key,stamp);
            this.revision++;
            const previous=this.open.get(source);
            if(previous && previous.category===category && previous.session===session &&
               stamp>previous.end && stamp-previous.end<=gap){
                previous.end=stamp;
                previous.samples++;
                previous.peak=Math.max(previous.peak||0,measurement.peak||0);
                return previous;
            }
            const row={id:'tab-'+(++this.serial),local:true,source,category,session,
                start:stamp,end:stamp,runs:1,samples:1,...measurement};
            this.rows.push(row);
            this.open.set(source,row);
            if(this.rows.length>maxRuns){
                const removed=this.rows.shift();
                if(this.open.get(removed.source)===removed)this.break(removed.source);
            }
            return row;
        }
        answers(data){
            if(!data.auto_analyze || (!data.camera_modes && data.last_inference_error)){
                for(const [id,row] of this.open)if(row.category!=='motion')this.break(id);
                return;
            }
            const wait=data.continuous_analysis?0:Number(data.analysis_interval)||0;
            const results=data.source_results||{};
            for(const [source,row] of this.open)if(!results[source] && row.category!=='motion')this.break(source);
            for(const [source,r] of Object.entries(results)){
                if(this.open.get(source)?.category==='motion')continue;
                if(!r || r.error || r.mode!=='direct' || !['yes','no'].includes(r.verdict)){
                    this.break(source);continue;
                }
                const gap=Math.max(3,wait+2*(Number(r.latency_ms)||0)/1000+1);
                this.add(source,r.verdict,seconds(r.timestamp),gap,data.analysis_epoch);
            }
        }
        visible(mode,source,start,end,server){
            if(mode==='describe')return [];
            if(mode!=='cv' && mode!=='direct')return server.filter(r=>r.category!=='custom' && r.category!=='motion');
            const rows=this.rows.filter(r=>r.source===source && r.end>=start && r.start<end &&
                (mode==='cv')===(r.category==='motion'));
            if(mode==='direct'){
                // The existing archive uses "custom" exclusively for an explicit Yes.
                // A named JEV scenario is "custom:<name>" and must never appear here.
                // Archived events can group several nearby alerts. Never let a group
                // bridge explicit 'no' samples or separate runs witnessed in this tab.
                const yes=server.filter(r=>r.category==='custom').filter(y=>{
                    const overlap=rows.filter(r=>r.start<=y.end && r.end>=y.start);
                    if(!overlap.length)return true;
                    const [r]=overlap;
                    return overlap.length===1 && r.category==='yes' && r.start>=y.start && r.end<=y.end;
                }).map(r=>({...r,category:'yes'}));
                return [...yes,...rows.filter(r=>r.category!=='yes' ||
                    !yes.some(y=>r.start>=y.start && r.end<=y.end))].sort((a,b)=>a.start-b.start);
            }
            const liveIds=new Set(rows.map(r=>r.id));
            const recorded=server.filter(r=>r.category==='motion' && !liveIds.has(r.id));
            return [...rows,...recorded.map(r=>({...r,local:true}))].sort((a,b)=>a.start-b.start);
        }
    }
    // Use the existing, account-scoped recording lookup. Do not bridge outages or
    // present neighbouring recordings as footage of a missing event.
    function review(data,trigger,end,recording,now){
        recording=data.loop_recording??recording;
        now=data.server_time??now;
        const start=trigger-10, stop=end+10;
        const all=data.clips||[];
        const hit=all.findIndex(c=>c.start<=end && c.end>trigger);
        let left=hit,right=hit;
        if(hit>=0){
            while(left>0 && all[left].start-all[left-1].end<=.35)left--;
            while(right+1<all.length && all[right+1].start-all[right].end<=.35)right++;
        }
        const clips=hit<0?[]:all.slice(left,right+1);
        const frame=data.frames?.find(f=>f.ts>=trigger && f.ts<=end);
        const pending=recording && now<stop+15 && (!clips.length || clips.at(-1).end<stop-.05);
        return {start,end:stop,trigger,clips,frame,recording,pending};
    }
    return {History,review,seconds};
})();
if(typeof module!=='undefined')module.exports=MonitorIntervals;
