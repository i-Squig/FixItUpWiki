const box = document.getElementById('mapscroll'), inn = document.getElementById('mapin'), info = document.getElementById('pininfo'), pins = [...document.querySelectorAll('.pin')]
let z = 1
const zoom = d => { const cx = (box.scrollLeft + box.clientWidth / 2) / inn.clientWidth, cy = (box.scrollTop + box.clientHeight / 2) / inn.clientHeight; z = Math.min(4, Math.max(1, z * d)); inn.style.width = z * 100 + '%'; box.scrollTo({ left: cx * inn.clientWidth - box.clientWidth / 2, top: cy * inn.clientHeight - box.clientHeight / 2, behavior: 'instant' }) }
document.getElementById('zoom-in')?.addEventListener('click', () => zoom(1.5)); document.getElementById('zoom-out')?.addEventListener('click', () => zoom(1 / 1.5))
for (const p of pins) p.addEventListener('click', () => { pins.forEach(x => x.setAttribute('aria-pressed', x === p)); const b = document.createElement('b'); b.textContent = p.getAttribute('aria-label'); info.replaceChildren(b, p.dataset.text ? '\n' + p.dataset.text : '') })
for (const c of document.querySelectorAll('.mapside input')) c.addEventListener('change', () => pins.forEach(p => { if (p.dataset.cat === c.value) p.hidden = !c.checked }))
