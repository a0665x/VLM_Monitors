/* Per-camera temporal comparison. No image alignment: a camera move is an event. */
'use strict';

// Mean absolute RGB difference and minimum weighted share, from least to most sensitive.
const sensitivity=[[55,.045],[45,.03],[36,.018],[27,.009],[19,.004]];

class AbsoluteDifference {
    constructor(width,height){
        this.size=width*height;
    }
    // Strategies own only frame features and pairwise evidence. The detector owns time.
    extract(pixels){return pixels;}
    compare(frame,refs,level){
        const [contrast,share]=sensitivity[level], threshold=contrast*3;
        const matched=new Uint8Array(this.size);
        let total=0, recent=0;
        for(const {features,weight} of refs){
            for(let p=0,i=0;p<this.size;p++,i+=4){
                const delta=Math.abs(frame[i]-features[i])+Math.abs(frame[i+1]-features[i+1])+
                            Math.abs(frame[i+2]-features[i+2]);
                if(delta<threshold)continue;
                if(weight===1)recent++;
                total+=matched[p] ? .12 : weight;
                matched[p]=1;
            }
        }
        const minimum=Math.max(6,this.size*share);
        return {score:total/minimum,recent:recent/minimum};
    }
}

class MotionDetector {
    constructor(w,h,level=2,strategy=new AbsoluteDifference(w,h)){
        this.strategy=strategy;
        this.level=level;
        this.reset();
    }
    reset(){
        this.history=[];
        this.previous=null;
        this.pending=null;
        this.start=null;
        this.lastHit=null;
        this.lastMotion=null;
    }
    analyze(pixels,stamp){
        const prior=this.previous;
        const gap=prior && (stamp<=prior.stamp || stamp-prior.stamp>1.25);
        if(gap)this.reset();
        const features=this.strategy.extract(pixels);
        const previous=this.previous;
        this.previous={stamp,features};
        if(!previous){
            this.history.push(this.previous);
            return {ready:false,alert:false};
        }
        const refs=[{...previous,weight:1}];
        // Nearest decoded samples, independent of the camera frame rate. During
        // startup use the oldest available frame once, never weight duplicates.
        for(const [delay,weight] of [[1,.85],[2,.7]]){
            const target=stamp-delay;
            const ref=this.history.reduce((best,r)=>
                Math.abs(r.stamp-target)<Math.abs(best.stamp-target)?r:best);
            if(!refs.some(r=>r.stamp===ref.stamp))refs.push({...ref,weight});
        }
        const {score,recent}=this.strategy.compare(features,refs,this.level);
        const active=this.start!==null;
        if(active){
            if(score>=.6)this.lastHit=stamp;
            else if(stamp-this.lastHit>=.75)this.start=null;
        }else if(score>=1){
            if(this.pending){
                // A single flash also changes the next adjacent pair on its way
                // back. Require evidence outside the intervening frame.
                const anchors=refs.slice(1);
                if(!anchors.some(r=>r.stamp===this.pending.prior.stamp))
                    anchors.push({...this.pending.prior,weight:1});
                if(this.strategy.compare(features,anchors,this.level).score>=.6){
                    this.start=this.pending.stamp;
                    this.lastHit=stamp;
                }else if(this.history.at(-1)===previous){
                    // Do not let an isolated flash reappear in the longer windows.
                    this.history.pop();
                }
                this.pending=null;
            }else this.pending={stamp,prior:previous};
        }else this.pending=null;
        // Keep the adjacent sample separately. Faster input must not push both
        // second-spaced anchors out of the queue.
        if(stamp-this.history.at(-1).stamp>=.2-1e-6)this.history.push(this.previous);
        while(this.history.length>12 || this.history[1]?.stamp<stamp-2)this.history.shift();
        const alert=this.start!==null;
        if(!active || recent>=.6)this.lastMotion=stamp;
        return {ready:true,score,alert,start:this.start,settling:alert && stamp-this.lastMotion>=.5};
    }
}

// Only the focused stream has a live map. Never paint the one/two-second
// references used for confirmation, even when they keep an interval open.
class ChangeMap {
    reset(){this.previous=null;}
    sample(id,pixels,stamp,level){
        const previous=this.previous;
        this.previous={id,pixels,stamp};
        if(!previous || previous.id!==id || previous.stamp>=stamp || stamp-previous.stamp>1.25)return null;
        const heat=new Uint8Array(pixels.length/4), threshold=3*sensitivity[level][0];
        const last=previous.pixels;
        for(let p=0,i=0;p<heat.length;p++,i+=4){
            const delta=Math.abs(pixels[i]-last[i])+Math.abs(pixels[i+1]-last[i+1])+
                        Math.abs(pixels[i+2]-last[i+2]);
            heat[p]=Math.min(3,Math.floor(delta/threshold));
        }
        return heat;
    }
}

if(typeof module!=='undefined')module.exports={MotionDetector,AbsoluteDifference,ChangeMap};
else {
    const cameras=new Map(), map=new ChangeMap();
    self.onmessage=({data:{id,w,h,pixels,stamp,level,detect,focused}})=>{
        if(!pixels){
            cameras.delete(id);
            if(map.previous?.id===id)map.reset();
            return;
        }
        if(!cameras.has(id))cameras.set(id,new MotionDetector(w,h,level));
        const result=detect?cameras.get(id).analyze(pixels,stamp):null;
        const heat=focused?map.sample(id,pixels,stamp,level):null;
        self.postMessage({id,stamp,result,heat},heat?[heat.buffer]:[]);
    };
}
