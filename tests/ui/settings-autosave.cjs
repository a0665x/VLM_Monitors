// Automatic profile changes must submit a coherent set of visible fields.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('static/js/profiles.js','utf8').split('window.analysisProfile=')[0];
const plan=vm.runInNewContext(source+'\nprofilePlan');
const draft=mode=>({mode,scenarios:['pet'],epoch:4,engine:{backend:'ollama',model:'image'},
    prompt:' original ',question:' describe this '});
const body=mode=>JSON.parse(JSON.stringify(plan.payload(draft(mode))));
test('VLM tasks only submit the selected input',()=>{
  assert.equal(plan.category('describe'),'vlm');
  assert.equal(body('direct').prompt,'original');
  assert.equal(body('describe').question,'describe this');
  assert.equal(body('direct').question,undefined);
  assert.equal(body('describe').prompt,undefined);
});
test('JEV image models omit hidden engines and prompts',()=>{
  for(const mode of ['laya','smolvlm','jev','siglip2']){
    assert.deepEqual(body(mode),{mode,scenarios:['pet'],epoch:4,category:'jev'});
    assert.equal(plan.requirement(draft(mode),{[mode]:{ready:true}},false),'');
  }
});
test('two-stage JEV models require a vision model and a ready classifier',()=>{
  for(const mode of ['parallel_decision','ollama_laya']){
    assert.equal(body(mode).engine.model,'image');
    assert.ok(plan.requirement(draft(mode),{},false));
    assert.match(plan.requirement({...draft(mode),engine:{}},{[mode]:{ready:true}},false),/installed/);
    assert.equal(plan.requirement({...draft(mode),scenarios:[]},{},false),'Keep at least one scenario selected.');
  }
});
test('show prerequisites for unconfigured services and blank input',()=>{
  assert.match(plan.requirement(draft('jev'),{},false),/ALLOW_JEV_IMAGES/);
  assert.match(plan.requirement(draft('ollama_laya'),{},false),/0.40/);
  assert.match(plan.requirement({...draft('direct'),prompt:'  '},{},false),/prompt/);
});
