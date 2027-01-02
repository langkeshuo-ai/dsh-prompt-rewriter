#!/usr/bin/env node
/**
 * Artefact gate for the standalone Ask Guide package (`dsh-help-me-to-ask`).
 *
 * Run after `npm run pack:ask-guide` (from the repository root):
 *   node components/ask-guide/scripts/gate.mjs
 * or from the repository root:
 *   npm run gate:ask-guide
 *
 * Env: GATE_TGZ=/path/to/tgz to check a tarball packed elsewhere.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const BUNDLE = path.resolve(import.meta.dirname, '..')
const REPO = path.resolve(BUNDLE, '..', '..')
let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
  if (!ok) failures += 1
}

const pkg = JSON.parse(fs.readFileSync(`${BUNDLE}/package.json`, 'utf8'))
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u
check('version is valid semver', SEMVER.test(pkg.version), pkg.version)
check('package name is dsh-help-me-to-ask', pkg.name === 'dsh-help-me-to-ask', pkg.name)

// --- 1. tarball exists and matches sources ---------------------------------
const tgzCandidates = [
  process.env.GATE_TGZ,
  `${REPO}/dist/dsh-help-me-to-ask-${pkg.version}.tgz`,
  `${BUNDLE}/dist/dsh-help-me-to-ask-${pkg.version}.tgz`,
].filter(Boolean)
const tgzPath = tgzCandidates.find((candidate) => fs.existsSync(candidate)) ?? tgzCandidates[0]
check('tarball exists for current version', fs.existsSync(tgzPath), tgzPath)
const tar = fs.existsSync(tgzPath) ? zlib.gunzipSync(fs.readFileSync(tgzPath)) : Buffer.alloc(0)
const entries = new Map()
const cstr = (buffer) => buffer.toString('utf8').replace(/\0.*$/u, '')
let nextPath = null
for (let offset = 0; offset + 512 <= tar.length;) {
  const header = tar.subarray(offset, offset + 512)
  if (header.every((byte) => byte === 0)) break
  const size = parseInt(cstr(header.subarray(124, 136)).trim() || '0', 8)
  const type = String.fromCharCode(header[156] || 48)
  const body = tar.subarray(offset + 512, offset + 512 + size)
  offset += 512 + Math.ceil(size / 512) * 512
  if (type === 'x' || type === 'g') {
    const text = body.toString('utf8')
    let cursor = 0
    while (cursor < text.length) {
      const space = text.indexOf(' ', cursor)
      if (space < 0) break
      const length = parseInt(text.slice(cursor, space), 10)
      if (!length) break
      const record = text.slice(space + 1, cursor + length - 1)
      const eq = record.indexOf('=')
      if (eq > 0 && record.slice(0, eq) === 'path' && type === 'x') nextPath = record.slice(eq + 1)
      cursor += length
    }
    continue
  }
  if (type === 'L') { nextPath = cstr(body); continue }
  if (type === '5') continue
  let name = cstr(header.subarray(0, 100))
  const prefix = cstr(header.subarray(345, 500))
  if (prefix) name = `${prefix}/${name}`
  if (nextPath) { name = nextPath; nextPath = null }
  name = name.replace(/^\.\//u, '').replace(/^package\//u, '')
  if (name) entries.set(name, body)
}
const sha = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16)
const names = [...entries.keys()]
const shipped = new Set(names)

const mustMatchDisk = [
  'package.json', 'index.js', 'client.js', 'cordis.patch.yml',
  'locale/zh.json', 'locale/en.json', 'icon.svg', 'LICENSE', 'README.md', 'CHANGELOG.md',
]
const mismatched = mustMatchDisk.filter((file) => {
  const inTar = entries.get(file)
  const onDisk = fs.existsSync(`${BUNDLE}/${file}`) ? fs.readFileSync(`${BUNDLE}/${file}`) : undefined
  return inTar === undefined || onDisk === undefined || sha(inTar) !== sha(onDisk)
})
check('key tarball files match sources', mismatched.length === 0, mismatched.join(', ') || `${mustMatchDisk.length} files`)

// --- 2. publish whitelist ---------------------------------------------------
check('no node_modules in tarball', !names.some((name) => name.includes('node_modules')))
check('no dist/ or scratch in tarball', !names.some((name) => /(^|\/)(dist|\.tmp|\.gate)\//u.test(name) || /\.tgz$/u.test(name)))
const ALWAYS_SHIPPED = ['package.json', 'README.md', 'LICENSE']
const toRegExp = (pattern) =>
  new RegExp('^' + pattern.split('*').map((part) => part.replace(/[.+^${}()|[\]\\]/g, '\\$&')).join('.*') + '$')
const declared = pkg.files ?? []
const matchers = declared.map((pattern) => toRegExp(pattern.replace(/^\.\//u, '')))
const missingDeclared = declared.filter((_, index) => !names.some((name) => matchers[index].test(name)))
check('every files[] entry ships', missingDeclared.length === 0, missingDeclared.join(', ') || `${declared.length} entries`)
const allowed = (name) => ALWAYS_SHIPPED.includes(name) || matchers.some((matcher) => matcher.test(name))
const extras = names.filter((name) => !allowed(name))
check('no undeclared files in tarball', extras.length === 0, extras.join(', ') || 'clean')

// --- 3. manifest / bundle wiring -------------------------------------------
check('dsh.bundle.patch points at cordis.patch.yml', pkg.dsh?.bundle?.patch === './cordis.patch.yml', String(pkg.dsh?.bundle?.patch))
check('dsh.client loads the web client immediately', pkg.dsh?.client?.platform === 'web' && pkg.dsh?.client?.immediately === true)
for (const service of ['@deepseek-ai/dsh-client-locale', '@deepseek-ai/dsh-client-ui-settings']) {
  check(`dsh.client.inject includes ${service}`, (pkg.dsh?.client?.inject ?? []).includes(service))
}
check('exports map exposes index, client, locale and icon',
  pkg.exports?.['.'] === './index.js' && pkg.exports?.['./client'] === './client.js'
  && pkg.exports?.['./locale/*.json'] === './locale/*.json' && pkg.exports?.['./icon'] === './icon.svg')
check('schemastery runtime dependency is declared', String(pkg.dependencies?.['@deepseek-ai/schemastery'] ?? '').length > 0)

const cordis = fs.readFileSync(`${BUNDLE}/cordis.patch.yml`, 'utf8')
const rowIds = [...cordis.matchAll(/- id: (\S+)/gu)].map((match) => match[1])
check('bundle patch inserts exactly one dsh-help-me-to-ask row', rowIds.length === 1 && rowIds[0] === 'dsh-help-me-to-ask', rowIds.join(', '))
check('bundle patch row name matches package name', /name:\s*['"]?dsh-help-me-to-ask['"]?/u.test(cordis))
check('bundle patch keeps its own row id (not the merged row)', !cordis.includes('dsh-prompt-rewriter'))

// --- 4. host and client entry markers --------------------------------------
const hostSource = fs.readFileSync(`${BUNDLE}/index.js`, 'utf8')
check('host exports its own name', hostSource.includes("export const name = 'dsh-help-me-to-ask'"))
check('host exports Config and apply', hostSource.includes('export const Config = z.object(') && hostSource.includes('export function apply(ctx, config)'))
check('host keeps the standalone route prefix', hostSource.includes("const ROUTE_PREFIX = '/dsh-help-me-to-ask'"))
check('host registers Ask Guide hooks', hostSource.includes("ctx.on('agent/created'") && hostSource.includes("ctx.on('agent/disposed'"))

const clientSource = fs.readFileSync(`${BUNDLE}/client.js`, 'utf8')
check('client registers exactly one module', (clientSource.match(/window\.__ModuleLoader__\.load\(/gu) || []).length === 1)
check('client module id is dsh-help-me-to-ask', clientSource.includes("id: 'dsh-help-me-to-ask'"))
for (const marker of [
  "const NS = 'dsh-help-me-to-ask'",
  "const ROW_ID = 'dsh-help-me-to-ask'",
  "const API = '/dsh-help-me-to-ask'",
  "id: 'dsh-help-me-to-ask-quick'",
  "id: 'dsh-help-me-to-ask-pending'",
  "id: 'dsh-help-me-to-ask',",
]) {
  check(`client embeds ${marker}`, clientSource.includes(marker))
}
check('client no longer binds to the merged row id', !clientSource.includes("ROW_ID = 'dsh-prompt-rewriter'"))

// --- 5. locale, icon, licence, changelog -----------------------------------
const zh = JSON.parse(fs.readFileSync(`${BUNDLE}/locale/zh.json`, 'utf8'))
const en = JSON.parse(fs.readFileSync(`${BUNDLE}/locale/en.json`, 'utf8'))
check('zh locale title is 提问引导 Ask Guide', zh?.meta?.title === '提问引导 Ask Guide', String(zh?.meta?.title))
check('en locale title is Ask Guide', en?.meta?.title === 'Ask Guide', String(en?.meta?.title))
check('locale descriptions are non-empty', String(zh?.meta?.description ?? '').length > 0 && String(en?.meta?.description ?? '').length > 0)
const icon = fs.readFileSync(`${BUNDLE}/icon.svg`, 'utf8')
check('icon.svg is an SVG', icon.trimStart().startsWith('<svg') && shipped.has('icon.svg'))
check('LICENSE ships and is MIT', fs.readFileSync(`${BUNDLE}/LICENSE`, 'utf8').includes('MIT License') && shipped.has('LICENSE'))
const changelog = fs.readFileSync(`${BUNDLE}/CHANGELOG.md`, 'utf8')
check('CHANGELOG has an entry for this version', changelog.includes(pkg.version), pkg.version)

console.log('')
if (failures > 0) {
  console.log(`${failures} check(s) failed`)
  process.exit(1)
}
console.log('ALL ASK GUIDE ARTEFACT CHECKS PASSED')
