"""Download the pictures the importer asked for and shrink them. Usage: python3 tools/pictures.py <export folder>"""
import json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from PIL import Image
SRC, OUT = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/public/img/w'; os.makedirs(OUT, exist_ok=True)
def one(job):
    out, width, url = job; p = f'{OUT}/{out}'
    if os.path.exists(p): return
    r = subprocess.run(['curl', '-sS', '--fail', '--retry', '3', url.replace('/revision/latest', f'/revision/latest/scale-to-width-down/{width}')], capture_output=True); time.sleep(.15)
    try:
        im = Image.open(BytesIO(r.stdout)); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P', 'PA') else 'RGB')
        if im.mode == 'RGBA' and (bb := im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox()): im = im.crop(bb)   # no empty edges, so cars stand on the floor
        if im.width > width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(p, 'WEBP', quality=78, method=6)
    except Exception as e: return f'{out}: {e} {r.stderr[:80]}'
with ThreadPoolExecutor(4) as ex: bad = [x for x in ex.map(one, json.load(open(SRC + '/wanted.json')).values()) if x]
print('failed', bad)
