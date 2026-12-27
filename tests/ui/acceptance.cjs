'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {auditProblems, playbackSample, reviewRuns} = require('../../scripts/acceptance-policy.cjs');

const pass = {ok:true};
const fail = failure => ({ok:false, failure, problems:[]});

test('Invalid or unbounded runs fail before the browser starts', () => {
  for (const limits of [[0,1],[2,1],[1,21],[1.5,2],[NaN,2],[2,NaN]]) {
    assert.throws(() => reviewRuns([], ...limits), RangeError);
  }
  assert.deepEqual(reviewRuns([],2,3), {streak:0, outcome:'running'});
});

test('A single failure resets the streak and demands two new full journeys', () => {
  const runs = [pass, fail('Login'), pass];
  assert.deepEqual(reviewRuns(runs,2,4), {streak:1, outcome:'running'});
  assert.deepEqual(reviewRuns([...runs,pass],2,4), {streak:2, outcome:'passed'});
});

test('Different errors still respect the maximum attempt count', () => {
  const runs = [fail('Not moving'), fail('Missing button'), pass];
  assert.deepEqual(reviewRuns(runs,2,3), {streak:1, outcome:'exhausted'});
});

test('A recurring playback issue stops retries even when frame counts change', () => {
  const first = fail('Monitor · Video stalled under load {"fps":1,"gapMs":1720}');
  const next = fail('Monitor · Video stalled under load {"fps":2,"gapMs":1950}');
  assert.equal(reviewRuns([first,next],2,4).outcome,'repeated-failure');
  assert.equal(reviewRuns([first,pass,next],2,4).outcome,'running');
});

test('Every accessibility violation fails the journey, including minor findings', () => {
  assert.deepEqual(auditProblems('phone',[]),[]);
  const issues = ['minor','moderate','serious','critical',null].map((impact,i) => (
    {id:'rule-'+i, impact, nodes:['private DOM data']}
  ));
  const problems = auditProblems('phone',issues);
  assert.deepEqual(problems,issues.map(i => 'phone '+i.id+' (1)'));
  const runs = [{ok:false, problems}, {ok:false, problems:[...problems].reverse()}];
  assert.equal(reviewRuns(runs,2,3).outcome,'repeated-failure');
});

test('Dropped frames and ended tracks cannot count as smooth live playback', () => {
  const video = {
    paused:false, currentTime:3, videoWidth:1280, videoHeight:720,
    srcObject:{getVideoTracks:()=>[{readyState:'live'}]},
    getVideoPlaybackQuality:()=>({totalVideoFrames:90,droppedVideoFrames:25})
  };
  const sample = playbackSample(video);
  assert.equal(sample.frames,65);
  assert.equal(sample.dropped,25);
  assert.equal(sample.playing,true);
  video.srcObject = {getVideoTracks:()=>[{readyState:'ended'}]};
  assert.equal(playbackSample(video).playing,false);
});
