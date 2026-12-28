const {test}=require('node:test');
const assert=require('node:assert/strict');
const {MotionDetector, AbsoluteDifference, ChangeMap}=require('../../static/js/scene-worker.js');
const w=160,h=90;
function frame({x=-20,y=12,width=18,height=54,shift=0,light=0,texture=false}={}){
    const rgba=new Uint8ClampedArray(w*h*4);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const value=100+light+(texture&&((i+shift)%20<6)?60:0);
        const visitor=i>=x && i<x+width && j>=y && j<y+height;
        const k=(j*w+i)*4;
        rgba[k]=visitor?230:value;rgba[k+1]=visitor?68:value;rgba[k+2]=visitor?56:value;rgba[k+3]=255;
    }
    return rgba;
}
function camera(level=2){
    const detector=new MotionDetector(w,h,level);
    let t=0;
    return (args={},count=1)=>Array.from({length:count},()=>detector.analyze(frame(args),t+=.25));
}

test('entry and exit each create one interval, a stationary visitor settles',()=>{
    const sample=camera();
    assert.ok(sample({},12).every(r=>!r.alert));
    const arrival=sample({x:30},18);
    assert.ok(!arrival[0].alert && arrival[1].alert);
    assert.equal(arrival[1].start,3.25);
    assert.ok(!('heat' in arrival[1]));
    assert.ok(arrival.some(r=>r.settling));
    assert.ok(!arrival.at(-1).alert);
    assert.ok(sample({x:30},12).every(r=>!r.alert));
    const exit=sample({},18);
    assert.ok(exit[1].alert && !exit.at(-1).alert);
});
test('camera translation and scene cuts count, with no registration or relearning',()=>{
    const sample=camera();
    sample({texture:true},10);
    assert.ok(sample({texture:true,shift:2},2)[1].alert);
    assert.ok(sample({texture:true,shift:2},15).at(-1).alert===false);
    assert.ok(sample({light:90},2)[1].alert);
});
test('one-frame flash, small noise and its delayed echoes do not trigger',()=>{
    const sample=camera();
    sample({},12);
    assert.ok([...sample({light:90}),...sample({},14),...sample({light:3},12)].every(r=>!r.alert));
});
test('slow drift is confirmed by the seconds-spaced comparisons alone',()=>{
    const sample=camera();
    sample({},10);
    const slow=Array.from({length:12},(_,i)=>sample({light:5*(i+1)})[0]);
    assert.ok(slow.some(r=>r.alert));
});
test('sensitivity strictly increases and small high-contrast changes stay local',()=>{
    const mins=[];
    for(let level=0;level<5;level++){
        let first;
        for(let side=1;side<=40;side++){
            const sample=camera(level);
            sample({},10);
            if(sample({x:35,width:side,height:side},2)[1].alert){first=side;break;}
        }
        mins.push(first);
    }
    assert.ok(mins.every((s,i)=>s>0 && (!i || s<mins[i-1])),String(mins));
});
test('gaps and rewinds clear evidence, histories never leak across cameras',()=>{
    const a=new MotionDetector(w,h), b=camera();
    a.analyze(frame(),0);
    a.analyze(frame({x:50}),.25);
    assert.ok(a.analyze(frame({x:50}),.5).alert);
    assert.ok(b({},12).every(r=>!r.alert));
    assert.equal(a.analyze(frame(),4).ready,false);
    assert.equal(a.analyze(frame({x:20}),.1).ready,false);
    assert.ok(!a.analyze(frame({x:20}),.35).alert);
});
test('feature comparator receives bounded time-based history at uneven frame rates',()=>{
    const seen=[];
    const strategy=new AbsoluteDifference(w,h);
    const compare=strategy.compare.bind(strategy);
    strategy.compare=(pixels,refs,...args)=>{
        seen.push(refs.map(r=>r.stamp));
        return compare(pixels,refs,...args);
    };
    const detector=new MotionDetector(w,h,2,strategy);
    for(const s of [0,.22,.52,.74,1.04,1.28,1.53,1.8,2.04])detector.analyze(frame(),s);
    assert.deepEqual(seen.at(-1),[1.8,1.04,0]);
    for(let i=1;i<=100;i++)detector.analyze(frame(),2.04+i*.25);
    assert.ok(detector.history.length<=12);
});

test('30 fps input retains the adjacent frame and both one- and two-second anchors',()=>{
    let offsets;
    const matcher={
        extract:p=>p,
        compare:(p,refs)=>{
            offsets=refs.map(r=>p-r.features);
            return {score:0,recent:0};
        }
    };
    const detector=new MotionDetector(1,1,2,matcher);
    for(let i=0;i<=120;i++)detector.analyze(i,i/30);
    assert.deepEqual(offsets,[1,30,60]);
    assert.ok(detector.history.length<=12);
});

test('live map only shows consecutive changes, never delayed evidence or another camera',()=>{
    const map=new ChangeMap(),cam=camera();
    cam({},12);
    const moved=cam({x:30},2);
    assert.ok(moved[1].alert);
    assert.equal(map.sample('a',frame(),3,2),null);
    assert.equal(map.sample('a',frame({x:30}),3.08,2)[30*w+36],1);
    assert.ok(!map.sample('a',frame({x:30}),3.16,2).some(Boolean));
    map.sample('a',frame({x:60}),3.24,2);
    const next=map.sample('a',frame({x:90}),3.32,2);
    assert.equal(next[30*w+36],0);
    assert.ok(next[30*w+96]>0);
    assert.equal(map.sample('b',frame(),3.4,2),null);
    assert.equal(map.sample('b',frame({x:60}),5,2),null);
    assert.equal(map.sample('b',frame(),1,2),null);
});

test('medium matches the former minimum, very high matches the former medium',()=>{
    for(const [level,contrast,minimum] of [[2,36,.018],[4,19,.004]]){
        const compare=new AbsoluteDifference(w,h);
        const refs=[{features:frame(),weight:1}];
        assert.equal(compare.compare(frame({light:contrast-1}),refs,level).score,0);
        assert.equal(compare.compare(frame({light:contrast}),refs,level).score,w*h/(w*h*minimum));
    }
});
