/**
 * dsh-prompt-rewriter — merged Host half.
 *
 * One Loader row (`dsh-prompt-rewriter`) loads three independently maintained
 * components from `components/`:
 *
 *   - Prompt Rewriter  — `components/prompt-rewriter/index.js`
 *   - Ask Guide        — `components/ask-guide/ask-guide-host.js`
 *   - Claude Code Style — `components/claude-style/lib/host/index.js`
 *
 * The Config schema is composed from each component's own Config.dict so an
 * upstream component update that adds or removes volatile fields is picked up
 * by the next build without editing this file. Duplicate field names fail the
 * import loudly instead of silently shadowing one component's setting.
 *
 * Keep this file free of component-specific logic: update the components and
 * run `node scripts/build-merged.mjs`.
 */
import z from '@deepseek-ai/schemastery'
import * as rewriter from './components/prompt-rewriter/index.js'
import * as askGuide from './components/ask-guide/ask-guide-host.js'
import * as claudeStyle from './components/claude-style/lib/host/index.js'
import { Config as claudeStyleConfig } from './components/claude-style/lib/host/settings.js'

export const name = 'dsh-prompt-rewriter'

export const inject = [
	...new Set([
		...(rewriter.inject ?? []),
		...(askGuide.inject ?? []),
		...(claudeStyle.inject ?? []),
	]),
]

const fieldSources = [
	['claude-style', claudeStyleConfig?.dict],
	['ask-guide', askGuide.Config?.dict],
	['prompt-rewriter', rewriter.Config?.dict],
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
}
