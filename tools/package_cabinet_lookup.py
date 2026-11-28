"""Bundle the cabinet lookup and its page images as one offline HTML file."""
import argparse
import base64
import json
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / 'web/nobilia/lookup'


def package(output):
    html = (SOURCE / 'index.html').read_text(encoding='utf-8')
    images = {
        p.stem: 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode('ascii')
        for p in sorted((SOURCE / 'pages').glob('*.webp'))
    }
    for name in ('catalog', 'terms', 'lookup'):
        script = (SOURCE / f'{name}.js').read_text(encoding='utf-8')
        if name == 'lookup':
            script = 'globalThis.embeddedPages=' + json.dumps(images) + ';\n' + script
        script = script.replace('</script', '<\\/script')
        html = html.replace(f'<script src="{name}.js"></script>', f'<script>{script}</script>')
    output.write_text(html, encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    package(parser.parse_args().output)
