#!/usr/bin/env node
/**
 * Build the all-in-one merged plugin under `merged/`.
 *
 * Sources (all inside this repository):
 *   - root `index.js`, `client.js`, `*-rules.mjs`  -> Prompt Rewriter component
 *   - `components/ask-guide/`                      -> Ask Guide component
 *   - `components/claude-style/`                   -> Claude Code Style component
 *   - `components/a2ui/`                           -> A2UI generative UI component
 *   - `components/continuity/`                     -> Continuity Unified component
 *
 * Generated files (never edit by hand; run this script instead):
 *   - `merged/client.js`            composed browser factory (5 plugins in one module)
 *   - `merged/client.<name>.js`     Claude Style + A2UI feature chunks, re-registered
 *                                   under the merged module id `dsh-prompt-rewriter`
 *   - `merged/components/**`        runtime copies of the five components
 *
 * Usage: node scripts/build-merged.mjs [--check]
 *   --check  build into memory and fail if the files on disk differ (no writes).
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MERGED = path.join(REPO, 'merged')
const COMPONENTS = path.join(MERGED, 'components')
const CHECK_ONLY = process.argv.includes('--check')

const MERGED_ID = 'dsh-prompt-rewriter'
const CLAUDE_ID = 'dsh-claude-style'
const CHUNK_FILE_RE = /^client\.[A-Za-z0-9][A-Za-z0-9._-]*\.js$/

const read = (file) => fs.readFileSync(file, 'utf8')
// Line endings are normalised to LF before composing: .gitattributes checks the
// repository out with LF on every platform, so the build must not depend on
// whether a component snapshot happened to be saved with CRLF.
const readLf = (file) => read(file).replace(/\r\n/gu, '\n')
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex')

function extractFactory(source, { marker, tail, label }) {
  const start = source.indexOf(marker)
  if (start < 0) throw new Error(`${label}: factory marker not found: ${marker}`)
  if (!source.endsWith(tail)) {
    throw new Error(`${label}: unexpected tail (expected ${JSON.stringify(tail)}, got ${JSON.stringify(source.slice(-60))})`)
  }
  return source.slice(start + marker.length, source.length - tail.length)
}

// ---------------------------------------------------------------------------
// 1. Read the three browser factories.
// ---------------------------------------------------------------------------
const rewriterSource = readLf(path.join(REPO, 'client.js'))
const askSource = readLf(path.join(REPO, 'components', 'ask-guide', 'ask-guide-client.js'))
const claudeSource = readLf(path.join(REPO, 'components', 'claude-style', 'lib', 'client.js'))

const rewriterBody = extractFactory(rewriterSource, {
  marker: 'factory(require) {',
  tail: '\n\t},\n});\n',
  label: 'prompt-rewriter client.js',
})

let askBody = extractFactory(askSource, {
  marker: 'factory(require) {',
  tail: '\n  },\n})\n',
  label: 'ask-guide-client.js',
})
// Ask Guide's config form must bind to the merged Loader row.
const askRowMarker = "const ROW_ID = 'dsh-help-me-to-ask'"
if (!askBody.includes(askRowMarker)) throw new Error('ask-guide: ROW_ID marker missing')
askBody = askBody.replace(askRowMarker, `const ROW_ID = '${MERGED_ID}'`)

// Ask Guide registers the locale namespace `dsh-help-me-to-ask`. If a
// standalone copy of Ask Guide is still mounted in the same profile (for
// example through the ds-bot bundle), DSH throws on the duplicate namespace and
// that error would abort the whole merged apply(). Reuse the existing namespace
// instead of failing so the rest of Ask Guide still mounts.
const askLocaleMarker = "ctx.effect(() => ctx.locale.register(NS, DICTIONARIES), 'dsh-help-me-to-ask: dictionaries')"
if (!askBody.includes(askLocaleMarker)) throw new Error('ask-guide: locale register marker missing')
askBody = askBody.replace(askLocaleMarker, `ctx.effect(() => {
          try {
            return ctx.locale.register(NS, DICTIONARIES)
          } catch (error) {
            try {
              console.warn('[dsh-prompt-rewriter] Ask Guide locale namespace already registered; reusing it', error)
            } catch {}
            return () => {}
          }
        }, 'dsh-help-me-to-ask: dictionaries')`)

// Claude Style's client ends with a sourceMappingURL comment after the loader wrapper.
const claudeWithoutMap = claudeSource.replace(/\/\/# sourceMappingURL=client\.js\.map\s*$/u, '')
const claudeBody = extractFactory(claudeWithoutMap, {
  marker: 'factory: (require) => {',
  tail: '\n  },\n})\n',
  label: 'claude-style lib/client.js',
})

// A2UI's client is a CommonJS factory that returns module.exports. Its body
// declares `var module` / `var exports` itself, so the wrapper only has to
// return that module object from the IIFE.
const a2uiSource = readLf(path.join(REPO, 'components', 'a2ui', 'lib', 'client.js'))
const a2uiRawBody = extractFactory(a2uiSource, {
  marker: 'factory: (require) => {',
  tail: '\nreturn module.exports; } });',
  label: 'a2ui lib/client.js',
})
// A2UI registers its native plugin-manager settings under its own bundle name.
// Inside the merged package that key must be the merged Loader row id, otherwise
// the plugin manager never renders the A2UI settings section.
const a2uiKeyMarker = 'key:`dsh-genui-a2ui`'
if (!a2uiRawBody.includes(a2uiKeyMarker)) throw new Error('a2ui: plugins.bundle.config key marker missing')
const a2uiBody = a2uiRawBody.replace(a2uiKeyMarker, `key:\`${MERGED_ID}\``)

// Continuity Unified's client is a classic loader module whose factory returns
// `{ inject, apply }`. Its CSS hides the option items inside the model menu with
// `:not([data-plugin="dsh-codex-continuity"])`. Continuity registers no option
// items of its own (it only occupies `conversation.input.model`), so the rule
// effectively hides every `[data-slot-item]` there. Inside the merged package
// all merged slot items share `data-plugin="dsh-prompt-rewriter"`, so keeping
// the exclusion would stop hiding Claude Style's option items; drop it.
const continuitySource = readLf(path.join(REPO, 'components', 'continuity', 'lib', 'client.js'))
let continuityBody = extractFactory(continuitySource, {
  marker: 'factory(require) {',
  tail: '\n  },\n})\n',
  label: 'continuity lib/client.js',
})
const continuityOptionsMarker = ':not([data-plugin="dsh-codex-continuity"])'
if (!continuityBody.includes(continuityOptionsMarker)) throw new Error('continuity: model options selector marker missing')
continuityBody = continuityBody.split(continuityOptionsMarker).join('')

// Continuity registers the locale namespace `modelGlance`. A standalone copy of
// Continuity Unified (or ModelGlance) still mounted in the same profile would
// make DSH throw on the duplicate namespace and abort Continuity's apply();
// reuse the existing namespace instead, like Ask Guide does.
const continuityLocaleMarker = "ctx.effect(() => ctx.locale.register(Glance.NS, { zh: Glance.zh, en: Glance.en }), 'continuity-model: dictionaries')"
if (!continuityBody.includes(continuityLocaleMarker)) throw new Error('continuity: locale register marker missing')
continuityBody = continuityBody.replace(continuityLocaleMarker, `ctx.effect(() => {
        try {
          return ctx.locale.register(Glance.NS, { zh: Glance.zh, en: Glance.en })
        } catch (error) {
          try {
            console.warn('[dsh-prompt-rewriter] Continuity locale namespace already registered; reusing it', error)
          } catch {}
          return () => {}
        }
      }, 'continuity-model: dictionaries')`)

// ---------------------------------------------------------------------------
// 2. Compose the merged client module.
// ---------------------------------------------------------------------------
const clientOutput = `/* Generated by scripts/build-merged.mjs — do not edit.
 * One DSH client module composing:
 *   - Prompt Rewriter (root client.js)
 *   - Ask Guide (components/ask-guide/ask-guide-client.js)
 *   - Claude Code Style (components/claude-style/lib/client.js)
 *   - A2UI (components/a2ui/lib/client.js)
 *   - Continuity Unified (components/continuity/lib/client.js)
 * Rebuild with: node scripts/build-merged.mjs
 */
window.__ModuleLoader__.load({
	id: '${MERGED_ID}',
	factory(require) {
		const __rewriter = (() => {
${rewriterBody}
		})();
		const __askGuide = (() => {
${askBody}
		})();
		const __claudeStyle = (() => {
${claudeBody}
		})();
		const __a2ui = (() => {
${a2uiBody}
			return module.exports;
		})();
		const __continuity = (() => {
${continuityBody}
		})();
		return {
			name: '${MERGED_ID}',
			inject: [...new Set([
				...(__rewriter.inject ?? []),
				...(__askGuide.inject ?? []),
				...(__claudeStyle.inject ?? []),
				...(__a2ui.inject ?? []),
				...(__continuity.inject ?? []),
			])],
			apply(ctx, config) {
				// Isolate the five components: if one apply() throws (for example a
				// duplicate locale namespace left by a standalone copy of the same
				// plugin), the others still mount instead of the whole module failing.
				for (const [name, component] of [
					['prompt-rewriter', __rewriter],
					['ask-guide', __askGuide],
					['claude-style', __claudeStyle],
					['a2ui', __a2ui],
					['continuity', __continuity],
				]) {
					try {
						component.apply(ctx, config);
					} catch (error) {
						try {
							console.error('[dsh-prompt-rewriter] ' + name + ' failed to apply:', error);
						} catch {}
					}
				}
			},
		};
	},
});
`

// ---------------------------------------------------------------------------
// 3. Collect Claude Style and A2UI feature chunks.
// ---------------------------------------------------------------------------
const claudeLib = path.join(REPO, 'components', 'claude-style', 'lib')
const referencedChunks = [...new Set([...claudeSource.matchAll(/chunk:"(client\.[^"]+\.js)"/g)].map((m) => m[1]))].sort()
if (referencedChunks.length === 0) throw new Error('claude-style: no feature chunks referenced in lib/client.js')
const chunkOutputs = new Map()
for (const name of referencedChunks) {
  if (!CHUNK_FILE_RE.test(name)) throw new Error(`claude-style: bad chunk name ${name}`)
  const file = path.join(claudeLib, name)
  if (!fs.existsSync(file)) throw new Error(`claude-style: referenced chunk missing on disk: lib/${name}`)
  let text = readLf(file)
  const header = `id: "${CLAUDE_ID}"`
  if (!text.slice(0, 400).includes(header)) throw new Error(`claude-style: chunk ${name} does not register id "${CLAUDE_ID}"`)
  text = text.slice(0, 400).replace(header, `id: "${MERGED_ID}"`) + text.slice(400)
  chunkOutputs.set(name, text)
}

// A2UI ships its lazy chunks beside lib/client.js. They keep their names
// (client.runtime.js, client.streaming.js, client.echarts.js, client.mermaid.js)
// and must be re-registered under the merged module id like every other chunk.
const A2UI_ID = 'dsh-genui-a2ui'
const a2uiLib = path.join(REPO, 'components', 'a2ui', 'lib')
const a2uiChunks = ['client.runtime.js', 'client.streaming.js', 'client.echarts.js', 'client.mermaid.js']
for (const name of a2uiChunks) {
  if (!CHUNK_FILE_RE.test(name)) throw new Error(`a2ui: bad chunk name ${name}`)
  if (chunkOutputs.has(name)) throw new Error(`a2ui: chunk name collides with claude-style: ${name}`)
  const file = path.join(a2uiLib, name)
  if (!fs.existsSync(file)) throw new Error(`a2ui: chunk missing on disk: lib/${name}`)
  let text = readLf(file)
  const header = `id: "${A2UI_ID}"`
  if (!text.slice(0, 400).includes(header)) throw new Error(`a2ui: chunk ${name} does not register id "${A2UI_ID}"`)
  text = text.slice(0, 400).replace(header, `id: "${MERGED_ID}"`) + text.slice(400)
  chunkOutputs.set(name, text)
}

// ---------------------------------------------------------------------------
// 4. Prepare the runtime component copies.
// ---------------------------------------------------------------------------
const fileOutputs = new Map() // relative path under merged/ -> string content
const copyFile = (src, rel) => {
  if (!fs.existsSync(src)) throw new Error(`missing source file: ${path.relative(REPO, src)}`)
  fileOutputs.set(rel, fs.readFileSync(src))
}
const copyTree = (srcDir, relDir, filter = () => true) => {
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      const rel = path.relative(srcDir, abs).split(path.sep).join('/')
      if (entry.isDirectory()) {
        walk(abs)
      } else if (entry.isFile() && filter(rel)) {
        fileOutputs.set(`${relDir}/${rel}`, fs.readFileSync(abs))
      }
    }
  }
  walk(srcDir)
}

// 4a. Prompt Rewriter host component (client is composed above, not shipped twice).
for (const name of ['index.js', 'legacy-rules.mjs', 'intent-first-rules.mjs', 'workbuddy-rules.mjs']) {
  copyFile(path.join(REPO, name), `components/prompt-rewriter/${name}`)
}

// 4b. Ask Guide host component.
for (const name of ['ask-guide-host.js', 'LICENSE.ask-guide']) {
  copyFile(path.join(REPO, 'components', 'ask-guide', name), `components/ask-guide/${name}`)
}

// 4c. Claude Style host component + runtime assets. Its package.json must stay
// beside lib/ because its host code resolves the package root by finding a
// package.json with a `dsh` field (packageRoot() in lib/host/paths.js).
const claudeRoot = path.join(REPO, 'components', 'claude-style')
copyFile(path.join(claudeRoot, 'package.json'), 'components/claude-style/package.json')
copyFile(path.join(claudeRoot, 'LICENSE'), 'components/claude-style/LICENSE')
copyFile(path.join(claudeRoot, 'README.md'), 'components/claude-style/README.md')
copyTree(path.join(claudeRoot, 'lib', 'host'), 'components/claude-style/lib/host')
copyTree(path.join(claudeRoot, 'lib', 'assets'), 'components/claude-style/lib/assets')
copyTree(path.join(claudeRoot, 'lib', 'fonts'), 'components/claude-style/lib/fonts')
for (const name of ['claude-mark.svg', 'model-descriptions.json', 'peakrate-catalog.json', 'prices.json']) {
  copyFile(path.join(claudeRoot, 'lib', name), `components/claude-style/lib/${name}`)
}
copyTree(path.join(claudeRoot, 'docs'), 'components/claude-style/docs', (rel) =>
  rel === 'NOTICE.md' || rel === 'THIRD_PARTY_NOTICES.md' || rel === 'MASCOT-PACKS.md' || rel === 'CHANGELOG.md')
copyTree(path.join(claudeRoot, 'packages'), 'components/claude-style/packages', (rel) => /(^|\/)LICENSE[^/]*$/u.test(rel))

// 4d. A2UI host component (its client and lazy chunks are composed above) plus
// provenance and licence files. Its host reads no files relative to the package.
const a2uiRoot = path.join(REPO, 'components', 'a2ui')
copyFile(path.join(a2uiRoot, 'lib', 'index.js'), 'components/a2ui/lib/index.js')
copyFile(path.join(a2uiRoot, 'package.json'), 'components/a2ui/package.json')
copyFile(path.join(a2uiRoot, 'LICENSE'), 'components/a2ui/LICENSE')
copyFile(path.join(a2uiRoot, 'THIRD_PARTY_NOTICES.md'), 'components/a2ui/THIRD_PARTY_NOTICES.md')

// 4e. Continuity Unified host component (its client is composed above). Its
// host reads ../package.json for its build version, so package.json must sit
// beside lib/.
const continuityRoot = path.join(REPO, 'components', 'continuity')
copyFile(path.join(continuityRoot, 'lib', 'index.js'), 'components/continuity/lib/index.js')
copyFile(path.join(continuityRoot, 'package.json'), 'components/continuity/package.json')
copyFile(path.join(continuityRoot, 'LICENSE'), 'components/continuity/LICENSE')
copyFile(path.join(continuityRoot, 'LICENSE-MODELGLANCE'), 'components/continuity/LICENSE-MODELGLANCE')
copyFile(path.join(continuityRoot, 'NOTICE-UNIFIED.md'), 'components/continuity/NOTICE-UNIFIED.md')
copyFile(path.join(continuityRoot, 'README.md'), 'components/continuity/README.md')

// ---------------------------------------------------------------------------
// 5. Write (or verify) the generated files.
// ---------------------------------------------------------------------------
const generated = new Map()
generated.set('client.js', Buffer.from(clientOutput))
for (const [name, text] of chunkOutputs) generated.set(name, Buffer.from(text))
for (const [rel, buf] of fileOutputs) generated.set(rel, buf)

function listGeneratedOnDisk() {
  const out = []
  const walk = (dir, rel) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      const r = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) walk(abs, r)
      else if (entry.isFile()) out.push(r)
    }
  }
  for (const name of fs.existsSync(MERGED) ? fs.readdirSync(MERGED) : []) {
    if (name === 'client.js' || CHUNK_FILE_RE.test(name)) out.push(name)
  }
  walk(COMPONENTS, 'components')
  return out
}

const problems = []
if (CHECK_ONLY) {
  const disk = new Set(listGeneratedOnDisk())
  for (const [rel, buf] of generated) {
    const abs = path.join(MERGED, rel)
    if (!fs.existsSync(abs)) problems.push(`missing: merged/${rel}`)
    else if (!fs.readFileSync(abs).equals(buf)) problems.push(`out of date: merged/${rel}`)
    disk.delete(rel)
  }
  for (const rel of disk) problems.push(`stale: merged/${rel}`)
  if (problems.length > 0) {
    console.error('merged/ is out of date. Run: node scripts/build-merged.mjs')
    for (const p of problems) console.error('  - ' + p)
    process.exit(1)
  }
  console.log(`OK merged/ is up to date (client.js ${sha256(clientOutput).slice(0, 16)}, ${chunkOutputs.size} chunks)`)
  process.exit(0)
}

// Clean previously generated outputs (never touches static files under merged/).
// Old outputs are moved out of the tree first and only then deleted best-effort:
// some sandboxed shells wrap fs.rmSync with a trash helper that can time out,
// and a failed cleanup must never leave merged/ half-deleted.
fs.mkdirSync(MERGED, { recursive: true })
const staleDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-merged-stale-'))
for (const name of fs.readdirSync(MERGED)) {
  if (name === 'client.js' || CHUNK_FILE_RE.test(name)) {
    fs.renameSync(path.join(MERGED, name), path.join(staleDir, name))
  }
}
if (fs.existsSync(COMPONENTS)) fs.renameSync(COMPONENTS, path.join(staleDir, 'components'))
try {
  fs.rmSync(staleDir, { recursive: true, force: true })
} catch {
  // Best effort: the stale copy lives in the OS temp directory.
}

for (const [rel, buf] of generated) {
  const abs = path.join(MERGED, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, buf)
}

// ---------------------------------------------------------------------------
// 6. Summary.
// ---------------------------------------------------------------------------
const componentVersions = {
  promptRewriter: JSON.parse(read(path.join(REPO, 'package.json'))).version,
  askGuide: /const VERSION = '([^']+)'/.exec(read(path.join(REPO, 'components', 'ask-guide', 'ask-guide-host.js')))?.[1] ?? '?',
  claudeStyle: JSON.parse(read(path.join(REPO, 'components', 'claude-style', 'package.json'))).version,
  a2ui: JSON.parse(read(path.join(REPO, 'components', 'a2ui', 'package.json'))).version,
  continuity: JSON.parse(read(path.join(REPO, 'components', 'continuity', 'package.json'))).version,
}
const mergedPkg = JSON.parse(read(path.join(MERGED, 'package.json')))
console.log(`built merged/client.js (${Buffer.byteLength(clientOutput)} bytes, sha256 ${sha256(clientOutput).slice(0, 16)})`)
console.log(`copied ${chunkOutputs.size} feature chunks: ${[...chunkOutputs.keys()].join(', ')}`)
console.log(`copied ${fileOutputs.size} component files into merged/components/`)
console.log(`components: prompt-rewriter ${componentVersions.promptRewriter}, ask-guide ${componentVersions.askGuide}, claude-style ${componentVersions.claudeStyle}, a2ui ${componentVersions.a2ui}, continuity ${componentVersions.continuity}`)
console.log(`merged package version: ${mergedPkg.version}`)
