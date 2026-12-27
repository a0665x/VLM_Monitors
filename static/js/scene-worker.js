/* Fixed-camera preview. Only downsampled pixels from this tab enter the worker. */
'use strict';
class FixedScene {
    constructor(width,height) {
        this.w=width;
        this.h=height;
        this.size=width*height;
        this.tmp=new Float32Array(this.size);
        this.queue=new Int32Array(this.size);
        this.history=Array.from({length:3},()=>new Int16Array(this.size));
        this.cursor=0;
        this.confidence=new Float32Array(this.size);
        this.shift=[0,0];
        this.density=new Uint8Array(this.size);
    }

    resetMotion() {
        for(const frame of this.history)frame.fill(0);
        this.density.fill(0);
        this.confidence.fill(0);
        this.cursor=0;
    }

    // Two sliding sums keep the cost independent of radius. Clamp the image boundary.
    blur(src,r) {
        const {w,h,size,tmp}=this, out=new Float32Array(size), n=2*r+1;
        for(let y=0;y<size;y+=w){
            let sum=0;
            for(let x=-r;x<=r;x++)sum+=src[y+Math.max(0,Math.min(w-1,x))];
            for(let x=0;x<w;x++){
                tmp[y+x]=sum/n;
                sum+=src[y+Math.min(w-1,x+r+1)]-src[y+Math.max(0,x-r)];
            }
        }
        for(let x=0;x<w;x++){
            let sum=0;
            for(let y=-r;y<=r;y++)sum+=tmp[Math.max(0,Math.min(h-1,y))*w+x];
            for(let y=0;y<h;y++){
                out[y*w+x]=sum/n;
                sum+=tmp[Math.min(h-1,y+r+1)*w+x]-tmp[Math.max(0,y-r)*w+x];
            }
        }
        return out;
    }

    edges(gray) {
        const {w,size,queue}=this;
        const mag=new Float32Array(size), dir=new Int16Array(size), edge=new Uint8Array(size);
        let count=0;
        // Canny: Sobel gradients, non-maximum suppression, then hysteresis.
        for(let i=w+1;i<size-w-1;i++){
            if(i%w===0 || i%w===w-1)continue;
            const t=i-w,b=i+w;
            const dx=gray[t+1]-gray[t-1]+2*(gray[i+1]-gray[i-1])+gray[b+1]-gray[b-1];
            const dy=gray[b-1]-gray[t-1]+2*(gray[b]-gray[t])+gray[b+1]-gray[t+1];
            mag[i]=dx*dx+dy*dy;
            dir[i]=Math.abs(dy)<.414*Math.abs(dx)?1:Math.abs(dx)<.414*Math.abs(dy)?w:dx*dy>0?w+1:w-1;
            const lap=gray[t]+gray[b]+gray[i-1]+gray[i+1]-4*gray[i];
            if(Math.abs(lap)>18)edge[i]=2;
        }
        for(let i=w+1;i<size-w-1;i++){
            const m=mag[i], d=dir[i];
            if(m>=36**2 && m>mag[i-d] && m>=mag[i+d]){
                if(m>=80**2)edge[i]=2;
                else if(!edge[i])edge[i]=1;
            }
            if(edge[i]===2)queue[count++]=i;
        }
        const neighbours=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
        for(let i=0;i<count;i++)for(const d of neighbours){
            const next=queue[i]+d;
            if(edge[next]===1){edge[next]=2;queue[count++]=next;}
        }
        for(let i=0;i<size;i++)edge[i]=edge[i]===2?1:0;
        return {edge,near:this.blur(edge,2)};
    }

    // Robust global affine match. Exclude clipped pixels and moving foreground on refit.
    exposure(gray) {
        const ref=this.ref.gray;
        let gain=1,offset=0;
        for(let pass=0;pass<2;pass++){
            let n=0,sx=0,sy=0,sxx=0,syy=0,sxy=0;
            for(let i=0;i<this.size;i+=13){
                const x=gray[i],y=ref[i];
                if(x<5||x>250||y<5||y>250||pass && Math.abs(x*gain+offset-y)>18)continue;
                sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;n++;
            }
            if(n<this.size/65)break;
            const denom=n*sxx-sx*sx;
            const cov=n*sxy-sx*sy;
            if(denom>n*n*50 && cov>0 && cov*cov>.7*denom*(n*syy-sy*sy))
                gain=Math.max(.5,Math.min(2,cov/denom));
            offset=Math.max(-80,Math.min(80,(sy-gain*sx)/n));
        }
        return {gain,offset};
    }

    fillInteriors(mask) {
        // Flood the background from the four borders. Enclosed holes belong to the object.
        const {w,size,queue}=this;
        let end=0;
        function visit(i){
            if(!mask[i]){mask[i]=2;queue[end++]=i;}
        }
        for(let i=0;i<w;i++){visit(i);visit(size-1-i);}
        for(let i=0;i<size;i+=w){visit(i);visit(i+w-1);}
        for(let j=0;j<end;j++){
            const p=queue[j];
            if(p>=w)visit(p-w);
            if(p<size-w)visit(p+w);
            if(p%w)visit(p-1);
            if(p%w<w-1)visit(p+1);
        }
        for(let i=0;i<size;i++)mask[i]=mask[i]===2?0:1;
    }

    // Take one high-contrast landmark per cell. A large foreground object should not
    // dictate camera motion just because it contains many more edges than the room.
    landmarks(gray) {
        const {w,h}=this, points=[], cells=new Set();
        for(let y=7;y<h-7;y+=12)for(let x=7;x<w-7;x+=12){
            let best=24*24, point;
            for(let v=y;v<Math.min(y+12,h-7);v+=2){
                for(let u=x;u<Math.min(x+12,w-7);u+=2){
                    const i=v*w+u, dx=gray[i+2]-gray[i-2], dy=gray[i+2*w]-gray[i-2*w];
                    const strength=dx*dx+dy*dy;
                    if(strength>best){point={i,dx,dy,strength};best=strength;}
                }
            }
            if(point){
                cells.add(Math.floor(3*y/h)*3+Math.floor(3*x/w));
                points.push(point);
            }
        }
        // Isolated moving texture on a blank wall cannot establish global translation.
        return cells.size>=4?points:[];
    }

    translation(gray) {
        const {w,ref:{points}}=this;
        if(points.length<16)return [0,0];
        // Compare signed X/Y gradients. Truncate outliers from people entering the scene.
        function cost(x,y){
            let total=0;
            const shift=y*w+x;
            for(let n=0;n<points.length;n++){
                const point=points[n], i=point.i+shift;
                const dx=gray[i+2]-gray[i-2], dy=gray[i+2*w]-gray[i-2*w];
                const loss=((dx-point.dx)**2+(dy-point.dy)**2)/(point.strength+dx*dx+dy*dy);
                total+=Math.min(.6,loss);
            }
            return total/points.length;
        }
        const center=cost(0,0);
        if(center<.007)return [0,0];
        let best=center,bx=0,by=0;
        for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
            const error=cost(x,y);
            if(error<best){best=error;bx=x;by=y;}
        }
        if((!bx && !by) || best>.3 || best>center*.85)return [0,0];
        // Quadratic interpolation near the peak reduces flicker from fractional sampling.
        function fine(dx,dy){
            const left=cost(bx-dx,by-dy), right=cost(bx+dx,by+dy);
            const curvature=left+right-2*best;
            const step=curvature>.02 ? .5*(left-right)/curvature : 0;
            return Math.abs(step)<.12?0:Math.max(-.5,Math.min(.5,step));
        }
        return [bx+fine(1,0),by+fine(0,1)];
    }

    // A sunlit window can divide the room into several exposure zones. Learn gains
    // only from background landmarks that retain their original gradient direction.
    lightZones(gray) {
        const {w,ref}=this, bins=new Uint16Array(68), common=new Uint8Array(68);
        for(const {i,dx,dy,strength} of ref.points){
            if(ref.gray[i]<20 || gray[i]<10 || gray[i]>245)continue;
            const ratio=gray[i]/ref.gray[i];
            if(ratio<.35 || ratio>2)continue;
            const x=gray[i+2]-gray[i-2]-dx*ratio, y=gray[i+2*w]-gray[i-2*w]-dy*ratio;
            if(x*x+y*y<strength*ratio*ratio*.065)bins[Math.round(ratio*32)]++;
        }
        const needed=Math.max(8,ref.points.length*.04);
        for(let n=2;n<bins.length-2;n++){
            if(bins[n-2]+bins[n-1]+bins[n]+bins[n+1]+bins[n+2]>=needed)common[n]=1;
        }
        return common;
    }

    align(pixels,dx,dy,missing) {
        const {w,h}=this, aligned=new Uint8ClampedArray(pixels.length);
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
            // Extend the current image only for the blur kernel. The exposed strips have
            // no matching pixels and must never contribute colour, edges or motion.
            const u=Math.max(0,Math.min(w-1,x+dx)), v=Math.max(0,Math.min(h-1,y+dy));
            const p=y*w+x;
            missing[p]=u!==x+dx || v!==y+dy?1:0;
            const x0=Math.floor(u), y0=Math.floor(v), a=u-x0, b=v-y0;
            const q=4*(y0*w+x0), right=x0<w-1?4:0, down=y0<h-1?w*4:0;
            for(let k=0;k<3;k++){
                const i=q+k;
                aligned[p*4+k]=(1-b)*((1-a)*pixels[i]+a*pixels[i+right])+
                    b*((1-a)*pixels[i+down]+a*pixels[i+down+right]);
            }
        }
        return aligned;
    }

    project(heat) {
        const {w,h}=this, [dx,dy]=this.shift.map(Math.round);
        if(!dx && !dy)return heat;
        const out=new Uint8Array(this.size);
        const left=Math.max(0,-dx), right=Math.min(w,w-dx);
        for(let y=Math.max(0,-dy);y<Math.min(h,h-dy);y++){
            out.set(heat.subarray(y*w+left,y*w+right),(y+dy)*w+left+dx);
        }
        return out;
    }

    // Compare local contrast with the previous sample and the sample three steps back.
    // A signed residual distinguishes repeated motion from alternating sensor noise.
    temporal(delta,low,illuminated) {
        const {size,history,confidence}=this;
        const previous=history[(this.cursor+2)%3], older=history[this.cursor];
        const mask=new Uint8Array(size);
        for(let i=0;i<size;i++){
            const value=delta[i]-low[i], magnitude=Math.abs(value);
            const near=previous[i], far=older[i];
            const motion=Math.max(Math.abs(value-near),Math.abs(value-far));
            const consistent=value*near>0 && Math.abs(near)>9;
            // Only genuine changes can seed the accumulator. Stationary objects retain
            // support against the frozen reference. Returning to the background clears it.
            let level=consistent?confidence[i]*.8:0;
            if(!illuminated[i] && magnitude>10){
                if(motion>10 && (consistent || magnitude>=17)){
                    level+=Math.min(1,(motion-10)/12);
                }
                if(consistent && magnitude>=12)level+=magnitude>=17 ? .36 : .24;
            }else level=0;
            confidence[i]=Math.min(1,level);
            mask[i]=level>=.65?1:0;
            older[i]=Math.round(value);
        }
        this.cursor=(this.cursor+1)%3;
        return mask;
    }

    gray(pixels,luma) {
        for(let i=0,j=0;i<this.size;i++,j+=4)luma[i]=.299*pixels[j]+.587*pixels[j+1]+.114*pixels[j+2];
        return this.blur(luma,1);
    }

    analyze(pixels) {
        const {w,h,size,ref}=this;
        const luma=new Float32Array(size);
        let gray=this.gray(pixels,luma);
        if(!ref){
            this.ref={gray,pixels,luma,points:this.landmarks(gray),...this.edges(gray)};
            return {initial:true,edges:this.ref.edge};
        }
        const missing=new Uint8Array(size);
        this.shift=this.translation(gray);
        if(this.shift[0] || this.shift[1]){
            pixels=this.align(pixels,...this.shift,missing);
            gray=this.gray(pixels,luma);
        }
        const {gain,offset}=this.exposure(gray);
        const zones=this.lightZones(gray), illuminated=new Uint8Array(size);
        const delta=new Float32Array(size), material=new Uint8Array(size), clipped=new Uint8Array(size);
        for(let i=0,j=0;i<size;i++,j+=4){
            if(missing[i]){
                gray[i]=ref.gray[i];
                illuminated[i]=1;
                continue;
            }
            clipped[i]=gray[i]>243?1:0;
            gray[i]=Math.max(0,Math.min(255,gain*gray[i]+offset));
            delta[i]=gray[i]-ref.gray[i];
            const scale=luma[i]/Math.max(1,ref.luma[i]);
            if(zones[Math.round(scale*32)] &&
               Math.abs(pixels[j]-ref.pixels[j]*scale)<8 &&
               Math.abs(pixels[j+1]-ref.pixels[j+1]*scale)<8 &&
               Math.abs(pixels[j+2]-ref.pixels[j+2]*scale)<8){
                illuminated[i]=1;
                continue;
            }
            // Fit a local lighting ratio. A hue change cannot be explained by a moving shadow.
            const ratio=Math.max(.4,Math.min(1.8,(gain*luma[i]+offset+8)/(ref.luma[i]+8)));
            for(let k=j;k<j+3;k++)if(Math.abs(pixels[k]*gain+offset-ref.pixels[k]*ratio)>30){
                material[i]=1;break;
            }
        }
        const now=this.edges(gray), low=this.blur(delta,7), glare=this.blur(clipped,2);
        const color=this.blur(material,1), residual=this.temporal(delta,low,illuminated);
        const detail=this.blur(residual,2), energy=new Uint8Array(size);
        for(let i=0;i<size;i++){
            if(missing[i] || (glare[i]>.02 && (gain<.91 || offset< -8)) || detail[i]<.05)continue;
            if(now.edge[i] && ref.near[i]<.01 || ref.edge[i] && now.near[i]<.01)energy[i]=1;
        }
        const density=this.blur(energy,3), mask=new Uint8Array(size);
        for(let i=0;i<size;i++){
            // Dampen small changes near an isoline. A new edge or a cleared pixel must
            // update immediately so a moving subject never leaves a trail.
            const old=this.density[i]/255;
            if(old && density[i]>.04 && Math.abs(density[i]-old)<.15)
                density[i]=old*.6+density[i]*.4;
            this.density[i]=Math.round(255*density[i]);
            mask[i]=(density[i]>=.10 || (color[i]>.6 && !clipped[i]))?1:0;
        }
        this.fillInteriors(mask);
        // Undo the edge neighbourhood used to bridge tiny gaps before measuring the region.
        const inside=this.blur(mask,2);
        for(let i=0;i<size;i++)mask[i]=inside[i]>.96?1:0;
        const supported=this.blur(energy,1);
        const heat=new Uint8Array(size);
        let largest=0;
        // Do not combine small unrelated regions. Require actual contour evidence for every blob.
        for(let i=0;i<size;i++){
            if(!mask[i])continue;
            let count=1, support=0;
            mask[i]=0;this.queue[0]=i;
            for(let n=0;n<count;n++){
                const p=this.queue[n];
                support+=supported[p];
                const x=p%w;
                for(let y=Math.max(0,p-w-x);y<=Math.min(size-w,p+w-x);y+=w){
                    for(let q=y+Math.max(0,x-1);q<=y+Math.min(w-1,x+1);q++){
                        if(mask[q]){mask[q]=0;this.queue[count++]=q;}
                    }
                }
            }
            if(count<Math.max(12,size*.0004) || support<Math.max(3,Math.sqrt(count)*.65))continue;
            largest=Math.max(largest,count);
            for(let n=0;n<count;n++){
                const p=this.queue[n];
                heat[p]=density[p]>.32?3:density[p]>.16?2:1;
            }
        }
        return {heat:this.project(heat),area:100*largest/(w*h)};
    }
}
if(typeof module!=='undefined')module.exports=FixedScene;
else {
    const cameras=new Map();
    self.onmessage=({data:{id,w,h,pixels,paused,stamp}})=>{
        if(paused){cameras.get(id)?.resetMotion();return;}
        if(!pixels){cameras.delete(id);return;}
        let camera=cameras.get(id);
        if(!camera || camera.w!==w || camera.h!==h){
            camera=new FixedScene(w,h);
            cameras.set(id,camera);
        }
        const result=camera.analyze(pixels);
        self.postMessage({id,w,h,stamp,...result},result.heat?[result.heat.buffer]:[]);
    };
}
