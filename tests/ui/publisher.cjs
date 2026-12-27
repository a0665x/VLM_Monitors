'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function pending(){
  let resolve;
  const promise=new Promise(done=>{resolve=done;});
  return {promise,resolve};
}
function fixture(){
  const log=[], events=[], storage={};
  const track={stop:()=>log.push('hardware off'),addEventListener:(name,fn)=>storage[name]=fn};
  const stream={getTracks:()=>[track]};
  class Peer {
    constructor(options){storage.peer=options;log.push('whip');}
    close(){log.push('peer closed');}
  }
  const response={whip:'/proxy/webrtc/phone-a/whip'};
  const service={
    register:async(id,label,live)=>{log.push(live?'media':'register');return response;},
    heartbeat:async()=>log.push('heartbeat'),
    disconnect:async(id,leaving)=>log.push(leaving?'keepalive':'disconnect')
  };
  const navigator={mediaDevices:{getUserMedia:async options=>{storage.options=options;return stream;}}};
  const window={isSecureContext:true,RTCRtpSender:{getCapabilities:()=>({codecs:[
    {mimeType:'video/VP8'}, {mimeType:'video/H264'}
  ]})}};
  const context=vm.createContext({navigator,window,location:{origin:'https://private.example'},URL,
    document:{hidden:false},clearInterval:()=>{storage.renew=null;},setInterval:fn=>{storage.renew=fn;return 1;}});
  vm.runInContext(fs.readFileSync('static/js/publisher.js','utf8'),context);
  const client=new window.CameraPublisher({service,sourceId:'phone-a',onChange:phase=>events.push(phase),
    transport:Peer,onEnd:()=>client.stop()});
  return {client,events,log,storage,navigator,window,response,service,stream};
}

test('permission can resolve after Stop without leaving hardware active or claiming a camera',async()=>{
  const x=fixture(), permission=pending();
  x.navigator.mediaDevices.getUserMedia=()=>permission.promise;
  const opening=x.client.start({label:'A'});
  await x.client.stop();
  permission.resolve(x.stream);
  await opening;
  assert.deepEqual(x.log,['hardware off']);
  assert.deepEqual(x.events,['permission']);
});

test('registration finishing after Stop cleans up without publishing',async()=>{
  const x=fixture(), registration=pending(), entered=pending();
  x.service.register=()=>{entered.resolve();return registration.promise;};
  const opening=x.client.start({label:'A'});
  await entered.promise;
  const closing=x.client.stop();
  assert.deepEqual(x.log,['hardware off']);
  registration.resolve(x.response);
  await Promise.all([opening,closing]);
  assert.deepEqual(x.log,['hardware off','disconnect']);
  assert.equal(x.client.live,false);
});

test('H264 sharing starts with mic off, recovers once and releases all resources on pagehide',async()=>{
  const x=fixture();
  await x.client.start({label:'A'});
  const peer=x.storage.peer;
  assert.equal(peer.videoCodec,'h264/90000');
  assert.equal(x.storage.options.audio,false);
  await peer.onConnected();
  assert.ok(x.client.live);
  await x.storage.renew();
  peer.onError();
  assert.equal(x.client.live,false);
  assert.equal(x.storage.renew,null);
  await peer.onConnected();
  await x.client.stop({leaving:true});
  await peer.onConnected();
  assert.equal(x.client.live,false);
  assert.deepEqual(x.log,['register','whip','media','heartbeat','media','peer closed','hardware off','keepalive']);
});

test('same-origin check rejects an unexpected WHIP target and releases media',async()=>{
  const x=fixture();
  x.response.whip='https://elsewhere.example/proxy/webrtc/phone-a/whip';
  await assert.rejects(x.client.start({label:'A'}), /Unexpected WHIP/);
  assert.deepEqual(x.log,['register','hardware off','disconnect']);
});

test('ending a VP8-only camera releases the source and its screen lock',async()=>{
  const x=fixture(), granted=pending(), released=pending();
  x.window.RTCRtpSender.getCapabilities=()=>({codecs:[{mimeType:'video/VP8'}]});
  x.navigator.wakeLock={request:()=>granted.promise};
  await x.client.start({label:'A',microphone:true});
  assert.equal(x.storage.peer.videoCodec,'vp8/90000');
  assert.equal(x.storage.options.audio,true);
  await x.storage.peer.onConnected();
  await x.storage.ended();
  granted.resolve({release:async()=>released.resolve()});
  await released.promise;
  assert.equal(x.client.live,false);
  assert.deepEqual(x.log.slice(-3),['peer closed','hardware off','disconnect']);
});

test('retries only missing registrations, coalesces overlapping heartbeats',async()=>{
  const x=fixture(), blocked=pending();
  await x.client.start({label:'A'});
  await x.storage.peer.onConnected();
  x.service.heartbeat=async()=>{x.log.push('missing');await blocked.promise;throw {status:404};};
  const renew=x.storage.renew();
  await x.storage.renew();
  blocked.resolve();
  await renew;
  x.service.heartbeat=async()=>{x.log.push('forbidden');throw {status:403};};
  await x.storage.renew();
  assert.deepEqual(x.log,['register','whip','media','missing','media','forbidden']);
  await x.client.stop();
});
