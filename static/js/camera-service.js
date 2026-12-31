/* Browser adapter for the same authenticated v1 contract usable by a native client. */
(() => {
  'use strict';
  async function request(path, data, keepalive = false) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const options = data === undefined ? {cache: 'no-store'} : {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
      };
      const response = await fetch(path, {...options, keepalive, signal: controller.signal});
      const result = await response.json();
      if (!response.ok || result.success === false) {
        const error = new Error(result.error || result.message || 'Cannot connect to host.');
        error.status = response.status;
        throw error;
      }
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  function playback(source) {
    const path = encodeURIComponent(source.path || (source.id === 'agx-local' ? 'camera' : source.id));
    return source.playback || {
      whep: '/proxy/webrtc/' + path + '/whep',
      hls: '/proxy/hls/' + path + '/index.m3u8'
    };
  }

  const session = () => request('/api/v1/session');
  const cameras = () => request('/api/v1/cameras');
  const select = source_id => request('/api/v1/sources/select', {source_id});
  const register = (source_id, label, media_connected=false) =>
    request('/api/v1/sources/register', {source_id, label, media_connected});
  const heartbeat = source_id => request('/api/v1/sources/heartbeat', {source_id});
  const disconnect = (source_id, leaving = false) => request('/api/v1/sources/disconnect', {source_id}, leaving);
  window.cameraService = {session, cameras, playback, select, register, heartbeat, disconnect, request};
})();
