const s = document.getElementById('flip-car'), c = new URLSearchParams(location.search).get('car')
if (c && [...s.options].some(o => o.value === c)) { s.value = c; s.dispatchEvent(new Event('input', { bubbles: true })) }
