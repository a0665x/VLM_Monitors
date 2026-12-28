"""Same-origin media gateway. Authentication lives in the app request guard."""
import logging
import re
from urllib import request as urllib_request, error as urllib_error

import httpx
from flask import Blueprint, Response, jsonify, request

from services.client_network import hls_port, rewrite_location

logger = logging.getLogger(__name__)
media = Blueprint('media', __name__)


@media.route('/proxy/webrtc/<path:resource>', methods=['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'])
def proxy_webrtc(resource):
    # Fixed loopback upstream; forward signaling/embedded player assets only.
    if not re.fullmatch(r'[a-zA-Z0-9_./-]+', resource) or '..' in resource:
        return jsonify(error='Invalid WebRTC path'), 400
    if request.content_length and request.content_length > 1024 * 1024:
        return jsonify(error='Signaling request too large'), 413
    headers = {name: request.headers[name] for name in ['Content-Type', 'If-Match'] if name in request.headers}
    url = 'http://127.0.0.1:18889/' + resource
    if request.query_string:
        url += '?' + request.query_string.decode('ascii')
    try:
        upstream = httpx.request(request.method, url, content=request.get_data(), headers=headers,
                                 timeout=10, follow_redirects=False, trust_env=False)
        output = {key: value for key, value in upstream.headers.items()
                  if key.lower() in {'content-type', 'etag', 'accept-patch', 'link', 'allow'}}
        if 'location' in upstream.headers:
            output['Location'] = rewrite_location(upstream.headers['location'])
        output['Cache-Control'] = 'no-store'
        if request.method == 'DELETE' and upstream.status_code == 404 and re.fullmatch(
                r'[a-z0-9_-]+/(?:whep|whip)/[0-9a-f-]{36}', resource):
            # A publisher stopping first may already have closed the ICE session.
            return Response(status=204, headers=output)
        return Response(upstream.content, status=upstream.status_code, headers=output)
    except (httpx.HTTPError, ValueError):
        return jsonify(error='WebRTC service unavailable'), 502


@media.route('/proxy/hls/<path:resource>')
def proxy_hls(resource: str):
    """Proxy MediaMTX HLS assets through the UI origin for remote HTTPS clients."""
    if not re.fullmatch(r'[a-zA-Z0-9_./-]+',resource) or '..' in resource:
        return jsonify(error='Invalid HLS path'),400
    upstream = f"http://127.0.0.1:{hls_port()}/{resource.lstrip('/')}"
    if request.query_string:
        upstream += "?" + request.query_string.decode("ascii")
    upstream_headers = {}
    if request.headers.get("Range"):
        upstream_headers["Range"] = request.headers["Range"]
    upstream_request = urllib_request.Request(upstream, headers=upstream_headers)
    try:
        with urllib_request.urlopen(upstream_request, timeout=5) as resp:
            content = resp.read()
            content_type = resp.headers.get("Content-Type", "application/octet-stream")
            return Response(
                content,
                status=resp.status,
                content_type=content_type,
                headers={
                    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
                    **{key: resp.headers[key] for key in ("Content-Range", "Accept-Ranges") if key in resp.headers},
                },
            )
    except urllib_error.HTTPError as exc:
        return Response(exc.read(), status=exc.code, content_type=exc.headers.get("Content-Type", "text/plain"))
    except Exception as exc:
        logger.error("HLS proxy error for %s: %s", resource, exc)
        return jsonify(error='HLS service unavailable'), 502
