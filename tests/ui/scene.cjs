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
function armed(){
    const scene=new FixedScene(w,h);
    const first=scene.analyze(picture());
    assert(first.initial && first.edges.includes(1));
    assert.equal(first.area,undefined);
    return scene;
}
test('the fixed reference rejects exposure and diffuse shadows',()=>{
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
    assert.ok(b.analyze(box).initial);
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
    scene.analyze(view());
    for(let i=0;i<10;i++){
        const dx=i%2?3:-3, dy=i%3?2:-2;
        const {area}=scene.analyze(view({dx,dy,light:.6+i*.04}));
        assert.ok(area<.1,area);
        assert.ok(Math.abs(scene.shift[0]-dx)<.55 && Math.abs(scene.shift[1]-dy)<.55,scene.shift);
    }
});
test('a travelling shadow preserves background features and never reaches the smallest alarm area',()=>{
    const scene=new FixedScene(w,h);
    scene.analyze(view());
    for(let i=0;i<12;i++){
        const {area}=scene.analyze(view({windowX:48+15*i,light:1-i*.025}));
        assert.ok(area<.1,area);
    }
});
test('a moving subject stays visible, jumps without trails, then clears on exit',()=>{
    const scene=new FixedScene(w,h);
    scene.analyze(view());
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
    scene.analyze(ceiling({dy:0,light:1}));
    for(const light of [.79,.72,.66,.6,.57,.55]){
        const result=scene.analyze(ceiling({dy:-2,light}));
        assert.ok(Math.abs(scene.shift[1]+2)<.55);
        assert.equal(result.heat.subarray(0,10*w).some(Boolean),false,light);
    }
});
