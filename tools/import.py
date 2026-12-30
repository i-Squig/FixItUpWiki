"""Turn a Fandom export into this wiki's seed files.
Usage: python3 tools/import.py <export folder with content.json, images.json, maps.json>"""
import json, os, re, sys, unicodedata
SRC, HERE = sys.argv[1], os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = HERE + '/public/seed'; os.makedirs(OUT, exist_ok=True)
C = json.load(open(SRC + '/content.json')); I = json.load(open(SRC + '/images.json')); M = json.load(open(SRC + '/maps.json'))
T = lambda t: C[t]['text']
day = lambda t: C[t]['ts'][:10]
norm = lambda s: re.sub(r'\W', '', s).lower()
def slugify(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
pics, problems = {}, []          # file name -> (output name, width)
def pic(name, width=640):
    if norm(name).startswith('wip'): return ''   # Fandom's placeholder, not a picture of the car
    name = re.sub(r'\s+', ' ', name.replace('_', ' ')).strip(); name = name[:1].upper() + name[1:]
    if name not in I:
        near = [k for k in I if norm(k) == norm(name)]
        if not near: problems.append('no picture: ' + name); return ''
        name = near[0]
    out = slugify(name.rsplit('.', 1)[0].replace('+', '-plus')) + '.webp'
    clash = [k for k, v in pics.items() if v[0] == out and k != name]
    if clash: out = out[:-5] + '-' + slugify(name.rsplit('.', 1)[1]) + '.webp'
    pics[name] = (out, max(width, pics.get(name, ('', 0))[1])); return '/img/w/' + out
def f(b, k):
    m = re.search(r'\|\s*' + re.escape(k) + r'\s*=[ \t]*([^\n]*)', b); return m[1].strip() if m else ''
def num(s):
    m = re.search(r'-?\d[\d,]*\.?\d*', s or ''); return float(m[0].replace(',', '')) if m else None
def intish(x): return int(x) if x is not None and x == int(x) else x
plain = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', re.sub(r'\[\[File:Robux.*?\]\]', 'R$', s))).strip()

# ---- cars ----
rows = T('Cars').split('{{V-Entry')[1:]
cars, by = [], {}
for b in rows:
    name = f(b, 'name'); price = plain(f(b, 'price_display')).replace('–', '-'); key = f(b, 'price').lower(); spawn = plain(f(b, 'spawn_display'))
    was = re.search(r'\((?:was) (.*?)\)', price, re.I); was = was[1].replace('Exclusive%', 'Exclusive').replace('R$ ', '') + (' Robux' if 'R$' in was[1] else '') if was else ''
    status = ('staff' if re.search(r'admin|moderator', price, re.I) else 'offsale' if re.search(r'offsale|^N/A', price, re.I) else 'auction' if 'Auction' in price
              else 'gold' if 'Gold' in price else 'spin' if 'Spin' in price else 'event' if 'Event' in price else 'junkyard' if '€' in price else 'unknown')
    now = re.sub(r'\s*\(was.*', '', price, flags=re.I); nums = [intish(num(x)) for x in re.findall(r'€[\d,]+', now)]
    odds = re.search(r'1 in ([\d,]+)', spawn); sw = re.search(r'\(Was (.*?)\)', spawn, re.I)
    kmh = f(b, 'metricspeed'); mph = f(b, 'imperialspeed')
    car = dict(name=name, real=f(b, 'real'), image=pic(f(b, 'image')), topKmh=intish(num(kmh)), topMph=intish(num(mph)),
        spawnOdds=intish(num(odds[1])) if odds else None, spawnWas=sw[1] if sw else '', status=status,
        price='' if status in ('offsale', 'unknown') else now, priceMin=nums[0] if nums else None, priceMax=nums[-1] if nums else None, was=was,
        profit=num(f(b, 'profit')), isNew=f(b, 'new') == 'yes', country='', body='', value=None, tunes=[], fits=[], mods=[], gallery=[], about='',
        dates=dict(stats=day('Cars')))
    cars.append(car); by[norm(name)] = car
alias = {norm('Amster Javalin'): norm('Amster Javali'), norm('Fia-Te Estila 20T'): norm('Fia-Te Estilo 20T')}
def find(name, where):
    k = norm(name); k = alias.get(k, k)
    if k not in by: problems.append(f'{where}: no car called {name}'); return None
    return by[k]
for b in T('Car Values').split('{{CarValue')[1:]:
    c = find(f(b, 'CarName'), 'values')
    if c: c['value'] = dict(amount=intish(num(f(b, 'TradeValue'))), change=re.sub(r'[()]', '', f(b, 'TrendText')), trend=f(b, 'TrendType')); c['dates']['value'] = '2026-12-11'
for b in T('Car Tunes').split('{{CarTuneTabber')[1:]:
    c = find(f(b, 'CarName'), 'tunes')
    heads = dict(re.findall(r'\|\s*EngineHeader(\d)\s*=\s*(.*)', b)); parts = re.split(r'\|\s*Engine(\d)\s*=\s*', b)[1:]
    for n, t in zip(parts[::2], parts[1::2]):
        if 'CarTuneInside' not in t: continue
        g = lambda k: intish(num(f(t, k)))
        c['tunes'].append(dict(engine=heads.get(n, 'Engine').strip(), power=g('Power'), boost=g('Boost'), ignition=g('Ignition'), fuel=g('Fuel'), valve=g('Valve'), speed=g('Speed'), hp=g('Horsepower'), torque=g('Torque'), author=f(t, 'Author')))
        c['dates']['tunes'] = day('Car Tunes')
for b in re.split(r'\{\{CarFitment\s*\n', T('Fitment'))[1:]:
    c = find(f(b, 'CarName'), 'fitment'); parts = re.split(r'\|\s*(OEM\+|Slammed)\s*=\s*\n', b)[1:]
    for style, t in zip(parts[::2], parts[1::2]):
        if 'CarFitmentInside' not in t: continue
        g = lambda k: intish(num(f(t, k)))
        c['fits'].append(dict(style=style, image=pic(f(t, 'CarImage')) if f(t, 'CarImage') else '', rim=f(t, 'RimType'), fw=g('FrontRimWidth'), fd=g('FrontRimRadius'), ft=g('FrontTireSize'), rw=g('RearRimWidth'), rd=g('RearRimRadius'), rt=g('RearTireSize')))
        c['dates']['fits'] = day('Fitment')
x = T('Upgrades & Customization'); x = x[x.find('! Vehicle !!'):x.find('== 8. Notary')]
for row in re.split(r'^\|-\s*$', x, flags=re.M)[1:]:
    cells = [q.strip() for q in re.split(r'\|\||\n\|', '\n' + row.strip().rstrip('}').rstrip('|')) if q.strip()]
    if len(cells) < 3: problems.append('mods row: ' + row[:60]); continue
    c = find(cells[0], 'mods'); br = lambda s: [q.strip() for q in re.split(r'<br\s*/?>', re.sub(r'\n(?!€).*', '', s).replace('\n', '<br>')) if q.strip()]
    a, p = br(cells[1]), br(cells[2])
    if len(a) != len(p): problems.append(f'mods count differs: {cells[0]} {len(a)}/{len(p)}'); continue
    c['mods'] = [dict(name=q, price=intish(num(r))) for q, r in zip(a, p)]; c['dates']['mods'] = day('Upgrades & Customization')

# ---- wikitext to markdown ----
LINKS = {'carvalues': '/cars?sort=value', 'cartunes': '/cars?tunes=1', 'fitment': '/cars', 'maps': '/map', 'map': '/map', 'eventsupdates': '/updates', 'codes': '/codes', 'repairguides': '/repair',
         'cars': '/cars', 'upgradescustomization': '/guides', 'tiresandwheels': '/rims', 'paintshop': '/guides/paint-and-tint'}
SECT = [('paint', 'paint-and-tint'), ('engines', 'engines-and-spare-parts'), ('gearbox', 'engines-and-spare-parts'), ('air_intake', 'air-intakes'), ('autocustom', 'body-mods'), ('notary', 'license-plates'),
        ('dynotune', 'dynotune'), ('pitwheels', 'wheels-and-tires'), ('underglow', 'underglow'), ('brake', 'brakes'), ('garage', 'garages'), ('gamepass', 'gamepasses'), ('generic', 'engines-and-spare-parts')]
def href(page):
    base, _, sec = page.partition('#'); k = norm(base.replace('_', ' ').replace('%26', '&'))
    if k in by: return '/cars/' + slugify(by[k]['name'])
    if k == 'carvalues' and norm(sec.replace('_', ' ')) in by: return '/cars/' + slugify(by[norm(sec.replace('_', ' '))]['name'])
    if k == 'upgradescustomization':
        for w, s in SECT:
            if w in sec.lower().replace(' ', '_'): return '/guides/' + s
    if k in LINKS: return LINKS[k]
def wl(m):
    p, _, t = m[1].partition('|'); h = href(p); t = (t or p).strip(); return f'[{t}]({h})' if h else t
def el(m):
    u, _, t = m[1].partition(' '); t = t.strip() or u
    if 'fix-it-up.fandom.com/wiki/' in u: h = href(u.split('/wiki/')[1]); return f'[{t}]({h})' if h else t
    return f'[{t}]({u})'
def md(s):
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S); s = re.sub(r'<ref.*?(/>|</ref>)', '', s, flags=re.S); s = re.sub(r'<gallery.*?</gallery>', '', s, flags=re.S)
    s = re.sub(r'\{\|.*?\n\s*\|\}', '', s, flags=re.S)
    while re.search(r'\{\{[^{}]*\}\}', s): s = re.sub(r'\{\{[^{}]*\}\}', '', s)
    s = re.sub(r'\[\[(File|Category|Image):[^\[\]]*(\[\[[^\]]*\]\][^\[\]]*)*\]\]', '', s); s = re.sub(r'__\w+__', '', s)
    s = re.sub(r'^ *\*+\s*', '- ', s, flags=re.M)
    s = re.sub(r'\[\[(.*?)\]\]', wl, s); s = re.sub(r'\[(https?://[^\]]+)\]', el, s)
    s = re.sub(r"'{5}(.*?)'{5}", r'**\1**', s); s = re.sub(r"'''(.*?)'''", r'**\1**', s); s = re.sub(r"''(.*?)''", r'*\1*', s); s = re.sub(r"'{2,}", '', s)
    s = re.sub(r'⏣\s*([\d,]+)', r'\1 Robux', s); s = re.sub(r'<br\s*/?>', '\n', s); s = re.sub(r'</?[a-zA-Z][^>]*>', '', s)
    s = re.sub(r'^\s*(={2,5})\s*(.*?)\s*=+\s*$', lambda m: '\n' + '#' * len(m[1]) + ' ' + re.sub(r'\*', '', m[2]) + '\n', s, flags=re.M)
    s = re.sub(r'^#\s*(?=[^#\s])', '1. ', s, flags=re.M) if '\n# ' in s else s
    s = re.sub(r'^-{4,}\s*$', '', s, flags=re.M); s = re.sub(r'^- *$', '', s, flags=re.M); s = re.sub(r'^[ \t]+', '', s, flags=re.M)
    return re.sub(r'\n{3,}', '\n\n', s).strip()
DROP = re.compile(r'^(gallery|references|available modifications|autocustoms? modifications)$', re.I)
OLDPAGE = {}
for t in C:
    if t.startswith('Auidy '): OLDPAGE[norm('Avyra ' + t[6:])] = t
    if t.startswith('BNV '): OLDPAGE[norm('Vemca ' + t[4:])] = t
OLDPAGE[norm('Vemca K3 E')] = 'Vemca K3'; OLDPAGE[norm('Vemca K5 E')] = 'BNV K5 e60'   # same real cars, renamed since
for c in cars:
    page = next((t for t in C if C[t]['ns'] == 0 and norm(t) == norm(c['name'])), None); old = OLDPAGE.get(norm(c['name']))
    if (not page or len(T(page)) < 300) and old and len(T(old)) >= 300: page = old
    if not page and old and len(T(old)) >= 300: page = old
    if not page: continue
    s = T(page); cats = re.findall(r'\[\[Category:(.*?)[\]|]', s)
    c['country'] = next((k for k in cats if k in ('Germany', 'Japan', 'Italy', 'France', 'Spain', 'Sweden', 'Brazil', 'United States', 'USA', 'America', 'United Kingdom', 'UK', 'South Korea', 'Korea', 'Czech Republic', 'Romania')), '')
    c['body'] = next((k for k in cats if k in ('Sedan', 'Coupe', 'Hatchback', 'SUV', 'Wagon', 'Station Wagon', 'Truck', 'Van', 'Convertible', 'Supercar', 'Hypercar', 'Pickup', 'Roadster', 'Kart')), '')
    raw = s
    if page == old: s = s.replace('Auidy', 'Avyra').replace('BNV', 'Vemca')
    out = []
    for sec in re.split(r'\n(?=## )', '\n' + md(s)):
        sec = sec.strip(); h = re.match(r'##+ (.*)', sec); body = re.sub(r'^##+ .*\n?', '', sec).strip()
        if h and DROP.match(h[1].strip()): continue
        body = re.sub(r'^#+ .*' + re.escape(c['name'].split()[-1]) + r'.*$', '', body, flags=re.M).strip()
        body = '\n'.join(l for l in body.split('\n') if 'eal-life counterpart' not in l and norm(l) != norm(page.replace('Auidy', 'Avyra').replace('BNV', 'Vemca')))
        body = re.sub(r'^(- )?\(?to be filled out\.?\)?\s*$', '', body, flags=re.I | re.M)
        if not body.strip(): continue
        out.append(body if (not h or h[1].strip() == 'Overview') else f'## {h[1].strip()}\n{body}')
    about = re.sub(r'\*{3}([.,])\*{1,3}|\*([.,])\*{3}(?!\w)', lambda m: '**' + (m[1] or m[2]), '\n\n'.join(out)).replace('***,**', '*,')
    if len(about) > 80: c['about'] = about; c['dates']['about'] = day(page)
    g = re.search(r'<gallery.*?>(.*?)</gallery>', raw, re.S)
    for line in (g[1].strip().split('\n') if g else [])[:8]:
        fn, _, cap = line.strip().partition('|'); fn = re.sub(r'^(File|Image):', '', fn.strip())
        if not fn or re.search(r'real', fn + cap, re.I) or len(c['gallery']) >= 4: continue
        p = pic(fn)
        if p and p != c['image']: c['gallery'].append(dict(image=p, caption=md(cap)))

def entry(kind, slug, title, data): return dict(kind=kind, slug=slug, title=title, data=data)
seed = {'car': [entry('car', slugify(c['name']), c['name'], c) for c in cars]}

# ---- guides ----
seed['page'] = []
for fn in sorted(os.listdir(HERE + '/tools/guides')):
    head, body = open(HERE + '/tools/guides/' + fn).read().split('\n---\n', 1); h = dict(l.split(': ', 1) for l in head.split('\n'))
    body = re.sub(r'!\[(.*?)\]\((?!/)(.*?)\)', lambda m: (lambda p: f'![{m[1]}]({p})' if p else '')(pic(m[2], 800)), body)
    seed['page'].append(entry('page', fn[:-3], h['title'], dict(group=h['group'], image=pic(h['image'], 1000) if 'image' in h else '', body=body.strip(), date=day('Upgrades & Customization'))))
steps = []
for m in re.finditer(r'=== \d+\. (.*?) ===(.*?)(?=\n=== |\Z)', re.sub(r'<!--.*?-->', '', T('Repair Guides'), flags=re.S), re.S):
    im = re.search(r'\[\[File:(.*?)[|\]]', m[2]); txt = md(re.sub(r'^\{\|.*$|^\|.*$|^style=.*$', '', m[2], flags=re.M))
    steps.append(f'## {len(steps)+1}. {m[1]}\n{txt}' + (f'\n\n![{m[1]}]({pic(im[1], 640)})' if im and pic(im[1], 640) else ''))
seed['page'].append(entry('page', 'repair', 'Repair a car, step by step', dict(group='Start here', image='', body='From buying a wreck to painting it.\n\n' + '\n\n'.join(steps), date=day('Repair Guides'))))
D = day('Repair Guides')
seed['part'] = [entry('part', slugify(n), n, dict(fix=fx, how=how, date=D)) for n, fx, how in [
    ('Engine block', 'Grind machine', 'Put it in the grind machine. When you rebuild the engine, start with the block.'),
    ('Cylinder head', 'Grind machine', 'Put it in the grind machine with the other metal engine parts.'),
    ('Other metal engine parts', 'Grind machine', 'All metal engine parts are repaired in the grind machine.'),
    ('Air intake', 'Washing tank', 'Put it in the washing tank to clean it.'),
    ('Radiator', 'Washing tank', 'Put it in the washing tank to clean it.'),
    ('Battery', 'Charger', 'Use the charger until the battery is at 100%.'),
    ('Spark plugs', 'Buy new', 'They can\'t be repaired. Buy new ones from the parts shop. The car drives on old ones, but badly.'),
    ('Injectors', 'Buy new', 'They can\'t be repaired. Buy new ones from the parts shop. The car drives on old ones, but badly.')]]

# ---- rims, codes, updates, maps ----
seed['rim'] = []
for m in re.finditer(r'\|-\s*\n\|(.*)\n\|\s*(.*)\n\|\s*([\d.]+)', T('Tires and Wheels')):
    n = re.sub(r"\s*'{2,}.*", '', m[2]).strip(); seed['rim'].append(entry('rim', slugify(n), n, dict(factor=float(m[3]), date=day('Tires and Wheels'))))
seed['code'] = [entry('code', slugify(a), a, dict(reward='€' + b, active=True, date=day('Codes'))) for a, b in re.findall(r'CodeCard\|code=(.*?)\|reward=(.*?)\}\}', T('Codes'))]
MON = {m: i + 1 for i, m in enumerate('January February March April May June July August September October November December'.split())}
ev, seen = T('Events / Updates'), set(); seed['update'] = []
bits = re.split(r"^====\s*'''(.*?)'''\s*<small>\((.*?)\)</small>\s*====\s*$", ev, flags=re.M)[1:]
for i, (v, d, body) in enumerate(zip(bits[::3], bits[1::3], bits[2::3])):
    m = re.match(r'(\w+) (\d+)\w*, (\d{4})', d); iso = f'{m[3]}-{MON[m[1]]:02d}-{int(m[2]):02d}' if m else ''
    if not m: problems.append('update date: ' + d)
    body = re.split(r'\n===? ?Version|\n=== ', body)[0]; body = re.sub(r"'''''<u>.*", '', body, flags=re.S); s = slugify(v) or 'x'
    while s in seen: s += '-b'
    seen.add(s); up = 'Update/' + v; summ = ''
    if up in C:
        q = re.search(r'update-desc">(.*?)</div>', T(up), re.S)
        if q: summ = re.sub(r'\[(.*?)\]\(.*?\)', r'\1', md(q[1]))
    body = re.sub(r'^([A-Z0-9][A-Z0-9 &/\'-]{4,})$', lambda m: '### ' + m[1].capitalize(), md(body), flags=re.M)
    seed['update'].append(entry('update', s, v, dict(date=iso, order=1000 - i, summary=summ, body=body)))
seed['map'] = [entry('map', 'new-city', 'New city (5.0.0)', dict(image='', w=0, h=0, note='Update 5.0.0 replaced the whole map. Nobody has mapped the new one here yet.', archived=False, order=0, markers=[], date='2026-12-24'))]
for key, slug, title, order in (('Map:Map of First City V2', 'main-city-v3', 'Main city, before 5.0.0', 1), ('Map:Map of Second City', 'second-city', 'Second city, before 5.0.0', 2), ('Map:Map of First City', 'main-city-old', 'First main city, before 3.0.0', 3)):
    m = M[key]['map']; W, H = m['mapBounds'][1]; cat = {c['id']: c['name'] for c in m['categories']}
    seed['map'].append(entry('map', slug, title, dict(image=pic(m['mapImage'], 1800), w=W, h=H, note='', archived=True, order=order, date=M[key]['ts'][:10],
        markers=[dict(x=round(k['position'][0] / W * 100, 2), y=round(100 - k['position'][1] / H * 100, 2), cat=cat.get(k['categoryId'], 'Other'), name=k['popup']['title'].strip(), text=k['popup']['description'].strip()) for k in m['markers']])))

for k, v in seed.items():
    json.dump(v, open(f'{OUT}/{k}.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(k, len(v), os.path.getsize(f'{OUT}/{k}.json') // 1024, 'KB')
json.dump({v[0]: I[k]['user'] for k, v in sorted(pics.items())}, open(OUT + '/credits.json', 'w'), indent=0)
json.dump({k: [v[0], v[1], I[k]['url']] for k, v in pics.items()}, open(SRC + '/wanted.json', 'w'))
print('pictures', len(pics)); print('\n'.join(sorted(set(problems))))
