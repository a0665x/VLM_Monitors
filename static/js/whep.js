/* One WHEP connection per active, visible player. No camera permissions required. */
(() => {
  'use strict';
  class WhepReader {
    constructor() {
      this.closed = false;
      this.controller = new AbortController();
    }

    async start(endpoint, onStream, onFailure) {
      const peer = new RTCPeerConnection({iceServers: [], bundlePolicy: 'max-bundle'});
      this.peer = peer;
      const stream = new MediaStream();
      peer.addTransceiver('video', {direction:'recvonly'});
      peer.addTransceiver('audio', {direction:'recvonly'});
      peer.ontrack = event => {
        if (this.closed) return;
        stream.addTrack(event.track);
        if (event.track.kind === 'video') onStream(stream);
      };
      peer.onconnectionstatechange = () => {
        if (!this.closed && ['failed','closed'].includes(peer.connectionState)) onFailure();
      };
      await peer.setLocalDescription(await peer.createOffer());
      // Send a complete offer on local and private networks. No STUN/TURN dependency.
      if (peer.iceGatheringState !== 'complete') {
        await new Promise(resolve => {
          const finish = () => {
            clearTimeout(timer);
            peer.onicegatheringstatechange = null;
            resolve();
          };
          const timer = setTimeout(finish, 1600);
          peer.onicegatheringstatechange = () => {
            if (peer.iceGatheringState === 'complete') finish();
          };
        });
      }
      if (this.closed) return;
      const response = await fetch(endpoint, {
        method:'POST', headers:{'Content-Type':'application/sdp', Accept:'application/sdp'},
        body:peer.localDescription.sdp, signal:this.controller.signal
      });
      if (response.status !== 201) throw new Error('WebRTC unavailable');
      const locationHeader = response.headers.get('Location');
      if (locationHeader) {
        const resource = new URL(locationHeader, response.url);
        if (resource.origin !== location.origin || !resource.pathname.startsWith('/proxy/webrtc/')) {
          throw new Error('Unexpected WebRTC session URL');
        }
        this.resource = resource.href;
      }
      const sdp = await response.text();
      if (!this.closed) await peer.setRemoteDescription({type:'answer', sdp});
    }

    close() {
      if (this.closed) return;
      this.closed = true;
      this.controller.abort();
      const peer = this.peer;
      if (!this.resource) { peer?.close(); return; }
      // MediaMTX destroys the server session immediately when ICE closes.
      // Delete the resource before closing locally, bounded even on a lost network.
      const timer = setTimeout(() => peer?.close(), 900);
      fetch(this.resource, {method:'DELETE',keepalive:true}).catch(() => {}).finally(() => {
        clearTimeout(timer);
        peer?.close();
      });
    }
  }
  window.WhepReader = WhepReader;
})();
