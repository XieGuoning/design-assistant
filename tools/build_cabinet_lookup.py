# SPDX-License-Identifier: MIT
"""Build the offline lookup from the 2027 cabinet price tables."""
import json
import re
from pathlib import Path

import fitz
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data/nobilia/2027'
OUT = ROOT / 'web/nobilia/lookup'
MANIFEST = json.loads((DATA / 'manifest.json').read_text())


def page_items(page):
    lines = []
    for block in page.get_text('dict', flags=0)['blocks']:
        for line in block.get('lines', []):
            spans = [s for s in line['spans'] if s['text'].strip()]
            if spans:
                x, y = spans[0]['bbox'][:2]
                lines.append((x, y, ''.join(s['text'] for s in spans).strip(), 'Bold' in spans[0]['font']))
    orders = [l for l in lines if re.fullmatch(r'\d{5}', l[2]) and 320 < l[0] < 375]
    groups = []
    for ox, y, order, _ in sorted(orders, key=lambda l:l[1]):
        row = sorted(l for l in lines if abs(l[1]-y)<2 and l[0]>ox)
        prices = ' '.join(l[2] for l in row if '\x03' in l[2]).replace('\x03',' ').split()
        if not prices or not all(re.fullmatch(r'[\d.]+|[—–-]', p) for p in prices):
            continue
        codes = sorted(l for l in lines if abs(l[1]-y)<2 and ox-110 < l[0] < ox-5 and l[3])
        if not codes:
            continue
        names = [l for l in lines if abs(l[1]-y)<2 and l[3] and ox-233 < l[0] < ox-205]
        if names:
            groups.append(dict(y=y, x=names[0][0], rows=[]))
        if groups:
            groups[-1]['rows'].append([' '.join(l[2] for l in codes), order, prices])
    result = []
    for i,g in enumerate(groups):
        end = groups[i+1]['y']-2 if i+1<len(groups) else page.rect.height-30
        desc = sorted((l for l in lines if abs(l[0]-g['x'])<4 and g['y']-2<=l[1]<end), key=lambda l:l[1])
        name, config = [], []
        for _,_,line,bold in desc:
            (name if bold and not config else config).append(line)
        result.append([' '.join(name),' '.join(config),[round(g['x']-96), round(g['y']-4), 94, max(8,round(end-g['y']))],g['rows']])
    return result


def main():
    pages = []
    images = OUT/'pages'
    images.mkdir(parents=True,exist_ok=True)
    for doc in MANIFEST['documents']:
        with fitz.open(ROOT/doc['pdf']) as pdf:
            for info,page in zip(doc['pages'],pdf):
                items = page_items(page)
                if not items:
                    continue
                num = info['manual_page']
                pix = page.get_pixmap(matrix=fitz.Matrix(1.65,1.65),alpha=False)
                Image.frombytes('RGB',(pix.width,pix.height),pix.samples).save(images/f'{num}.webp',quality=84)
                pages.append([num,doc['filename'],info['page'],round(page.rect.width),round(page.rect.height),items])
    (OUT/'catalog.js').write_text('const catalog = '+json.dumps(pages,ensure_ascii=False,separators=(',',':'))+';\n')
    print(len(pages),'pages,',sum(len(g[3]) for p in pages for g in p[5]),'rows')


if __name__ == '__main__':
    main()
