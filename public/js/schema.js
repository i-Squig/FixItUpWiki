// What each kind of page holds. The edit form is drawn from this, and the server only accepts what is listed here.
export const STATUS = { junkyard: 'Junkyard', auction: 'Auctions', gold: 'Gold', spin: 'Lucky Spin', event: 'Event', robux: 'Robux', staff: 'Staff only', offsale: 'Offsale', unknown: 'Not known yet' }
const T = (key, label, x) => ({ key, label, type: 'text', ...x }), N = (key, label, x) => ({ key, label, type: 'num', ...x })
const slider = [['power', 'Power limit'], ['boost', 'Boost'], ['ignition', 'Ignition'], ['fuel', 'Fuel mix'], ['valve', 'Valve timing'], ['speed', 'Speed limit']]
export const SLIDERS = slider
export const SCHEMA = {
  car: { name: 'car', sections: [
    { id: 'stats', label: 'Basics', fields: [T('real', 'Real car'), { key: 'image', label: 'Picture', type: 'image' }, { key: 'status', label: 'Where you get it', type: 'select', options: STATUS }, T('price', 'Price as shown', { hint: 'For example €9,000-€20,000 or 120 Gold' }), N('priceMin', 'Lowest price (€)'), N('priceMax', 'Highest price (€)'), T('was', 'Used to cost or come from'), N('spawnOdds', 'Spawn chance: 1 in'), T('spawnWas', 'Old spawn chance'), N('profit', 'Profit multiplier', { hint: 'For example 1.3' }), N('topKmh', 'Top speed (km/h)'), N('topMph', 'Top speed (mph)'), T('country', 'Country'), T('body', 'Body type'), { key: 'isNew', label: 'Show as new', type: 'bool' }] },
    { id: 'value', label: 'Trade value', object: 'value', fields: [N('amount', 'Value (€)'), T('change', 'Change', { hint: 'For example +1.2M' }), { key: 'trend', label: 'Direction', type: 'select', options: { '': 'Not sure', rising: 'Rising', equal: 'Steady', falling: 'Falling' } }] },
    { id: 'tunes', label: 'Tunes', fields: [{ key: 'tunes', label: 'Tunes', one: 'tune', type: 'list', fields: [T('engine', 'Engine'), ...slider.map(([k, l]) => N(k, l)), N('hp', 'Power (hp)'), N('torque', 'Torque (lb-ft)'), T('author', 'Tune by')] }] },
    { id: 'fits', label: 'Fitment', fields: [{ key: 'fits', label: 'Fitments', one: 'fitment', type: 'list', fields: [T('style', 'Style', { hint: 'OEM+ or Slammed' }), T('rim', 'Rim'), { key: 'image', label: 'Picture', type: 'image' }, N('fw', 'Front width'), N('ft', 'Front tire'), N('fd', 'Front rim size'), N('rw', 'Rear width'), N('rt', 'Rear tire'), N('rd', 'Rear rim size')] }] },
    { id: 'mods', label: 'Body mods', fields: [{ key: 'mods', label: 'Body mods', one: 'body mod', type: 'list', fields: [T('name', 'Part'), N('price', 'Price (€)')] }] },
    { id: 'about', label: 'About', fields: [{ key: 'about', label: 'Text', type: 'long' }, { key: 'gallery', label: 'More pictures', one: 'picture', type: 'list', fields: [{ key: 'image', label: 'Picture', type: 'image' }, T('caption', 'Caption')] }] }] },
  page: { name: 'guide', fields: [T('group', 'Group', { hint: 'Shops, Money and storage, or a new one' }), { key: 'image', label: 'Main picture', type: 'image' }, { key: 'body', label: 'Text', type: 'long' }] },
  update: { name: 'update', ownDate: true, fields: [T('date', 'Release date', { input: 'date' }), N('order', 'Order on the same day', { hint: 'Higher goes first' }), T('summary', 'Summary'), { key: 'body', label: 'Patch notes', type: 'long' }] },
  code: { name: 'code', fields: [T('reward', 'Reward'), { key: 'active', label: 'Still works', type: 'bool' }] },
  rim: { name: 'rim', fields: [N('factor', 'Price factor')] },
  part: { name: 'repair part', fields: [T('fix', 'Fix it with'), { key: 'how', label: 'How', type: 'long' }] },
  map: { name: 'map', fields: [{ key: 'image', label: 'Map picture', type: 'image', size: ['w', 'h'] }, N('w', 'Picture width'), N('h', 'Picture height'), T('note', 'Note'), N('order', 'Order', { hint: 'Lowest is shown first' }), { key: 'archived', label: 'Old map, kept for reference', type: 'bool' }, { key: 'markers', label: 'Pins', one: 'pin', type: 'list', fields: [T('name', 'Name'), T('cat', 'Type'), T('text', 'Description'), N('x', 'Across %'), N('y', 'Down %')] }] },
}
export const sections = kind => SCHEMA[kind].sections || [{ id: '', label: '', fields: SCHEMA[kind].fields }]
const okPic = u => /^\/img\/[\w./-]+$/.test(u) && !u.includes('..')
function cleanField(f, v) {
  if (f.type === 'num') { const n = v === '' || v == null ? null : Number(v); return Number.isFinite(n) ? n : null }
  if (f.type === 'bool') return v === true
  if (f.type === 'list') return (Array.isArray(v) ? v : []).slice(0, 300).map(r => cleanFields(f.fields, r)).filter(r => Object.values(r).some(x => x !== '' && x != null))
  const s = typeof v === 'string' ? v.trim() : ''
  if (f.type === 'image') return okPic(s) ? s : ''
  if (f.type === 'select') return s in f.options ? s : Object.keys(f.options)[0]
  if (f.input === 'date') return /^\d{4}-\d\d-\d\d$/.test(s) ? s : ''
  return s.slice(0, f.type === 'long' ? 60000 : 300)
}
const cleanFields = (fields, d) => Object.fromEntries(fields.map(f => [f.key, cleanField(f, d?.[f.key])]))
// Returns safe data with fresh dates on every section that changed or was ticked as checked in game.
export function clean(kind, input, old, checked, today) {
  const out = {}, dates = { ...old?.dates }, same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
  for (const s of sections(kind)) {
    const d = s.object ? { [s.object]: input?.[s.object]?.amount == null ? null : cleanFields(s.fields, input[s.object]) } : cleanFields(s.fields, input)
    Object.assign(out, d)
    const was = s.object ? { [s.object]: old?.[s.object] ? cleanFields(s.fields, old[s.object]) : null } : cleanFields(s.fields, old)
    if (!same(d, was) || checked?.includes(s.id)) dates[s.id] = today
  }
  if (kind === 'car') out.dates = dates
  else if (!SCHEMA[kind].ownDate) out.date = dates[''] || old?.date || today
  return out
}
