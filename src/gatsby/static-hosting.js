/* eslint-env node */
/*
   Static hosting adapter

   The site used to be served by an Express server that handled redirects and
   extensionless URLs. GitHub Pages only serves files, so after the build we:

   1. Write an HTML redirect page for every legacy path in redirects-list.json
      (and every sidebar section without its own page). Paths that only a
      pattern can describe, like /docs/*, are still redirected by the theme's
      client-side useRedirects hook when GitHub Pages serves 404.html.
   2. Copy every `foo/index.html` to `foo.html`, so `/foo` is served directly
      instead of being redirected to `/foo/` (the site uses
      `trailingSlash: 'never'`).
*/

const fs = require('fs')
const path = require('path')
const {
  getRedirect,
  buildSidebarRedirects
} = require('@dvcorg/gatsby-theme-iterative/src/utils/shared/redirects')
const redirects = require('../../redirects-list.json')
const {
  structure
} = require('@dvcorg/gatsby-theme-iterative/src/utils/shared/sidebar')

const publicDir = path.resolve(__dirname, '..', '..', 'public')

// Turn a rule like `^/(?:docs|documentation)(/.*)?$` into the literal paths it
// matches when its optional suffix is empty: ['/docs', '/documentation'].
// Rules that aren't a literal path plus an optional suffix are skipped.
function literalPaths(rule) {
  const pattern = rule
    .split(/\s+/)[0]
    .replace(/^\^/, '')
    .replace(/\$$/, '')
    .replace(/(\(\/\.\*\)\?|\/\?)$/, '')
  const alternation = /\(\?:([\w|-]+)\)/
  const match = pattern.match(alternation)
  const candidates = match
    ? match[1].split('|').map(alt => pattern.replace(alternation, alt))
    : [pattern]
  return candidates.filter(candidate => /^\/[\w\-/]+$/.test(candidate))
}

const escapeHtml = string =>
  string.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)

function redirectPage(location, siteUrl) {
  const absolute = location.startsWith('/') ? siteUrl + location : location
  const keepQuery = location.startsWith('/')
    ? ' + location.search + location.hash'
    : ''
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Redirecting…</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${escapeHtml(absolute)}">
<meta http-equiv="refresh" content="0; url=${escapeHtml(location)}">
<script>location.replace(${JSON.stringify(location)}${keepQuery})</script>
</head>
<body><a href="${escapeHtml(location)}">Redirecting…</a></body>
</html>
`
}

function writeRedirectPages(siteUrl) {
  const host = new URL(siteUrl).host
  const rules = [...redirects, ...buildSidebarRedirects(structure)]
  const paths = new Set(rules.flatMap(literalPaths))

  for (const from of paths) {
    const target = path.join(publicDir, from, 'index.html')
    const [, location] = getRedirect(host, from)
    if (!location || fs.existsSync(target)) continue

    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, redirectPage(location, siteUrl))
    console.log(`Wrote redirect ${from} -> ${location}`)
  }
}

function copyIndexPages(dir = publicDir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue

    const subdir = path.join(dir, entry.name)
    const index = path.join(subdir, 'index.html')
    const flat = `${subdir}.html`
    if (fs.existsSync(index) && !fs.existsSync(flat)) {
      fs.copyFileSync(index, flat)
    }
    copyIndexPages(subdir)
  }
}

module.exports = function adaptForStaticHosting({ siteUrl }) {
  writeRedirectPages(siteUrl)
  copyIndexPages()
}
