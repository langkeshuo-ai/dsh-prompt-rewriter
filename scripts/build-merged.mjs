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
 *   - `components/fold-fix/`                       -> Fold Fix component (client-only styles)
 *   - `components/geb-preset/`                     -> GEB preset (Host-only preset definition + skills)
 *
 * Generated files (never edit by hand; run this script instead):
 *   - `merged/client.js`            composed browser factory (7 plugins in one module)
 *   - `merged/client.<name>.js`     Claude Style + A2UI feature chunks, re-registered
 *                                   under the merged module id `dsh-prompt-rewriter`
 *   - `merged/components/**`        runtime copies of the seven components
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

// Fold Fix (dsh-fold-fix) is a client-only module: its factory builds
// `module.exports` with `{ inject: [], apply }`, where apply injects one <style>
// element and a MutationObserver that repaints unreadable ink inside user
// bubbles. The Host half is a no-op. Its body declares module/exports itself,
// so the IIFE only returns that module object.
const foldFixSource = readLf(path.join(REPO, 'components', 'fold-fix', 'lib', 'client.js'))
const foldFixBody = extractFactory(foldFixSource, {
  marker: 'factory: (require) => {',
  tail: '\n  }\n});\n',
  label: 'fold-fix lib/client.js',
})
if (!foldFixBody.includes('return module.exports;')) throw new Error('fold-fix: factory must return module.exports')
if (!foldFixBody.includes("var STYLE_ID = 'dsh-fold-fix'")) throw new Error('fold-fix: STYLE_ID marker missing')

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
 *   - Fold Fix (components/fold-fix/lib/client.js)
 *   - GEB preset (Host-only: a no-op client stub keeps its switch row visible)
 * plus the merged-level "Components" panel and per-component switch layer.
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
		const __foldFix = (() => {
${foldFixBody}
		})();
		// GEB preset is Host-only (registered with ctx.agentPresets.register in
		// merged/index.js). Its client half is a no-op so the switch layer still
		// tracks it like every other component and the panel lists it.
		const __gebPreset = { inject: [], apply() {} };

		// ------------------------------------------------------------------
		// Merged-level component switches.
		//
		// Seven volatile Config booleans (enablePromptRewriter, enableAskGuide,
		// enableClaudeStyle, enableA2ui, enableContinuity, enableFoldFix,
		// enableGebPreset; default true) reach this module as SyncedConfigRefs.
		// Each enabled component runs in its own Cordis child fiber so turning a
		// switch off disposes everything that component registered; turning it
		// back on mounts a fresh fiber.
		// The switches panel itself is never gated, so a component can always
		// be turned back on. It registers into plugins.bundle.settings (a
		// list slot rendered before the component rows), NOT into the keyed
		// plugins.bundle.config slot: a keyed cell renders only its lowest
		// priority entry and A2UI already owns the dsh-prompt-rewriter key
		// there for its composer-toggle settings.
		// ------------------------------------------------------------------
		const __SWITCH_NS = 'dsh-prompt-rewriter.components'
		const __SWITCH_ROW_ID = '${MERGED_ID}'
		const __COMPONENTS = [
			['prompt-rewriter', 'enablePromptRewriter', __rewriter],
			['ask-guide', 'enableAskGuide', __askGuide],
			['claude-style', 'enableClaudeStyle', __claudeStyle],
			['a2ui', 'enableA2ui', __a2ui],
			['continuity', 'enableContinuity', __continuity],
			['fold-fix', 'enableFoldFix', __foldFix],
			['geb-preset', 'enableGebPreset', __gebPreset],
		]
		const __SWITCH_DICTIONARIES = {
			en: {
				title: 'Components',
				hint: 'Turn one bundled component off without uninstalling the package. Changes apply immediately; each component keeps its own settings.',
				readonly: 'This configuration is read-only right now, so the switches cannot be changed.',
				on: 'On',
				off: 'Off',
				'component.prompt-rewriter': 'Prompt Rewriter',
				'component.prompt-rewriter.hint': 'Composer button that rewrites a draft into an executable prompt in place, without sending it.',
				'component.ask-guide': 'Ask Guide',
				'component.ask-guide.hint': 'Asks for missing details before the first answer and turns the answers into a task sheet.',
				'component.claude-style': 'Claude Code Style',
				'component.claude-style.hint': 'Claude-style skin, composer extras, usage and cost widgets.',
				'component.a2ui': 'A2UI',
				'component.a2ui.hint': 'Generative UI surfaces, the a2ui_render and a2ui_ask tools, and the /a2ui command.',
				'component.continuity': 'Continuity Unified',
				'component.continuity.hint': 'Unified model picker in the composer and persistent mode.',
				'component.fold-fix': 'Fold Fix',
				'component.fold-fix.hint': 'Keeps folded long messages readable: removes the fade mask and repaints dark text inside user bubbles.',
				'component.geb-preset': 'GEB Preset',
				'component.geb-preset.hint': 'Registers the "GEB 分形法典" agent preset with the geb-engineering and windows-admin-broker skills.',
			},
			zh: {
				title: '组件开关',
				hint: '不用卸载整个插件包，就能单独关闭其中一个组件。切换后立即生效；各组件自己的设置保持不变。',
				readonly: '当前配置不可写，开关为只读。',
				on: '已开启',
				off: '已关闭',
				'component.prompt-rewriter': '提示词增强',
				'component.prompt-rewriter.hint': '输入框旁的按钮：把半成品草稿原地改写成可执行的提示词，只改不发送。',
				'component.ask-guide': 'Ask Guide',
				'component.ask-guide.hint': '回答前先追问缺失信息，并把回答整理成任务单。',
				'component.claude-style': 'Claude Code Style',
				'component.claude-style.hint': 'Claude 风格皮肤、输入框增强、用量与费用小组件。',
				'component.a2ui': 'A2UI',
				'component.a2ui.hint': '生成式交互界面、a2ui_render 与 a2ui_ask 工具，以及 /a2ui 命令。',
				'component.continuity': 'Continuity Unified',
				'component.continuity.hint': '输入框里的统一模型选择器与持续模式。',
				'component.fold-fix': '折叠修复',
				'component.fold-fix.hint': '让折叠的长消息保持可读：去掉渐变遮罩，修正用户气泡里看不清的深色文字。',
				'component.geb-preset': 'GEB 预设',
				'component.geb-preset.hint': '注册「GEB 分形法典」Agent 预设，附带 geb-engineering 与 windows-admin-broker 技能。',
			},
		}
		const __SWITCH_TOKENS = {
			text: 'var(--dsw-alias-label-primary, currentColor)',
			secondary: 'var(--dsw-alias-label-secondary, currentColor)',
			caption: 'var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary, currentColor))',
			border: 'var(--dsw-alias-border-l2, var(--dsw-alias-border-l3, rgba(127,127,127,.35)))',
			cardFill: 'var(--dsw-alias-settings-card-fill, var(--dsw-alias-interactive-bg-secondary, transparent))',
			cardStroke: 'var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l1, transparent))',
			accent: 'var(--dsw-alias-state-business-primary, #4d6bfe)',
			off: 'var(--dsw-alias-border-l3, rgba(127,127,127,.45))',
			radiusMd: 'var(--dsw-radius-md, 8px)',
			radiusLg: 'var(--dsw-radius-xl, 12px)',
		}

		/** Read one volatile switch from the activation config; only an explicit false disables. */
		function __switchOn(config, key) {
			try {
				const value = config ? config[key] : undefined
				const current = value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value
				return current !== false
			} catch {
				return true
			}
		}

		/** Renders only on this bundle's detail page; other bundles get nothing. */
		function __ComponentsPanel(props) {
			const subject = props ? props.subject : undefined
			const pkg = subject && subject.kind === 'bundle' ? subject.pkg : undefined
			if (!pkg || pkg.name !== '${MERGED_ID}') return null
			return require('react').createElement(__ComponentsCard, props)
		}

		/** Merged-level "Components" card shown in the plugin detail page before the row list. */
		function __ComponentsCard(props) {
			const React = require('react')
			const h = React.createElement
			const scope = props ? props.scope : undefined
			const t = props && typeof props.t === 'function' ? props.t : (key) => key
			const readSnapshot = () => {
				try {
					return scope && typeof scope.getSnapshot === 'function' ? scope.getSnapshot() : undefined
				} catch {
					return undefined
				}
			}
			const [snapshot, setSnapshot] = React.useState(readSnapshot)
			const [busy, setBusy] = React.useState(false)
			React.useEffect(() => {
				if (!scope || typeof scope.subscribe !== 'function') return undefined
				let alive = true
				const update = () => {
					if (!alive) return
					try {
						setSnapshot(readSnapshot())
					} catch {}
				}
				update()
				let dispose
				try {
					dispose = scope.subscribe(update)
				} catch {}
				return () => {
					alive = false
					try {
						dispose?.()
					} catch {}
				}
			}, [scope])
			const state = snapshot || {}
			const values = state.value || state.base || {}
			const writable = state.writable === true && scope !== undefined && scope !== null && typeof scope.mutate === 'function'
			const toggle = (key, next) => {
				if (!writable || busy) return
				setBusy(true)
				Promise.resolve()
					.then(() => scope.mutate([{ op: 'set', path: [key], value: next }]))
					.catch(() => {})
					.then(() => {
						setBusy(false)
					})
			}
			const cardStyle = {
				border: '0.5px solid ' + __SWITCH_TOKENS.cardStroke,
				background: __SWITCH_TOKENS.cardFill,
				borderRadius: __SWITCH_TOKENS.radiusLg,
				padding: '12px 14px',
				display: 'flex',
				flexDirection: 'column',
				gap: 10,
				color: __SWITCH_TOKENS.text,
			}
			const titleStyle = { margin: 0, fontSize: 14, lineHeight: '22px', fontWeight: 500 }
			const hintStyle = { margin: 0, fontSize: 12, lineHeight: '18px', color: __SWITCH_TOKENS.caption }
			const rowStyle = { display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }
			const rowTextStyle = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: '1 1 160px' }
			const labelStyle = { fontSize: 13, lineHeight: '20px', fontWeight: 400 }
			const switchStyle = (on) => ({
				position: 'relative',
				flexShrink: 0,
				width: 34,
				height: 20,
				padding: 0,
				border: 'none',
				borderRadius: 999,
				background: on ? __SWITCH_TOKENS.accent : __SWITCH_TOKENS.off,
				cursor: writable && !busy ? 'pointer' : 'default',
				opacity: writable ? (busy ? 0.6 : 1) : 0.55,
				transition: 'background-color .12s ease',
			})
			const knobStyle = (on) => ({
				position: 'absolute',
				top: 2,
				left: on ? 16 : 2,
				width: 16,
				height: 16,
				borderRadius: 999,
				background: '#fff',
				transition: 'left .12s ease',
				pointerEvents: 'none',
			})
			const rows = __COMPONENTS.map(([label, key]) => {
				const on = values[key] !== false
				const name = t('component.' + label)
				return h(
					'div',
					{ key, style: rowStyle, 'data-component-switch': label },
					h(
						'div',
						{ style: rowTextStyle },
						h('div', { style: labelStyle }, name),
						h('div', { style: hintStyle }, t('component.' + label + '.hint')),
					),
					h(
						'button',
						{
							type: 'button',
							role: 'switch',
							'aria-checked': on ? 'true' : 'false',
							'aria-label': name + ': ' + t(on ? 'on' : 'off'),
							title: t(on ? 'on' : 'off'),
							disabled: !writable || busy,
							style: switchStyle(on),
							onClick: () => toggle(key, !on),
						},
						h('span', { style: knobStyle(on) }),
					),
				)
			})
			return h(
				'div',
				{ style: cardStyle, 'data-dsh-prompt-rewriter-switches': '' },
				h('div', { style: titleStyle }, t('title')),
				h('p', { style: hintStyle }, t('hint')),
				...rows,
				writable ? null : h('p', { style: hintStyle }, t('readonly')),
			)
		}

		return {
			name: '${MERGED_ID}',
			inject: [...new Set([
				...(__rewriter.inject ?? []),
				...(__askGuide.inject ?? []),
				...(__claudeStyle.inject ?? []),
				...(__a2ui.inject ?? []),
				...(__continuity.inject ?? []),
				...(__foldFix.inject ?? []),
				...(__gebPreset.inject ?? []),
			])],
			apply(ctx, config) {
				const mounted = new Map()
				let parentEntry
				try {
					parentEntry = ctx && ctx.fiber ? ctx.fiber.entry : undefined
				} catch {}

				const mount = (label, component) => {
					try {
						if (typeof ctx.plugin === 'function') {
							const fiber = ctx.plugin({
								name: '${MERGED_ID}:' + label,
								inject: component.inject ?? [],
								apply: (childCtx, childConfig) => component.apply(childCtx, childConfig),
							}, config)
							try {
								if (!fiber.entry && parentEntry) fiber.entry = parentEntry
							} catch {}
							mounted.set(label, { fiber })
							Promise.resolve(fiber).catch((error) => {
								try {
									console.error('[dsh-prompt-rewriter] ' + label + ' failed to apply:', error)
								} catch {}
							})
							return
						}
					} catch (error) {
						try {
							console.error('[dsh-prompt-rewriter] ' + label + ' failed to mount:', error)
						} catch {}
						return
					}
					// Context without a plugin registry (minimal hosts/tests): apply inline.
					try {
						component.apply(ctx, config)
						mounted.set(label, { direct: true })
					} catch (error) {
						try {
							console.error('[dsh-prompt-rewriter] ' + label + ' failed to apply:', error)
						} catch {}
					}
				}

				const pending = new Map()

				const unmount = (label) => {
					const entry = mounted.get(label)
					if (entry === undefined) return
					mounted.delete(label)
					if (entry.fiber === undefined) return
					try {
						const done = Promise.resolve(entry.fiber.dispose()).catch(() => {}).then(() => {
							if (pending.get(label) === done) pending.delete(label)
							try {
								sync()
							} catch {}
						})
						pending.set(label, done)
					} catch {}
				}

				const sync = () => {
					for (const [label, key, component] of __COMPONENTS) {
						// A disposed fiber tears down asynchronously; wait for it
						// before mounting the same component again so its routes,
						// slots and listeners are never registered twice.
						if (pending.has(label)) continue
						const want = __switchOn(config, key)
						const has = mounted.has(label)
						if (want && !has) mount(label, component)
						else if (!want && has) unmount(label)
					}
				}

				// Switches panel: always mounted, independent of the switches themselves.
				try {
					if (ctx.locale && typeof ctx.locale.register === 'function') {
						ctx.effect(() => {
							try {
								return ctx.locale.register(__SWITCH_NS, __SWITCH_DICTIONARIES)
							} catch (error) {
								try {
									console.warn('[dsh-prompt-rewriter] component switch locale namespace already registered; reusing it', error)
								} catch {}
								return () => {}
							}
						}, 'dsh-prompt-rewriter: component switch dictionaries')
					}
					const t = ctx.locale && typeof ctx.locale.bind === 'function' ? ctx.locale.bind(__SWITCH_NS) : (key) => key
					let scope
					try {
						scope = ctx.configForms && typeof ctx.configForms.get === 'function' ? ctx.configForms.get(__SWITCH_ROW_ID) : undefined
					} catch {
						scope = undefined
					}
					if (ctx.slots && typeof ctx.slots.inject === 'function' && typeof ctx.slots.register === 'function') {
						ctx.effect(
							() =>
								ctx.slots.inject('plugins.bundle.settings', () =>
									ctx.slots.register(
										{
											name: 'plugins.bundle.settings',
											id: '${MERGED_ID}.switches',
											order: 10,
											locale: __SWITCH_NS,
											inject: () => ({ scope, t }),
										},
										__ComponentsPanel,
									),
								),
							'dsh-prompt-rewriter: component switches',
						)
					}
				} catch (error) {
					try {
						console.warn('[dsh-prompt-rewriter] component switches panel unavailable', error)
					} catch {}
				}

				sync()

				// Live reaction to volatile switch values synced from the Host.
				const offs = []
				for (const [, key] of __COMPONENTS) {
					try {
						const ref = config ? config[key] : undefined
						if (ref && typeof ref.subscribe === 'function') {
							offs.push(ref.subscribe(() => {
								try {
									sync()
								} catch (error) {
									try {
										console.error('[dsh-prompt-rewriter] component switch sync failed:', error)
									} catch {}
								}
							}))
						}
					} catch {}
				}
				try {
					ctx.effect(
						() => () => {
							for (const off of offs) {
								try {
									off()
								} catch {}
							}
							for (const label of [...mounted.keys()]) unmount(label)
						},
						'dsh-prompt-rewriter: component switches',
					)
				} catch {}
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

// 4f. Fold Fix host half (a no-op; its client is composed above) and manifest.
const foldFixRoot = path.join(REPO, 'components', 'fold-fix')
copyFile(path.join(foldFixRoot, 'lib', 'index.js'), 'components/fold-fix/lib/index.js')
copyFile(path.join(foldFixRoot, 'package.json'), 'components/fold-fix/package.json')

// 4g. GEB preset (Host-only): the preset definition module, its component
// wrapper and the skills directory it hands to dsh-skill-filesystem. Skills
// must sit beside preset.js because preset.js resolves ./skills from its own
// module URL.
const gebRoot = path.join(REPO, 'components', 'geb-preset')
copyFile(path.join(gebRoot, 'index.js'), 'components/geb-preset/index.js')
copyFile(path.join(gebRoot, 'preset.js'), 'components/geb-preset/preset.js')
copyFile(path.join(gebRoot, 'README.md'), 'components/geb-preset/README.md')
copyTree(path.join(gebRoot, 'skills'), 'components/geb-preset/skills', (rel) => rel.endsWith('.md'))
// Skills are Markdown: normalise CRLF to LF so the shipped copy is byte-identical
// regardless of how the working tree was checked out.
for (const rel of [...fileOutputs.keys()]) {
  if (rel.startsWith('components/geb-preset/skills/')) {
    fileOutputs.set(rel, Buffer.from(fileOutputs.get(rel).toString('utf8').replace(/\r\n/gu, '\n')))
  }
}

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
  foldFix: JSON.parse(read(path.join(REPO, 'components', 'fold-fix', 'package.json'))).version,
  // Source snapshot version of @local/dsh-geb-preset (private bundle, no package.json shipped).
  gebPreset: '1.0.0',
}
const mergedPkg = JSON.parse(read(path.join(MERGED, 'package.json')))
console.log(`built merged/client.js (${Buffer.byteLength(clientOutput)} bytes, sha256 ${sha256(clientOutput).slice(0, 16)})`)
console.log(`copied ${chunkOutputs.size} feature chunks: ${[...chunkOutputs.keys()].join(', ')}`)
console.log(`copied ${fileOutputs.size} component files into merged/components/`)
console.log(`components: prompt-rewriter ${componentVersions.promptRewriter}, ask-guide ${componentVersions.askGuide}, claude-style ${componentVersions.claudeStyle}, a2ui ${componentVersions.a2ui}, continuity ${componentVersions.continuity}, fold-fix ${componentVersions.foldFix}, geb-preset ${componentVersions.gebPreset}`)
console.log(`merged package version: ${mergedPkg.version}`)
