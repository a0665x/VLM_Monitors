/* Pure geometry for the optional SigLIP chart. Use the original unit vectors
 * for every distance, never the projected screen positions. */
const EmbeddingSpace=(()=>{
    const dot=(a,b)=>{
        let n=0;
        for(let i=0;i<a.length;i++)n+=a[i]*b[i];
        return n;
    };
    const distance=(a,b)=>Math.max(0,Math.min(2,1-dot(a,b)));
    const radius=delta=>4+24*Math.sqrt((delta||0)/2);
    const length=v=>Math.sqrt(dot(v,v));
    function direction(v){
        const norm=length(v);
        return v.map(x=>norm>1e-6?x/norm:0);
    }
    // An orthogonal plane through the first sample and the two most
    // independent displacements. Degenerate views stay on a line or a point.
    function project(rows,width,height){
        if(!rows.length)return [];
        const origin=rows[0].vector;
        const offsets=rows.map(({vector})=>vector.map((x,i)=>x-origin[i]));
        const longest=values=>values.reduce((a,b)=>dot(b,b)>dot(a,a)?b:a);
        const u=direction(longest(offsets));
        const xs=offsets.map(v=>dot(v,u));
        const v=direction(longest(offsets.map((d,i)=>d.map((x,j)=>x-xs[i]*u[j]))));
        const ys=offsets.map(d=>dot(d,v));
        const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
        const scale=Math.min((width-80)/Math.max(.05,x1-x0),(height-80)/Math.max(.05,y1-y0));
        return rows.map((row,i)=>({
            ...row,x:width/2+(xs[i]-(x0+x1)/2)*scale,y:height/2-(ys[i]-(y0+y1)/2)*scale,
            r:radius(row.delta),fromStart:distance(origin,row.vector)
        }));
    }
    // Preserve the endpoints and the largest observed step within each time bin.
    // Do not re-compute the step between sparse representatives.
    function sample(rows,limit){
        if(rows.length<=limit)return rows;
        const first=rows[0], last=rows.at(-1), bins=new Map();
        for(const row of rows.slice(1,-1)){
            const idx=Math.min(limit-3,Math.floor((row.stamp-first.stamp)*(limit-2)/(last.stamp-first.stamp)));
            if(!bins.has(idx) || row.delta>bins.get(idx).delta)bins.set(idx,row);
        }
        return [first,...bins.values(),last];
    }
    class Store{
        constructor(){this.rows=[];this.revision=0;}
        add(source,stamp,vector,session){
            const last=this.rows.at(-1);
            if(!source || !Number.isFinite(stamp) || stamp<=last?.stamp ||
               !vector?.length || !vector.every(Number.isFinite) || Math.abs(dot(vector,vector)-1)>.001)return false;
            const linked=last?.source===source && last.session===session &&
                last.vector.length===vector.length && stamp-last.stamp<35;
            const delta=linked?distance(vector,last.vector):null;
            this.rows.push({source,stamp,vector,session,delta});
            this.revision++;
            // Keep raw samples for one hour, then compact by wall-clock bucket.
            // The global bound is 6 MiB of vector data regardless of camera count.
            if(this.rows.length>2048 || this.rows[0].stamp<stamp-604800){
                const packed=new Map();
                for(const row of this.rows){
                    const age=stamp-row.stamp;
                    if(age>604800)continue;
                    const step=age<3600?1:age<86400?120:900;
                    const key=row.source+'/'+step+'/'+Math.floor(row.stamp/step);
                    if(!packed.has(key) || row.delta>packed.get(key).delta)packed.set(key,row);
                }
                this.rows=[...packed.values()].slice(-2048);
            }
            return true;
        }
        window(source,start,end,limit){
            const rows=this.rows.filter(r=>r.source===source && r.stamp>=start && r.stamp<=end);
            const result=sample(rows,limit);
            return result.length?[{...result[0],delta:null},...result.slice(1)]:[];
        }
    }
    return {Store,distance,project,radius};
})();
if(typeof module!=='undefined')module.exports=EmbeddingSpace;
