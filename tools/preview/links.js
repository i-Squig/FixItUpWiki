// Points the wiki's own links at the folder that GitHub Pages serves it from.
export const link = (u, base) => {
  const [, path, rest] = /^([^?#]*)(.*)$/.exec(u)
  return base + (path === '/' || /^\/(img|css|js|fonts)\//.test(path) ? path : path.replace(/\/?$/, '/')) + rest
}
export const relink = (html, base) => html.replace(/ (href|src|action)="(\/(?!\/)[^"]*)"/g, (_, a, u) => ` ${a}="${link(u, base)}"`)
