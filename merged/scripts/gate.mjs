#!/usr/bin/env node
/**
 * Artefact gate for the merged all-in-one package.
 *
 * Run after `npm run pack` (from merged/):
 *   node scripts/gate.mjs
 * or from the repository root:
 *   npm run gate:merged
 *
 * Env: GATE_TGZ=/path/to/tgz to check a tarball packed elsewhere.
 */
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const BUNDLE = path.resolve(import.meta.dirname, '..')
const REPO = path.resolve(BUNDLE, '..')
let failures = 0
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
  if (!ok) failures += 1
}

const pkg = JSON.parse(fs.readFileSync(`${BUNDLE}/package.json`, 'utf8'))
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u
check('version is valid semver', SEMVER.test(pkg.version), pkg.version)
check('package name unchanged', pkg.name === 'dsh-prompt-rewriter', pkg.name)

// --- 1. tarball exists and matches sources ---------------------------------
const tgzCandidates = [
  process.env.GATE_TGZ,
  `${REPO}/dist/dsh-prompt-rewriter-${pkg.version}.tgz`,
  `${BUNDLE}/dist/dsh-prompt-rewriter-${pkg.version}.tgz`,
].filter(Boolean)
const tgzPath = tgzCandidates.find((candidate) => fs.existsSync(candidate)) ?? tgzCandidates[0]
check('tarball exists for current version', fs.existsSync(tgzPath), tgzPath)
const tar = fs.existsSync(tgzPath) ? zlib.gunzipSync(fs.readFileSync(tgzPath)) : Buffer.alloc(0)
// Minimal tar reader: handles ustar prefix, PAX extended headers and GNU long names.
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
  'package.json', 'index.js', 'client.js', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json',
  'components/prompt-rewriter/index.js', 'components/prompt-rewriter/legacy-rules.mjs',
  'components/prompt-rewriter/intent-first-rules.mjs', 'components/prompt-rewriter/workbuddy-rules.mjs',
  'components/claude-style/package.json',
  'components/claude-style/lib/host/index.js', 'components/claude-style/lib/host/routes.js',
  'components/claude-style/lib/host/settings.js', 'components/claude-style/lib/host/paths.js',
  'components/claude-style/lib/prices.json', 'components/claude-style/lib/peakrate-catalog.json',
  'components/claude-style/lib/model-descriptions.json',
  'components/a2ui/lib/index.js', 'components/a2ui/package.json',
  'components/a2ui/LICENSE', 'components/a2ui/THIRD_PARTY_NOTICES.md',
  'components/continuity/lib/index.js', 'components/continuity/package.json',
  'components/continuity/LICENSE', 'components/continuity/LICENSE-MODELGLANCE',
  'components/continuity/NOTICE-UNIFIED.md', 'components/continuity/README.md',
  'components/fold-fix/lib/index.js', 'components/fold-fix/package.json',
  'components/geb-preset/index.js', 'components/geb-preset/preset.js', 'components/geb-preset/README.md',
  'components/geb-preset/skills/geb-engineering/SKILL.md',
  'components/geb-preset/skills/geb-engineering/references/geb-manual-protocol.md',
  'components/geb-preset/skills/geb-engineering/references/geb-manual-mindset.md',
  'components/geb-preset/skills/geb-engineering/references/geb-manual-manifesto.md',
  'components/geb-preset/skills/windows-admin-broker/SKILL.md',
  'LICENSE', 'LICENSE.claude-style', 'LICENSE.prompt-rewriter', 'LICENSE.a2ui',
  'NOTICE.md', 'NOTICE.prompt-rewriter.md', 'CHANGELOG.md', 'README.md',
  'docs/MAINTENANCE.md', 'VERSIONING.md',
  'components/claude-style/docs/NOTICE.md', 'components/claude-style/docs/THIRD_PARTY_NOTICES.md',
  'components/claude-style/packages/client/src/features/sodium/LICENSE',
  'components/claude-style/packages/client/src/features/composer-markdown/LICENSE-dompurify',
  'components/claude-style/packages/client/src/features/composer-markdown/LICENSE-katex',
  'components/claude-style/packages/client/src/features/composer-markdown/LICENSE-marked',
  'components/claude-style/packages/client/src/features/composer-markdown/LICENSE-marked-katex-extension',
  'components/claude-style/packages/client/src/features/mascot/LICENSE-fflate',
  'components/claude-style/packages/client/src/features/chat-wait/LICENSE-corner-dots',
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

// --- 3. every relative import resolves, is declared and is shipped ---------
const IMPORT_RE = /(?:^|\n)[ \t]*(?:import|export)[^'"\n]*?from[ \t]*['"]([^'"]+)['"]/gu
const edges = []
const visited = new Set()
const walk = (file) => {
  if (visited.has(file)) return
  visited.add(file)
  const source = fs.readFileSync(`${BUNDLE}/${file}`, 'utf8')
  for (const match of source.matchAll(IMPORT_RE)) {
    const specifier = match[1]
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) continue
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier))
    edges.push({ from: file, target })
    if (fs.existsSync(`${BUNDLE}/${target}`)) walk(target)
  }
}
walk('index.js')
const dangling = edges.filter((edge) => !fs.existsSync(`${BUNDLE}/${edge.target}`))
check('every relative import resolves on disk', dangling.length === 0, dangling.map((edge) => `${edge.from} -> ${edge.target}`).join(', ') || `${edges.length} edges`)
const unlisted = edges.filter((edge) => !matchers.some((matcher) => matcher.test(edge.target)))
check('every relative import is listed in files[]', unlisted.length === 0, unlisted.map((edge) => edge.target).join(', ') || `${edges.length} edges`)
const offArtefact = edges.filter((edge) => !shipped.has(edge.target))
check('every relative import ships in the tarball', offArtefact.length === 0, offArtefact.map((edge) => edge.target).join(', ') || `${edges.length} edges`)

// --- 4. runtime assets that are read with fs, not imported -----------------
const runtimeAssets = [
  'components/claude-style/lib/prices.json',
  'components/claude-style/lib/peakrate-catalog.json',
  'components/claude-style/lib/model-descriptions.json',
  'components/claude-style/lib/claude-mark.svg',
  'components/claude-style/lib/assets/012cc14e9f0e.png',
  'components/claude-style/lib/fonts/JetBrainsMonoVariable.woff2',
  'components/claude-style/package.json',
  'components/a2ui/lib/index.js',
  'components/a2ui/package.json',
  'components/continuity/lib/index.js',
  'components/continuity/package.json',
  'components/fold-fix/lib/index.js',
  'components/fold-fix/package.json',
  'components/geb-preset/index.js',
  'components/geb-preset/preset.js',
  'components/geb-preset/skills/geb-engineering/SKILL.md',
  'components/geb-preset/skills/geb-engineering/references/geb-manual-protocol.md',
  'components/geb-preset/skills/geb-engineering/references/geb-manual-mindset.md',
  'components/geb-preset/skills/geb-engineering/references/geb-manual-manifesto.md',
  'components/geb-preset/skills/windows-admin-broker/SKILL.md',
]
const missingAssets = runtimeAssets.filter((file) => !shipped.has(file))
check('runtime assets (json / fonts / assets) ship', missingAssets.length === 0, missingAssets.join(', ') || `${runtimeAssets.length} checked`)
const claudePkg = JSON.parse(fs.readFileSync(`${BUNDLE}/components/claude-style/package.json`, 'utf8'))
check('claude-style component package.json keeps its dsh field', claudePkg.dsh !== undefined, 'packageRoot() depends on it')

// --- 5. one row, one client module, chunks beside client.js ----------------
const cordis = fs.readFileSync(`${BUNDLE}/cordis.patch.yml`, 'utf8')
check('exactly one merged Loader row', (cordis.match(/- id: dsh-prompt-rewriter/g) || []).length === 1)
check('no standalone claude-style / Ask Guide / A2UI / Continuity / Fold Fix / GEB preset rows', !/- id: (dsh-claude-style|dsh-help-me-to-ask|dsh-genui-a2ui|continuity-unified|dsh-continuity-unified|dsh-fold-fix|preset-geb)/u.test(cordis))
check('Ask Guide is not bundled as a component file', !names.some((name) => /ask-guide/iu.test(name)))
check('no @deepseek-ai/dsh-agent-preset row (GEB preset is registered by the merged Host half)', !cordis.includes('@deepseek-ai/dsh-agent-preset'))

const clientSource = fs.readFileSync(`${BUNDLE}/client.js`, 'utf8')
check('client registers exactly one module', (clientSource.match(/window\.__ModuleLoader__\.load\(/g) || []).length === 1)
check('client module id is dsh-prompt-rewriter', clientSource.includes("id: 'dsh-prompt-rewriter'"))
for (const marker of ['const __rewriter = (() => {', 'const __claudeStyle = (() => {', 'const __a2ui = (() => {', 'const __continuity = (() => {', 'const __foldFix = (() => {', 'const __gebPreset = { inject: [], apply() {} };']) {
  check(`client embeds ${marker}`, clientSource.includes(marker))
}
check('client does not embed Ask Guide', !clientSource.includes('__askGuide') && !clientSource.includes('dsh-help-me-to-ask') && !clientSource.includes('enableAskGuide'))
check('client embeds claude-style markup hooks', clientSource.includes('data-dsh-claude-style'))
check('client embeds A2UI markup hooks', clientSource.includes('data-a2ui-turn-tail') && clientSource.includes('a2ui_render'))
check('client embeds Continuity markup hooks', clientSource.includes('/dsh-codex-continuity/api') && clientSource.includes('data-dcc-view'))
check('client embeds Fold Fix style hooks', clientSource.includes("var STYLE_ID = 'dsh-fold-fix'") && clientSource.includes('.bt-ububble{color:var(--bt-user-ink,#fcfcfc)!important}') && clientSource.includes('[data-folded] .bt-fold-body{mask-image:none!important;-webkit-mask-image:none!important}'))
check('continuity CSS no longer keys off its standalone plugin id', !clientSource.includes('data-plugin="dsh-codex-continuity"'))
check('continuity locale namespace is tolerated when duplicated', clientSource.includes('Continuity locale namespace already registered; reusing it'))
check('A2UI plugin-manager settings bind to the merged row id', clientSource.includes('key:`dsh-prompt-rewriter`') && !clientSource.includes('key:`dsh-genui-a2ui`'))
// Component switches: five gated child fibers + a merged-level switches panel.
check('client switch layer registers its own locale namespace', clientSource.includes("const __SWITCH_NS = 'dsh-prompt-rewriter.components'"))
check('client switch layer mounts each component in a child fiber', ['prompt-rewriter', 'claude-style', 'a2ui', 'continuity', 'fold-fix', 'geb-preset'].every((label) => clientSource.includes(`ctx.plugin(`) && clientSource.includes(`'${label}'`)) && clientSource.includes('component.apply(childCtx, childConfig)'))
check('client switch layer reacts to synced volatile switches', clientSource.includes('ref.subscribe(') && clientSource.includes('function __switchOn(config, key)'))
check('client switch layer waits for pending disposal before remounting', clientSource.includes('if (pending.has(label)) continue'))
check(
  'client switch panel renders six toggles for this bundle only',
  clientSource.includes('function __ComponentsPanel(props)')
    && clientSource.includes("if (!pkg || pkg.name !== 'dsh-prompt-rewriter') return null")
    && clientSource.includes('function __ComponentsCard(props)')
    && clientSource.includes('__SWITCH_DICTIONARIES'),
)
check(
  'client switch panel uses the list slot plugins.bundle.settings',
  clientSource.includes("name: 'plugins.bundle.settings'")
    && clientSource.includes("id: 'dsh-prompt-rewriter.switches'")
    && !/name:\s*'plugins\.bundle\.config',\s*key:\s*__SWITCH_ROW_ID/.test(clientSource),
)
const hostSource = fs.readFileSync(`${BUNDLE}/index.js`, 'utf8')
check('host Config declares six volatile component switches', ['enablePromptRewriter', 'enableClaudeStyle', 'enableA2ui', 'enableContinuity', 'enableFoldFix', 'enableGebPreset'].every((key) => hostSource.includes(`${key}: z`)) && hostSource.includes('.volatile()'))
check('host Config and components drop Ask Guide', !hostSource.includes('enableAskGuide') && !hostSource.includes('askGuide') && !hostSource.includes('components/ask-guide') && !hostSource.includes("'dsh-help-me-to-ask'"))
check('host switch layer gates components through child fibers', hostSource.includes('ctx.plugin(') && hostSource.includes("loader/volatile-update") && hostSource.includes('component.apply(childCtx, childConfig)'))
check('host switch layer waits for pending disposal before remounting', hostSource.includes('if (pending.has(label)) continue'))
check('host switch layer keeps every component switchable by name', ['prompt-rewriter', 'claude-style', 'a2ui', 'continuity', 'fold-fix', 'geb-preset'].every((label) => hostSource.includes(`'${label}'`)))
check('host registers the GEB preset programmatically', hostSource.includes("import * as gebPreset from './components/geb-preset/index.js'") && hostSource.includes("['geb-preset', 'enableGebPreset', gebPreset]") && fs.readFileSync(`${BUNDLE}/components/geb-preset/index.js`, 'utf8').includes('ctx.agentPresets.register(gebPreset)'))
check('GEB component injects agentPresets in its own child fiber', fs.readFileSync(`${BUNDLE}/components/geb-preset/index.js`, 'utf8').includes("export const inject = ['agentPresets']"))
check('host keeps agentPresets out of the top-level inject (isolated child fiber)', !/export const inject = \[[^\]]*'agentPresets'/u.test(hostSource))
const gebPresetSource = fs.readFileSync(`${BUNDLE}/components/geb-preset/preset.js`, 'utf8')
check('GEB preset definition keeps its 31 rows and resolves skills beside itself', (gebPresetSource.match(/name: '(?:@deepseek-ai\/|cordis:group)/gu) || []).length === 31 && gebPresetSource.includes("path.join(path.dirname(fileURLToPath(import.meta.url)), 'skills')") && gebPresetSource.includes("id: 'geb'"))
check('GEB preset excludes retired workflow tools and engine isolation', !gebPresetSource.includes('@deepseek-ai/dsh-workflow-ptc') && !gebPresetSource.includes('@deepseek-ai/dsh-tool-workflow') && !gebPresetSource.includes('workflowEngine'))
check('GEB skills directory ships all five markdown files', ['geb-engineering/SKILL.md', 'geb-engineering/references/geb-manual-protocol.md', 'geb-engineering/references/geb-manual-mindset.md', 'geb-engineering/references/geb-manual-manifesto.md', 'windows-admin-broker/SKILL.md'].every((rel) => shipped.has(`components/geb-preset/skills/${rel}`)))
// Chunks are referenced either by the claude-style loader table (`chunk:"..."`)
// or by A2UI's direct lazy imports (`require.async('./client.runtime.js')`),
// and A2UI's runtime chunk in turn lazy-loads the echarts/mermaid chunks.
const referencedChunks = (() => {
  const found = new Set()
  const queue = [clientSource]
  while (queue.length > 0) {
    const src = queue.shift()
    for (const match of src.matchAll(/(?:chunk:"|\.\/)(client\.[A-Za-z0-9._-]+\.js)/g)) {
      const name = match[1]
      if (found.has(name)) continue
      found.add(name)
      if (shipped.has(name)) queue.push(fs.readFileSync(`${BUNDLE}/${name}`, 'utf8'))
    }
  }
  return [...found].sort()
})()
check('claude-style chunks discovered', referencedChunks.length >= 13, referencedChunks.join(', '))
for (const name of ['client.runtime.js', 'client.streaming.js', 'client.echarts.js', 'client.mermaid.js']) {
  check(`a2ui chunk ${name} discovered`, referencedChunks.includes(name))
}
const chunkProblems = []
for (const name of referencedChunks) {
  if (!shipped.has(name)) { chunkProblems.push(`not shipped: ${name}`); continue }
  const head = fs.readFileSync(`${BUNDLE}/${name}`, 'utf8').slice(0, 400)
  if (!head.includes('id: "dsh-prompt-rewriter"')) chunkProblems.push(`${name}: old id`)
  if (head.includes('id: "dsh-claude-style"') || head.includes('id: "dsh-genui-a2ui"')) chunkProblems.push(`${name}: legacy id`)
  if (!head.includes(`chunk: "${name}"`)) chunkProblems.push(`${name}: chunk name mismatch`)
  if (sha(entries.get(name)) !== sha(fs.readFileSync(`${BUNDLE}/${name}`))) chunkProblems.push(`${name}: tar mismatch`)
}
check('every chunk sits beside client.js under the merged id', chunkProblems.length === 0, chunkProblems.join('; ') || `${referencedChunks.length} chunks`)
const strayChunks = names.filter((name) => /^client\.[^/]+\.js$/u.test(name) && !referencedChunks.includes(name))
check('no stale chunks at package root', strayChunks.length === 0, strayChunks.join(', ') || 'clean')

// --- 6. local customisation markers (fork policy) --------------------------
check('no upstream changelog/star/feedback entries', !/settings\.(changelog|star|feedback)/u.test(clientSource))
const localeText = fs.readFileSync(`${BUNDLE}/locale/zh.json`, 'utf8') + fs.readFileSync(`${BUNDLE}/locale/en.json`, 'utf8')
check('locale has no upstream promotion entries', !/changelog|点个 Star|提 issue/u.test(localeText))

// --- 7. changelog and docs --------------------------------------------------
const changelog = fs.readFileSync(`${BUNDLE}/CHANGELOG.md`, 'utf8')
check('CHANGELOG has an entry for this version', changelog.includes(`## [${pkg.version}]`), pkg.version)
check('maintenance rules are shipped', fs.statSync(`${BUNDLE}/docs/MAINTENANCE.md`).size > 3000, `${fs.statSync(`${BUNDLE}/docs/MAINTENANCE.md`).size} bytes`)

// --- 8. generated artefacts are reproducible --------------------------------
try {
  execFileSync(process.execPath, [path.join(REPO, 'scripts', 'build-merged.mjs'), '--check'], { cwd: BUNDLE, stdio: 'pipe' })
  check('merged/ matches a fresh build from components', true)
} catch (error) {
  check('merged/ matches a fresh build from components', false, String(error.stderr || error.message).trim().split('\n')[0])
}

console.log('')
if (failures > 0) {
  console.log(`${failures} check(s) failed`)
  process.exit(1)
}
console.log('ALL MERGED ARTEFACT CHECKS PASSED')
