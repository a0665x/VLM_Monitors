const test=require('node:test');
const assert=require('node:assert/strict');
const FixedScene=require('../../static/js/scene-worker.js');

const w=320,h=180;
function picture({gain=1,offset=0,shadow=false,boxes=[]}={}){
    const rgba=new Uint8ClampedArray(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(y*w+x)*4;
        const shade=shadow?1-.5*Math.exp(-((x-190)**2+(y-80)**2)/4100):1;
        const background=75+Math.floor(x/48)*9+(y<106?48:0)+((x%37<3 && y<85)?38:0);
        const color=boxes.some(([left,top,size])=>x>=left && x<left+size && y>=top && y<top+size)
            ?[232,62,15]:[background,background+5,background+10];
        for(let c=0;c<3;c++)rgba[i+c]=color[c]*gain*shade+offset;
        rgba[i+3]=255;
    }
    return rgba;
}
function settle(scene,frame,start){
    for(let i=0;i<=12;i++){
        const result=scene.analyze(frame,start===undefined?undefined:start+i/4);
        if(result.initial)return result;
        assert.ok(result.learning,'expected calibration');
    }
    assert.fail('reference did not settle');
}
function armed(){
    const scene=new FixedScene(w,h);
    const first=settle(scene,picture());
    assert(first.initial && first.edges.includes(1));
    assert.equal(first.area,undefined);
    return scene;
}
test('the calibrated reference rejects exposure and diffuse shadows',()=>{
    const scene=armed();
    for(const opts of [{},{gain:.6},{gain:1.18,offset:9},{shadow:true},{offset:28}]){
        assert.ok(scene.analyze(picture(opts)).area<.5,JSON.stringify(opts));
    }
});
test('isolated tiny areas are not summed, a stationary change stays marked until reset',()=>{
    const scene=armed();
    const small=scene.analyze(picture({boxes:[[42,80,9],[116,38,9],[216,118,9],[284,74,9]]}));
    assert.ok(small.area<.5);
    const box=picture({boxes:[[140,50,44]]});
    for(let i=0;i<6;i++){
        const {area,heat}=scene.analyze(box);
        assert.ok(area>.5 && area<6);
        assert.ok(heat.some(value=>value>1));
        assert.equal(heat[12*w+15],0);
        assert.ok(heat[64*w+161]>0);
    }
    assert.equal(scene.analyze(picture()).area,0);
});
test('different camera baselines and a new reference do not inherit old state',()=>{
    const a=armed(), b=new FixedScene(w,h);
    const box=picture({boxes:[[52,50,64]]});
    assert.ok(settle(b,box).initial);
    assert.equal(b.analyze(box).area,0);
    assert.ok(a.analyze(box).area>.5);
    assert.ok(b.analyze(picture()).area>.5);
    assert.equal(a.analyze(picture()).area,0);
});

// A textured wall makes a global shift measurable. Clamp the edges as a real
// fixed crop would, and keep the moving subject in scene (not sensor) coordinates.
function view({dx=0,dy=0,light=1,windowX=0,left=null}={}){
    const frame=new Uint8ClampedArray(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const u=Math.min(w-1,Math.max(0,x-dx)), v=Math.min(h-1,Math.max(0,y-dy));
        const tile=Math.floor(u/21)*23+Math.floor(v/19)*37;
        const value=46+(tile%119)+(u%21<3?32:0);
        const scale=light*(u<windowX ? .55 : 1);
        const box=left!=null && u>=left && u<left+40 && v>=68 && v<108;
        const color=box?[245,68,19]:[value+9,value,value+14];
        const i=(y*w+x)*4;
        for(let c=0;c<3;c++)frame[i+c]=color[c]*scale;
        frame[i+3]=255;
    }
    return frame;
}
test('global XY shake is aligned before accumulation, even across a change in exposure',()=>{
    const scene=new FixedScene(w,h);
    settle(scene,view());
    for(let i=0;i<10;i++){
        const dx=i%2?3:-3, dy=i%3?2:-2;
        const {area}=scene.analyze(view({dx,dy,light:.6+i*.04}));
        assert.ok(area<.1,area);
        assert.ok(Math.abs(scene.shift[0]-dx)<.55 && Math.abs(scene.shift[1]-dy)<.55,scene.shift);
    }
});
test('a travelling shadow preserves background features and never reaches the smallest alarm area',()=>{
    const scene=new FixedScene(w,h);
    settle(scene,view());
    for(let i=0;i<12;i++){
        const {area}=scene.analyze(view({windowX:48+15*i,light:1-i*.025}));
        assert.ok(area<.1,area);
    }
});
test('a moving subject stays visible, jumps without trails, then clears on exit',()=>{
    const scene=new FixedScene(w,h);
    settle(scene,view());
    for(const left of [-10,-6,-2,2,6,10,14,18,22,26,30,206,206,206,206,206,206]){
        const {area,heat}=scene.analyze(view({left,dx:3,dy:-2}));
        assert.ok(area>.5,area);
        assert.ok(heat[(88-2)*w+left+20+3],left);
        if(left===206)assert.equal(heat[86*w+53],0);
    }
    scene.resetMotion();
    assert.ok(scene.analyze(view({left:206})).area>.5);
    const cleared=scene.analyze(view());
    assert.equal(cleared.area,0);
    assert.ok(!cleared.heat.some(Boolean));
});
test('consistent weak contrast builds up, alternating noise and a reset have no carryover',()=>{
    const scene=new FixedScene(1,1);
    const sample=value=>scene.temporal([value],[0],[0])[0];
    for(const value of [12,-12,11,-11,12,-12])assert.equal(sample(value),0);
    scene.resetMotion();
    const series=[13,13,13,13,13].map(sample);
    assert.equal(series[0],0);
    assert.equal(series.at(-1),1);
    assert.equal(sample(0),0);
    scene.resetMotion();
    assert.equal(sample(13),0);
});
test('newly exposed borders do not light up during simultaneous dimming and translation',()=>{
    function ceiling(options){
        const frame=view(options);
        const pixels=(24+options.dy)*w;
        for(let p=0;p<pixels;p++){
            const value=170*options.light;
            frame[4*p]=frame[4*p+1]=frame[4*p+2]=value;
        }
        return frame;
    }
    const scene=new FixedScene(w,h);
    settle(scene,ceiling({dy:0,light:1}));
    for(const light of [.79,.72,.66,.6,.57,.55]){
        const result=scene.analyze(ceiling({dy:-2,light}));
        assert.ok(Math.abs(scene.shift[1]+2)<.55);
        assert.equal(result.heat.subarray(0,10*w).some(Boolean),false,light);
    }
});

// A camera aimed at another part of the room. This changes structure on all sides.
function turned(opts={}){
    const src=view(opts), out=new Uint8ClampedArray(src.length);
    for(let i=0;i<w*h;i++){
        const x=i%w,y=Math.floor(i/w), j=((y+37)%h)*w+(x+85)%w;
        out.set(src.subarray(4*j,4*j+4),4*i);
    }
    return out;
}

test('startup requires distinct stable video samples, not a still first frame',()=>{
    const scene=new FixedScene(w,h);
    for(let i=0;i<12;i++){
        const result=scene.analyze(view({left:30+i*12}),i/4);
        assert.equal(result.learning,'initial');
        assert.equal(result.area,undefined);
    }
    for(let i=0;i<12;i++)assert.equal(scene.analyze(view(),3).area,undefined);
    const result=settle(scene,view(),3.25);
    assert(result.initial && result.edges.includes(1));
    assert.equal(scene.analyze(view()).area,0);
    assert.ok(scene.analyze(view({left:130})).area>.5);
});

test('a new angle waits for stability and supports later changes and returns',()=>{
    const cam=armed();
    const original=cam.ref;
    for(let n=0;n<12;n++){
        const r=cam.analyze(turned({left:100+n*8}));
        assert.equal(r.learning,'view');
        assert.equal(r.area,undefined);
        assert.ok(cam.ref===original);
    }
    const next=settle(cam,turned());
    assert.ok(next.initial);
    assert.ok(cam.ref!==original);
    assert.deepEqual(cam.shift,[0,0]);
    assert.equal(cam.analyze(turned()).area,0);
    const visitor=turned({left:145});
    for(let i=0;i<27;i++)assert.ok(cam.analyze(visitor).area>.5);
    assert.equal(cam.analyze(turned()).area,0);
    assert.equal(cam.analyze(picture()).learning,'view');
    settle(cam,picture());
    assert.equal(cam.analyze(picture()).area,0);
});

test('returning before lock cancels a pan, and pauses cannot age candidates',()=>{
    const scene=armed();
    const ref=scene.ref;
    for(let i=0;i<5;i++)assert.equal(scene.analyze(turned()).learning,'view');
    assert.equal(scene.analyze(picture()).area,0);
    assert.ok(scene.ref===ref);
    for(let i=0;i<6;i++)scene.analyze(turned());
    scene.resetMotion();
    for(let i=0;i<6;i++)assert.equal(scene.analyze(turned()).learning,'view');
    assert.equal(scene.analyze(turned(),124).learning,'view');
    assert.ok(scene.ref===ref);
});

test('a quiet view follows illumination over time without hiding a new subject',()=>{
    const scene=armed();
    const start=scene.ref;
    let updates=0;
    for(let n=0;n<32;n++){
        const result=scene.analyze(picture({gain:.74}));
        assert.ok(result.area<.1);
        assert.ok(!result.initial && !result.learning);
        if(result.edges)updates++;
    }
    assert.ok(updates>0);
    assert.ok(scene.ref.gray[32]<start.gray[32]-3);
    const box=picture({gain:.74,boxes:[[40,45,48]]});
    assert.ok(scene.analyze(box).area>.5);
});

test('full-frame exposure changes and big local occlusion are not camera turns',()=>{
    const scene=new FixedScene(w,h);
    settle(scene,view());
    for(const opts of [{light:.58},{light:1.25},{windowX:140}]){
        assert.ok(scene.analyze(view(opts)).area<.1);
    }
    const foreground=view();
    for(let y=9;y<h;y++)for(let x=67;x<246;x++)foreground.set([224,40,17,255],(y*w+x)*4);
    for(let i=0;i<12;i++)assert.ok(scene.analyze(foreground).area>.5);
});

test('the initial reference discards a brief artefact and a time jump invalidates old votes',()=>{
    const scene=new FixedScene(w,h), clean=picture();
    const first=picture({boxes:[[120,90,17]]});
    assert.equal(scene.analyze(first,0).learning,'initial');
    for(let i=1;i<8;i++)assert.equal(scene.analyze(clean,i/4).learning,'initial');
    assert.ok(scene.analyze(clean,2).initial);
    assert.equal(scene.ref.pixels[4*(98*w+128)],clean[4*(98*w+128)]);
    assert.equal(scene.analyze(clean,2.25).resetVotes,false);
    assert.equal(scene.analyze(clean,10).resetVotes,true);
    assert.equal(scene.analyze(clean,1).resetVotes,true);
});

test('global change can span a textured room below a featureless ceiling',()=>{
    const cam=new FixedScene(w,h);
    function ceiling(frame){
        for(let i=0;i<w*60;i++)frame.set([135,135,135,255],i*4);
        return frame;
    }
    settle(cam,ceiling(picture()));
    assert.equal(cam.analyze(ceiling(view())).learning,'view');
    settle(cam,ceiling(view()));
    assert.equal(cam.analyze(ceiling(view())).area,0);
    assert.ok(cam.analyze(ceiling(view({left:123}))).area>.5);
});

test('a slow continuous pan cannot become the reference mid-turn',()=>{
    const cam=new FixedScene(w,h);
    for(let i=0;i<14;i++)assert.equal(cam.analyze(view({dx:i})).learning,'initial');
    settle(cam,view({dx:14}));
    assert.equal(cam.analyze(view({dx:14})).area,0);
});
