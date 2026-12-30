const b = document.getElementById('menu'), n = document.getElementById('nav')
b?.addEventListener('click', () => b.setAttribute('aria-expanded', n.classList.toggle('open')))
const open = () => { const d = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (d?.tagName === 'DETAILS') { d.open = true; d.scrollIntoView() } }
addEventListener('hashchange', open); open()
