/**
 * dsh-prompt-rewriter — merged Host half.
 *
 * One Loader row (`dsh-prompt-rewriter`) loads five independently maintained
 * components from `components/`:
 *
 *   - Prompt Rewriter  — `components/prompt-rewriter/index.js`
 *   - Ask Guide        — `components/ask-guide/ask-guide-host.js`
 *   - Claude Code Style — `components/claude-style/lib/host/index.js`
 *   - A2UI             — `components/a2ui/lib/index.js`
 *   - Continuity Unified — `components/continuity/lib/index.js`
 *
 * The Config schema is composed from each component's own Config.dict so an
 * upstream component update that adds or removes volatile fields is picked up
 * by the next build without editing this file. A2UI declares its two fields
 * with zod instead of schemastery, so its fields are mirrored here in
 * schemastery form (same names, same meaning) and the resolved values are
 * passed straight to `a2ui.apply`. Duplicate field names fail the import
 * loudly instead of silently shadowing one component's setting.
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
import { Config as claudeStyleConfig } from './components/claude-style/lib/host/settings.js'

export const name = 'dsh-prompt-rewriter'

export const inject = [
	...new Set([
		...(rewriter.inject ?? []),
		...(askGuide.inject ?? []),
		...(claudeStyle.inject ?? []),
		...(a2ui.inject ?? []),
		...(continuity.inject ?? []),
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

const fieldSources = [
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

export function apply(ctx, config) {
	rewriter.apply(ctx, config)
	askGuide.apply(ctx, config)
	claudeStyle.apply(ctx, config)
	a2ui.apply(ctx, config)
	continuity.apply(ctx)
}
