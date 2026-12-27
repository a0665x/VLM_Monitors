/* Visible players use native WebRTC first. HLS is opt-in or an explicit fallback. */
(() => {
  'use strict';
  function mount(video, source, options = {}) {
    const urls = cameraService.playback(source);
    const preferred = options.mode === 'hls' ? 'HLS' : 'WebRTC';
    let reader, hls, timeout, watchdog, closed = false, epoch = 0, protocol = '';
    let lastProgress = 0, lastTime = -1, failures = 0;
    const feedback = document.createElement('span');
    feedback.className = 'stream-feedback';
    feedback.setAttribute('role','status');
    const transport = document.createElement('span');
    transport.className = 'stream-protocol';
    video.after(feedback, transport);
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.controls = options.controls !== false;
    video.title = i18n.sourceLabel(source);

    function status(key) {
      feedback.hidden = !key;
      if (key) i18n.text(feedback,key);
      options.onStatus?.(protocol, key);
    }
    function reset() {
      ++epoch;
      clearTimeout(timeout);
      clearInterval(watchdog);
      reader?.close();
      reader = null;
      hls?.destroy();
      hls = null;
      video.onplaying = video.onerror = null;
      video.pause();
      video.srcObject = null;
      video.removeAttribute('src');
      video.load();
    }
    function offline() {
      if (closed) return;
      reset();
      transport.hidden = true;
      status('Reconnecting camera…');
    }
    function online() {
      failures = 0;
      start(preferred);
    }
    function start(mode) {
      if (closed) return;
      if (!navigator.onLine) return offline();
      reset();
      const generation = epoch;
      protocol = mode;
      transport.textContent = mode;
      transport.hidden = true;
      const valid = () => generation === epoch && !closed;
      const retry = () => {
        if (!valid()) return;
        if (!navigator.onLine) return offline();
        reset();
        transport.hidden = true;
        failures++;
        const fallback = mode === 'WebRTC' && failures >= 2;
        status(fallback ? 'Trying HLS compatibility…' : 'Reconnecting camera…');
        timeout = setTimeout(() => start(fallback ? 'HLS' : mode), Math.min(5000, failures*750));
      };
      const play = () => video.play().catch(error => {
        if (valid() && error.name === 'NotAllowedError') status('Tap play to watch');
      });
      status('Connecting camera…');
      lastProgress = Date.now();
      lastTime = -1;
      video.onplaying = () => {
        if (!valid()) return;
        failures = 0;
        lastProgress = Date.now();
        transport.hidden = false;
        status('');
      };
      video.onerror = () => {
        if (mode === 'HLS') console.warn('HLS playback failure', hls ? 'MSE' : 'native', video.error?.code || 0);
        retry();
      };
      watchdog = setInterval(() => {
        if (document.hidden || (video.paused && video.readyState >= 2)) {
          lastProgress = Date.now();
          return;
        }
        if (video.readyState >= 2 && video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          lastProgress = Date.now();
        } else if (Date.now() - lastProgress > 8000) retry();
      }, 1000);
      if (mode === 'WebRTC' && window.RTCPeerConnection) {
        reader = new WhepReader();
        reader.start(urls.whep, stream => {
          if (!valid()) return;
          video.srcObject = stream;
          play();
        }, retry).catch(retry);
      } else if (mode === 'WebRTC') {
        start('HLS');
      } else if (window.Hls?.isSupported() && window.MediaSource) {
        hls = new Hls({lowLatencyMode:false, backBufferLength:10, maxBufferLength:15});
        hls.on(Hls.Events.MANIFEST_PARSED, play);
        hls.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) { console.warn('HLS playback failure', e.type, e.details); retry(); } });
        hls.loadSource(urls.hls);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = urls.hls;
        play();
      } else {
        clearInterval(watchdog);
        status('This browser cannot play this stream.');
      }
    }
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    start(preferred);
    return () => {
      closed = true;
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      reset();
      feedback.remove();
      transport.remove();
    };
  }
  window.livePlayer = {mount};
})();
