"""Loopback server shared by the standalone CRT demos and capture labs."""
import argparse
import base64
import datetime
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
LABS = ROOT / 'experiments'
PORTS = {'spatial': 8765, 'temporal': 8766, 'reader': 8767, 'motion': 8768,
         'color': 8769, 'cabinet': 8771, 'studio': 8770}
STATIC = ('experiments', 'docs', 'lib', 'apps/afterlight-arcade', 'apps/phase-break')


def fingerprints(lab):
    files = [*lab.glob('*.mjs'), *(ROOT / 'lib/crt').rglob('*.mjs'),
             LABS / 'spatial-lab/model.mjs', LABS / 'spatial-lab/gpu.mjs']
    if lab.name == 'cabinet-lab':
        files.extend([lab / 'build.py', *lab.glob('profiles/*.json'), *lab.glob('looks/*.json')])
        for name in ('color-lab', 'signal-lab', 'motion-lab', 'ui'):
            files.extend((LABS / name).glob('*.mjs'))
    return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(files)}


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def translate_path(self, path):
        # Keep the two early labs' short URLs and their absolute /lib imports.
        root = ROOT if unquote(urlsplit(path).path).startswith('/lib/') else self.server.root
        self.directory = str(root)
        return super().translate_path(path)

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if not any(path.is_relative_to(ROOT / folder) for folder in STATIC):
            self.send_error(404)
            return None
        return super().send_head()

    def do_POST(self):
        model = self.server.model
        if self.path != '/api/results' or model in ('reader', 'studio'):
            self.send_error(404)
            return
        short = model in ('spatial', 'temporal')
        origins = {f'http://{host}:{self.server.server_port}' for host in ('localhost', '127.0.0.1')}
        if short:
            origins.add(None)
        if self.headers.get('Origin') not in origins:
            self.send_error(403)
            return
        try:
            n = int(self.headers.get('Content-Length', '0'))
            if not 0 < n < (1_000_000 if short else 8_000_000):
                self.send_error(413 if short else 400)
                return
            data = json.loads(self.rfile.read(n))
            kind = 'run' if short else data.get('kind')
            if data.get('model') != model + '-0.1' or (not short and kind not in ('validation', 'capture')):
                raise ValueError('Unknown result')
            png = None
            if not short and 'image' in data:
                value = data.pop('image')
                if not value.startswith('data:image/png;base64,'):
                    raise ValueError('Expected PNG')
                png = base64.b64decode(value.split(',', 1)[1], validate=True)
                if not png.startswith(b'\x89PNG\r\n\x1a\n'):
                    raise ValueError('Invalid PNG')
        except (ValueError, TypeError, AttributeError):
            self.send_error(400)
            return
        lab = LABS / (model + '-lab')
        stamp = datetime.datetime.now(datetime.timezone.utc)
        path = lab / 'results' / (kind + stamp.strftime('-%Y%m%dT%H%M%S%fZ.json'))
        path.parent.mkdir(exist_ok=True)
        if not short:
            data.update(saved=stamp.isoformat(), sourceSha256=fingerprints(lab))
        result = {'path': str(path.relative_to(self.server.root))}
        if png:
            path.with_suffix('.png').write_bytes(png)
            result['image'] = data['image'] = str(path.with_suffix('.png').relative_to(ROOT))
        path.write_text(json.dumps(data, indent=2) + '\n')
        body = json.dumps(result).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def serve(model='studio'):
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=PORTS[model])
    server = ThreadingHTTPServer(('127.0.0.1', parser.parse_args().port), Handler)
    server.model = model
    server.root = {'spatial': LABS / 'spatial-lab', 'temporal': LABS}.get(model, ROOT)
    index = {'studio': 'cabinet-lab', 'reader': 'reader'}.get(model, model + '-lab')
    path = (LABS / index).relative_to(server.root)
    print(f'Afterlight · http://127.0.0.1:{server.server_port}/' + (f'{path}/' if path.parts else ''), flush=True)
    server.serve_forever()


if __name__ == '__main__':
    serve()
