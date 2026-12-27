/* Camera capture and WHIP session lifecycle. All UI choices are passed by the caller. */
(() => {
  'use strict';

  function chooseVideoCodec(codecs) {
    const names = new Set(codecs.map(c => c.mimeType.toLowerCase()));
    if (names.has('video/h264')) return 'h264/90000';
    if (names.has('video/vp8')) return 'vp8/90000';
    throw new Error('This browser cannot share video. Use Safari or Chrome.');
  }

  class CameraPublisher {
    constructor({service, sourceId, onChange, onEnd, transport = MediaMTXWebRTCPublisher}) {
      this.service = service;
      this.sourceId = sourceId;
      this.onChange = onChange;
      this.onEnd = onEnd;
      this.transport = transport;
      this.session = null;
      this.closing = null;
    }

    get live() { return !!this.session?.live; }
    get stream() { return this.session?.stream; }

    async start({label, facingMode, microphone}) {
      if (this.session || this.closing) return;
      const session = {label, live:false, registered:false, connection:0};
      this.session = session;
      this.onChange('permission');
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
          throw new Error('分享相機需要 HTTPS；請使用 QR code 的私人網址。');
        const videoCodec = chooseVideoCodec(window.RTCRtpSender?.getCapabilities?.('video')?.codecs || []);
        const stream = await navigator.mediaDevices.getUserMedia({
          video:{facingMode:{ideal:facingMode}, width:{ideal:1280}, height:{ideal:720}, frameRate:{ideal:15,max:30}},
          audio:microphone === true
        });
        // A user can press Stop before the browser's permission prompt resolves.
        if (this.session !== session) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        session.stream = stream;
        for (const track of stream.getTracks()) {
          track.addEventListener('ended', () => {
            if (this.session === session) this.onEnd();
          }, {once:true});
        }
        this.onChange('connecting');
        const {whip} = await this.register(session, false);
        if (this.session !== session) return;
        const endpoint = new URL(whip, location.origin);
        if (endpoint.origin !== location.origin || endpoint.pathname !== '/proxy/webrtc/'+this.sourceId+'/whip')
          throw new Error('Unexpected WHIP endpoint');
        session.peer = new this.transport({
          url:endpoint.href, stream, videoCodec, videoBitrate:1500,
          audioCodec:'opus/48000', audioBitrate:32, audioVoice:true,
          onConnected:() => this.connected(session),
          onError:() => {
            if (this.session !== session) return;
            session.live = false;
            session.connection++;
            clearInterval(session.heartbeat);
            this.onChange('reconnecting');
          }
        });
      } catch (error) {
        if (this.session !== session) return;
        await this.stop();
        throw error;
      }
    }

    register(session, connected) {
      const task = this.service.register(this.sourceId,session.label,connected).then(result => {
        session.registered = true;
        return result;
      });
      session.registration = task;
      return task;
    }

    async connected(session) {
      if (this.session !== session) return;
      const current = ++session.connection;
      clearInterval(session.heartbeat);
      try {
        await this.register(session,true);
        if (this.session !== session || current !== session.connection) return;
        session.live = true;
        this.onChange('live');
        this.keepAwake();
        session.heartbeat = setInterval(() => this.renew(session),5000);
      } catch {
        if (this.session === session && current === session.connection) this.onChange('registration-error');
      }
    }

    async renew(session) {
      if (this.session !== session || !session.live || session.renewing) return;
      session.renewing = true;
      try {
        await this.service.heartbeat(this.sourceId);
      } catch (error) {
        // Only a missing entry needs registering again. Never retry an ownership error.
        if (error.status === 404 && this.session === session && session.live) {
          await this.register(session,true).catch(()=>{});
        }
      } finally { session.renewing = false; }
    }

    async keepAwake() {
      const session = this.session;
      if (!session?.live || document.hidden || !navigator.wakeLock || session.waking ||
          (session.lock && !session.lock.released)) return;
      session.waking = true;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (this.session === session) session.lock = lock;
        else await lock.release();
      } catch { /* The browser can deny a screen lock. */ }
      finally { session.waking = false; }
    }

    stop({leaving = false} = {}) {
      const session = this.session;
      if (!session) return this.closing || Promise.resolve();
      this.session = null;
      clearInterval(session.heartbeat);
      session.peer?.close();
      session.stream?.getTracks().forEach(track => track.stop());
      session.lock?.release().catch(()=>{});
      // Close physical devices before doing network I/O. Do not let a late
      // registration leave a ghost camera or disconnect the next publication.
      this.closing = (async () => {
        if (!leaving || !session.registered) await session.registration?.catch(()=>{});
        if (session.registered) await this.service.disconnect(this.sourceId,leaving).catch(()=>{});
      })().finally(() => {this.closing = null;});
      return this.closing;
    }
  }

  window.CameraPublisher = CameraPublisher;
})();
