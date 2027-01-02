/**
 * dsh-prompt-rewriter — merged Host half.
 *
 * One Loader row (`dsh-prompt-rewriter`) loads seven independently maintained
 * components from `components/`:
 *
 *   - Prompt Rewriter  — `components/prompt-rewriter/index.js`
 *   - Ask Guide        — `components/ask-guide/ask-guide-host.js`
 *   - Claude Code Style — `components/claude-style/lib/host/index.js`
 *   - A2UI             — `components/a2ui/lib/index.js`
 *   - Continuity Unified — `components/continuity/lib/index.js`
 *   - Fold Fix          — `components/fold-fix/lib/index.js` (Host no-op; client styles)
 *   - GEB Preset        — `components/geb-preset/index.js` (registers the `geb` agent preset)
 *
 * The Config schema is composed from each component's own Config.dict so an
 * upstream component update that adds or removes volatile fields is picked up
 * by the next build without editing this file. A2UI declares its two fields
 * with zod instead of schemastery, so its fields are mirrored here in
 * schemastery form (same names, same meaning) and the resolved values are
 * passed straight to `a2ui.apply`. Duplicate field names fail the import
 * loudly instead of silently shadowing one component's setting.
 *
 * Component switches
 * ------------------
 * Seven top-level volatile booleans (`enablePromptRewriter`, `enableAskGuide`,
 * `enableClaudeStyle`, `enableA2ui`, `enableContinuity`, `enableFoldFix`,
 * `enableGebPreset`; default `true`) let the
 * user turn ONE bundled component off without uninstalling the package. They
 * are volatile so the browser half receives them and both halves can react
 * without a DSH restart:
 *
 *   - Host: `loader/volatile-update` fires on this entry's fiber; the switch
 *     layer disposes or mounts the component's own child fiber.
 *   - Client: each switch is a `SyncedConfigRef`; the merged client subscribes
 *     and mounts/disposes the matching child fiber there.
 *
 * Each enabled component runs in its own Cordis child fiber (`ctx.plugin`), so
 * disposing it removes every route, hook, tool, slot and listener it registered
 * through its own `ctx` — the same cleanup a Loader row disable performs. A
 * component whose apply() throws only fails its own fiber; the others keep
 * running.
 *
 * Keep this file free of component-specific logic: update the components and
 * run `node scripts/build-merged.mjs`.
 */
import z from '@deepseek-ai/schemastery'
import * as rewriter from './components/prompt-rewriter/index.js'
import * as askGuide from './components/ask-guide/ask-guide-host.js'
import * as claudeStyle from './components/claude-style/lib/host/index.js'
import * as a2ui from './components/a2ui/lib/index.js'
import * as continuity from './components/continuity/lib/index.js'
import * as foldFix from './components/fold-fix/lib/index.js'
import * as gebPreset from './components/geb-preset/index.js'
import { Config as claudeStyleConfig } from './components/claude-style/lib/host/settings.js'

export const name = 'dsh-prompt-rewriter'

export const inject = [
	...new Set([
		...(rewriter.inject ?? []),
		...(askGuide.inject ?? []),
		...(claudeStyle.inject ?? []),
		...(a2ui.inject ?? []),
		...(continuity.inject ?? []),
		...(foldFix.inject ?? []),
		// gebPreset.inject (agentPresets) is deliberately NOT part of the top-level
		// inject: its child fiber declares it, so a profile without the preset
		// registry still loads the other six components.
	]),
]

// A2UI's Config is a zod schema (no .dict), so its two fields are declared here
// with the same names and semantics. They are plain (non-volatile) values, which
// is what a2ui.apply expects to read.
const a2uiConfigDict = {
	defaultEnabled: z
		.boolean()
		.description('A2UI: enable generative surfaces by default in new sessions'),
	stateFile: z
		.union([z.string(), z.const(null)])
		.description('A2UI: optional JSON file path to persist /a2ui on|off across Host restarts (null disables)'),
}

// One volatile switch per bundled component. Names never collide with a
// component field (checked below like every other source).
const switchDict = {
	enablePromptRewriter: z
		.boolean()
		.default(true)
		.volatile()
		.description('Component switch — Prompt Rewriter: composer enhance button and /api/prompt-enhance'),
	enableAskGuide: z
		.boolean()
		.default(true)
		.volatile()
		.description('Component switch — Ask Guide: pre-answer clarification cards, hooks and settings page'),
	enableClaudeStyle: z
		.boolean()
		.default(true)
		.volatile()
		.description('Component switch — Claude Code Style: Claude skin, composer extras, usage and cost widgets'),
	enableA2ui: z
		.boolean()
		.default(true)
		.volatile()
		.description('Component switch — A2UI: generative UI tools, /a2ui commands and composer controls'),
	enableContinuity: z
		.boolean()
		.default(true)
		.volatile()
		.description('Component switch — Continuity Unified: unified model picker and persistent mode'),
	enableFoldFix: z
		.boolean()
		.default(true)
		.volatile()
		.description('Component switch — Fold Fix: readable folded messages (no fade mask, fixed ink in user bubbles)'),
	enableGebPreset: z
		.boolean()
		.default(true)
		.volatile()
		.description('Component switch — GEB Preset: registers the GEB agent preset and its two skills'),
}

const fieldSources = [
	['switches', switchDict],
	['claude-style', claudeStyleConfig?.dict],
	['ask-guide', askGuide.Config?.dict],
	['prompt-rewriter', rewriter.Config?.dict],
	['a2ui', a2uiConfigDict],
]

const dict = {}
for (const [label, source] of fieldSources) {
	if (source === null || typeof source !== 'object') {
		throw new Error(`dsh-prompt-rewriter: ${label} component did not expose Config.dict`)
	}
	for (const [key, schema] of Object.entries(source)) {
		if (Object.prototype.hasOwnProperty.call(dict, key)) {
			throw new Error(`dsh-prompt-rewriter: duplicate Config key "${key}" from ${label} component`)
		}
		dict[key] = schema
	}
}

export const Config = z.object(dict)

/**
 * Read one component switch from the activation config. Volatile fields arrive
 * as references (`{ get() }`); plain booleans are accepted too (tests, older
 * hosts). Anything other than an explicit `false` counts as enabled so a
 * missing value never disables a component silently.
 *
 * @param config - activation config (merged Config instance).
 * @param key - switch field name.
 * @returns whether the component should run.
 */
function switchOn(config, key) {
	try {
		const value = config?.[key]
		const current = value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value
		return current !== false
	} catch {
		return true
	}
}

/** The seven bundled components and the switch that gates each one. */
function components() {
	return [
		['prompt-rewriter', 'enablePromptRewriter', rewriter],
		['ask-guide', 'enableAskGuide', askGuide],
		['claude-style', 'enableClaudeStyle', claudeStyle],
		['a2ui', 'enableA2ui', a2ui],
		['continuity', 'enableContinuity', continuity],
		['fold-fix', 'enableFoldFix', foldFix],
		['geb-preset', 'enableGebPreset', gebPreset],
	]
}

export function apply(ctx, config) {
	const mounted = new Map()
	const parentEntry = ctx?.fiber?.entry

	const bindEntry = (fiber) => {
		try {
			if (!fiber) return
			if (!fiber.entry && parentEntry) fiber.entry = parentEntry
			const parentOptions = parentEntry?.options
			if (fiber.entry && parentOptions) {
				if (!fiber.entry.options) fiber.entry.options = {}
				if (typeof parentOptions.id === 'string' && parentOptions.id.length > 0) fiber.entry.options.id = parentOptions.id
				if (parentOptions.config !== undefined) fiber.entry.options.config = parentOptions.config
			}
		} catch {}
	}

	const mount = (label, component) => {
		try {
			if (typeof ctx.plugin === 'function') {
				const fiber = ctx.plugin(
					{
						name: `${name}:${label}`,
						inject: component.inject ?? [],
						apply: (childCtx, childConfig) => {
							bindEntry(childCtx?.fiber)
							return component.apply(childCtx, childConfig)
						},
					},
					config,
				)
				// The client runtime may not attach the owning Loader entry to
				// child fibers the way the Host loader does; copy the parent row's
				// id and config so component code reading `ctx.fiber.entry` works.
				bindEntry(fiber)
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
		// No plugin registry on this context (minimal test doubles): run directly.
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
			const done = Promise.resolve(entry.fiber.dispose())
				.catch(() => {})
				.then(() => {
					if (pending.get(label) === done) pending.delete(label)
					try {
						sync()
					} catch {}
				})
			pending.set(label, done)
		} catch {}
	}

	const sync = () => {
		for (const [label, key, component] of components()) {
			// A disposed fiber tears down asynchronously; wait for it before
			// mounting the same component again so its routes, hooks, tools and
			// commands are never registered twice.
			if (pending.has(label)) continue
			const want = switchOn(config, key)
			const has = mounted.has(label)
			if (want && !has) mount(label, component)
			else if (!want && has) unmount(label)
		}
	}

	sync()

	// Volatile-only config changes keep this activation alive; the Loader emits
	// this event on the owning fiber's context with the changed paths.
	try {
		ctx.on('loader/volatile-update', () => {
			try {
				sync()
			} catch (error) {
				try {
					console.error('[dsh-prompt-rewriter] component switch sync failed:', error)
				} catch {}
			}
		})
	} catch {}

	// Unmounting the parent disposes child fibers through Cordis; this effect
	// only makes the teardown explicit for contexts that do not cascade.
	try {
		ctx.effect(
			() => () => {
				for (const label of [...mounted.keys()]) unmount(label)
			},
			'dsh-prompt-rewriter: component switches',
		)
	} catch {}
}
