#!/usr/bin/env python3
"""Manage an agent key interactively, or expose authorized operations over MCP stdio."""
import argparse
import asyncio
from getpass import getpass
import json
import os
from pathlib import Path
import re
import stat
import tempfile
from urllib.parse import urlsplit

import httpx

DEFAULT_KEY = Path.home() / '.config/vlm-monitor/agent.key'
SPEC = Path(__file__).resolve().parents[1] / 'spec/openapi-v1.json'
SUFFIX = {'video/mp4': '.mp4', 'video/webm': '.webm', 'image/jpeg': '.jpg', 'application/json': '.json'}


def origin():
    value = os.environ.get('VLM_MONITOR_URL', 'http://127.0.0.1:15050').rstrip('/')
    url = urlsplit(value)
    local = url.hostname in ('localhost', '127.0.0.1', '::1')
    if (not url.hostname or url.username is not None or url.path or url.fragment or url.query
            or (url.scheme != 'https' and not (url.scheme == 'http' and local))
            or any(c.isspace() or c == '\\' for c in value)):
        raise ValueError('Set VLM_MONITOR_URL to an HTTPS origin or a loopback HTTP origin.')
    return value


def verify(response):
    if not response.is_success:
        message = response.reason_phrase
        if response.headers.get('content-type', '').startswith('application/json'):
            details = response.json()
            message = details.get('error') or details.get('message') or message
        raise ValueError(f'HTTP {response.status_code} {message}')


def manage(client, args, path):
    """Use a separate interactive browser-equivalent session. Never pass passwords to the agent."""
    def post(route, data):
        csrf = client.get('/auth/status').json()['csrf']
        response = client.post(route, headers={'X-CSRF-Token': csrf}, json=data)
        verify(response)
        return response.json()

    post('/auth/login', dict(email=input('Admin email: '), password=getpass('Password: ')))
    try:
        if args.action == 'list':
            response = client.get('/api/agent/keys')
            verify(response)
            result = response.json()
        elif args.action == 'revoke':
            result = post('/api/agent/keys/revoke', dict(id=args.id))
        else:
            path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as out:
                result = None
                try:
                    result = post('/api/agent/keys', dict(name=args.name, scopes=args.scopes,
                                                          ttl_seconds=args.ttl))
                    out.write(result.pop('token') + '\n')
                    out.flush()
                    os.fsync(out.fileno())
                except Exception:
                    path.unlink(missing_ok=True)
                    if result:
                        post('/api/agent/keys/revoke', dict(id=result['id']))
                    raise
            result['file'] = str(path)
        print(json.dumps(result, indent=2))
    finally:
        post('/auth/logout', {})


def tools_for(allowed):
    """Read local descriptors only. The remote service can narrow but never add tools."""
    for path, entry in json.loads(SPEC.read_text())['paths'].items():
        for method, op in entry.items():
            if not isinstance(op, dict) or not op.get('x-agent-scope') or op['operationId'] not in allowed:
                continue
            if method == 'post':
                schema = op['requestBody']['content']['application/json']['schema']
            else:
                params = op.get('parameters', [])
                schema = dict(type='object', additionalProperties=False,
                              properties={p['name']: p['schema'] for p in params},
                              required=[p['name'] for p in params if p['required']])
            yield op['operationId'], (op, method, path, schema)


def download(client, path, params, content_types):
    directory = Path(os.environ.get('VLM_DOWNLOAD_DIR', '~/Downloads/VLM-Monitor')).expanduser()
    with client.stream('GET', path, params=params) as response:
        if not response.is_success:
            response.read()
            verify(response)
        mime = response.headers.get('content-type', '').split(';')[0]
        if mime not in content_types or response.status_code != 200:
            raise ValueError('Unexpected download format or partial response')
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        out = tempfile.NamedTemporaryFile(dir=directory, prefix='monitor-', suffix=SUFFIX[mime], delete=False)
        try:
            with out:
                for chunk in response.iter_bytes(chunk_size=65536):
                    out.write(chunk)
                size = out.tell()
                if not size:
                    raise ValueError('Empty download')
            return dict(file=out.name, bytes=size, content_type=mime)
        except BaseException:
            Path(out.name).unlink(missing_ok=True)
            raise


def execute(client, spec, args):
    from jsonschema import Draft202012Validator
    op, method, path, schema = spec
    error = next(Draft202012Validator(schema).iter_errors(args), None)
    if error:
        raise ValueError(f'Invalid arguments at {list(error.path)} ({error.validator})')
    if method == 'post':
        response = client.post(path, json=args)
    else:
        params = dict(args)
        for p in op.get('parameters', []):
            if p['in'] == 'path':
                ident = str(params.pop(p['name']))
                if not re.fullmatch('[A-Za-z0-9_-]+', ident):
                    raise ValueError('Invalid resource ID')
                path = path.replace('{' + p['name'] + '}', ident)
        if op.get('x-agent-download'):
            return download(client, path, params, op['x-agent-download'])
        response = client.get(path, params=params)
    verify(response)
    return response.json()


async def serve(client, path):
    from mcp import types
    from mcp.server import Server
    from mcp.server.stdio import stdio_server

    if path.stat().st_mode & (stat.S_IRWXG | stat.S_IRWXO):
        raise ValueError('Key file must be accessible only to its owner (chmod 600).')
    key = path.read_text().strip()
    if not re.fullmatch('vlm_[A-Za-z0-9_-]{43}', key):
        raise ValueError('Invalid agent key file')
    client.headers['Authorization'] = 'Bearer ' + key
    response = client.get('/api/agent/capabilities')
    verify(response)
    allowed = dict(tools_for(response.json()['operations']))
    server = Server('vlm-monitor')

    @server.list_tools()
    async def list_tools():
        return [types.Tool(name=name, description=op['summary'], inputSchema=schema)
                for name, (op, _, _, schema) in allowed.items()]

    @server.call_tool()
    async def call_tool(name, arguments):
        if name not in allowed:
            raise ValueError('Unknown or unauthorized tool')
        data = await asyncio.to_thread(execute, client, allowed[name], arguments)
        return [types.TextContent(type='text', text=json.dumps(data, ensure_ascii=False))]

    async with stdio_server() as (reader, writer):
        await server.run(reader, writer, server.create_initialization_options())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    create = sub.add_parser('create')
    create.add_argument('name')
    create.add_argument('--scopes', nargs='+', default=['read'])
    create.add_argument('--ttl', type=int, default=86400)
    sub.add_parser('list')
    sub.add_parser('revoke').add_argument('id')
    sub.add_parser('stdio')
    args = parser.parse_args()
    path = Path(os.environ.get('VLM_AGENT_TOKEN_FILE', DEFAULT_KEY)).expanduser()
    try:
        with httpx.Client(base_url=origin(), timeout=45, follow_redirects=False, trust_env=False) as client:
            if args.action == 'stdio':
                asyncio.run(serve(client, path))
            else:
                manage(client, args, path)
    except (ValueError, OSError, httpx.HTTPError) as exc:
        parser.exit(1, f'Monitor: {exc}\n')


if __name__ == '__main__':
    main()
