const test=require('node:test');
const assert=require('node:assert/strict');
const {History,review}=require('../../static/js/intervals.js');
const {Store,project,distance,radius}=require('../../static/js/embedding-space.js');

test('CV only displays confirmed changes, split by camera, gaps and reset',()=>{
    const h=new History();
    h.add('a','motion',1,1.25,.5,{peak:1});
    h.add('a','motion',1.25,1.25,.5,{peak:2});
    h.add('b','motion',1.5,1.25,.5,{peak:5});
    h.break('a');
    h.add('a','motion',1.75,1.25,.5);
    h.add('a','motion',5,1.25,.5);
    const rows=h.visible('cv','a',0,10,[{category:'person'}]);
    assert.deepEqual(rows.map(x=>[x.start,x.end,x.samples]),[[1,1.25,2],[1.75,1.75,1],[5,5,1]]);
    assert.equal(rows[0].peak,2);
    assert.equal(h.visible('cv','b',1,2,[]).length,1);
    assert.equal(h.visible('cv','a',6,7,[]).length,0);
});
test('VLM requires a verdict, drops duplicate status and respects pauses and epochs',()=>{
    const h=new History();
    function result(verdict,t,epoch=1){
        h.answers({auto_analyze:true,analysis_epoch:epoch,analysis_interval:5,source_results:{a:{
            mode:'direct',timestamp:new Date(t*1000).toISOString(),verdict,latency_ms:400
        }}});
    }
    result('no',10);result('no',10);result('no',16);result('unknown',20);
    result('no',22);result('yes',23);result('no',27);result('no',28,2);
    h.answers({auto_analyze:false});
    result('no',29,2);result('no',95,2);
    const server=[{id:1,category:'custom',start:23,end:24},{category:'person'},{category:'custom:bag'}];
    const rows=h.visible('direct','a',0,100,server);
    assert.deepEqual(rows.map(r=>r.category),['no','no','yes','no','no','no','no']);
    assert.equal(rows[0].samples,2);
    assert.equal(rows[2].id,1);
    assert.deepEqual(h.visible('siglip2','a',0,100,server).map(r=>r.category),['person','custom:bag']);
    assert.equal(h.visible('describe','a',0,100,server).length,0);
});
test('playback stays in the contiguous clip run and never presents a gap',()=>{
    const clips=[{start:10,end:19},{start:21,end:24},{start:24,end:28}];
    assert.deepEqual(review({clips},20,20,false,30).clips,[]);
    assert.deepEqual(review({clips},22,22,false,30).clips,clips.slice(1));
    assert.ok(review({clips},30,32,true,34).pending);
});
test('only normalized image vectors share a space and discontinuities have no predecessor',()=>{
    const s=new Store();
    const x=Float32Array.of(1,0), y=Float32Array.of(0,1), z=Float32Array.of(-1,0);
    assert.equal(distance(x,x),0);assert.equal(distance(x,y),1);assert.equal(distance(x,z),2);
    assert.equal(s.add('a',1,Float32Array.of(0,0),1),false);
    for(const [i,v] of [x,y,z,z].entries())s.add('a',i+1,v,1);
    s.add('b',5,x,1);s.add('a',6,z,1);s.add('a',7,x,2);
    assert.deepEqual(s.window('a',0,7,20).map(r=>r.delta),[null,1,1,0,null,null]);
    const points=project(s.window('a',1,4,20),340,216);
    assert.equal(points[2].fromStart,2);
    assert.ok(points.every(p=>p.x>=28&&p.x<=312&&p.y>=28&&p.y<=188));
    assert.ok(points[1].y!==points[2].y);
    assert.ok(radius(1)>radius(0) && radius(2)>radius(1));
    assert.ok(project(s.window('a',3,4,20),320,216).every(p=>p.x===160 && p.y===108));
});
test('dense sampling keeps both endpoints and the largest change',()=>{
    const s=new Store();
    for(let i=0;i<100;i++)s.add('a',i,i===45?[-1,0]:[1,0],1);
    const result=s.window('a',0,99,9);
    assert.ok(result.length<=9 && result.some(p=>p.stamp===45) && result.at(-1).stamp===99 && result[0].stamp===0);
});

test('a grouped positive must not cover an explicit negative or cut a live interval short',()=>{
    const h=new History();
    for(const [stamp,verdict] of [[1,'yes'],[2,'no'],[3,'yes'],[4,'yes']])h.add('a',verdict,stamp,3,1);
    const server=[{category:'custom',start:1,end:3},{category:'custom',start:3,end:3}];
    const visible=h.visible('direct','a',0,8,server);
    assert.deepEqual(visible.map(r=>[r.category,r.start,r.end]),[['yes',1,1],['no',2,2],['yes',3,4]]);
});
test('the vector store compacts long sessions and expires old samples',()=>{
    const s=new Store();
    for(let i=0;i<2500;i++)s.add('a',i*15,[1,0],1);
    assert.ok(s.rows.length<=2048 && s.rows.length>=240);
    assert.equal(s.rows.at(-1).stamp,2499*15);
    s.add('b',604800+2500*15,[0,1],2);
    assert.equal(s.rows.length,1);
});

test('recent intervals wait only for their own loop, using server time and a bounded grace period',()=>{
    const data={clips:[{start:90,end:99}],loop_recording:true,server_time:101};
    const open=review(data,100,100.5,false,700);
    assert.equal(open.pending,true);
    assert.deepEqual(open.clips,[]);
    data.loop_recording=false;
    assert.equal(review(data,100,100.5,true,101).pending,false);
    data.loop_recording=true;
    data.server_time=126;
    assert.equal(review(data,100,100.5,true,101).pending,false);
    data.clips.push({start:99,end:111});
    assert.equal(review(data,100,100.5,true,101).clips.length,2);
});
