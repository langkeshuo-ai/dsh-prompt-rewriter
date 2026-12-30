// Host smoke test: the merged entry exposes all five feature sets, composes
// their Config schemas and registers every host route/hook exactly once.
// Run: node tests/test-host.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-prompt-merged-home-'))
process.env.DSH_HOME = dshHome

const plugin = await import('../index.js')

assert.equal(plugin.name, 'dsh-prompt-rewriter')
assert.deepEqual(plugin.inject, ['connection', 'webServer', 'agents', 'goals', 'sessionProjections'])

const keys = Object.keys(plugin.Config.dict || {})
assert.equal(keys.length, 115, 'Config must merge claude-style (91) + ask-guide (10) + prompt-rewriter (12) + a2ui (2) fields')
for (const key of [
  // Prompt Rewriter
  'useCustomModel', 'enhanceProvider', 'enhanceModel', 'referenceImages', 'referenceFiles',
  'referenceContext', 'shortcutEnabled', 'ruleSet', 'promptStyle', 'promptStructure',
  'referenceProject', 'customRules',
  // Ask Guide
  'enabled', 'triggerMode', 'maxClarifyRounds', 'watchTurns', 'briefConfirm', 'soundAlert',
  'brainProvider', 'brainModel', 'brainEffort', 'cardClaimWaitMs',
  // Claude Code Style
  'brand', 'brandName', 'sodium', 'homeLayout', 'messageActions', 'sessionPanel', 'billingCurrency', 'rewindCheckpoints',
  // A2UI
  'defaultEnabled', 'stateFile',
]) assert.ok(keys.includes(key), `missing Config key ${key}`)

const resolved = plugin.Config({})
const valueOf = (key) => (typeof resolved[key]?.get === 'function' ? resolved[key].get() : resolved[key])
assert.equal(valueOf('enabled'), true)
assert.equal(valueOf('triggerMode'), 'vague')
assert.equal(valueOf('maxClarifyRounds'), 3)
assert.equal(valueOf('soundAlert'), true)
assert.equal(valueOf('brand'), 'claude')
assert.equal(valueOf('defaultEnabled'), undefined, 'a2ui defaultEnabled is optional')
assert.equal(valueOf('stateFile'), undefined, 'a2ui stateFile is optional')

const overridden = plugin.Config({ enabled: false, brand: 'deepseek', ruleSet: 'intent-first', referenceImages: true, referenceContext: true, defaultEnabled: true, stateFile: null })
const overriddenOf = (key) => (typeof overridden[key]?.get === 'function' ? overridden[key].get() : overridden[key])
assert.equal(overriddenOf('enabled'), false)
assert.equal(overriddenOf('brand'), 'deepseek')
assert.equal(overriddenOf('ruleSet'), 'intent-first')
assert.equal(overriddenOf('referenceImages'), true)
assert.equal(overriddenOf('referenceContext'), true)
assert.equal(overriddenOf('defaultEnabled'), true)
assert.equal(overriddenOf('stateFile'), null)

// claude-style resolves its shipped JSON/fonts relative to its own package root.
const { packageRoot } = await import('../components/claude-style/lib/host/paths.js')
assert.equal(
  path.resolve(packageRoot()),
  path.join(root, 'components', 'claude-style'),
  'claude-style packageRoot() must resolve to components/claude-style (its package.json has the dsh field)',
)

const routes = []
const hooks = []
const tools = []
const promptSections = []
const skills = []
const commands = []
const registerFetch = (route) => { routes.push(`conn:${route.path}`); return () => {} }
const ctx = {
  fiber: { entry: { options: { id: 'dsh-prompt-rewriter', config: {} } } },
  connection: { fetch: { register: registerFetch } },
  webServer: { register: (route) => { routes.push(`web:${route.kind}:${route.path}`); return () => {} } },
  effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
  on(event) { hooks.push(event); return () => {} },
  inject(_names, callback) { return callback(ctx) },
  get(name) {
    if (name === 'sessions') return { get() { return null } }
    return undefined
  },
  logger: { info() {}, warn() {}, error() {}, debug() {} },
  settings: { configure() {}, update: async () => {} },
  tools: {
    register(spec) { tools.push(spec?.name ?? String(spec)); return () => {} },
    get() { return undefined },
  },
  systemPrompt: {
    section(spec) { promptSections.push(spec.name); return () => {} },
  },
  skills: {
    registerProvider(factory) {
      const provider = factory({ invalidate() {} })
      skills.push(provider?.name ?? 'provider')
      return () => {}
    },
    register(spec) { skills.push(spec.name); return () => {} },
  },
  commands: {
    register(spec) { commands.push(spec.name); return () => {} },
  },
}

plugin.apply(ctx, resolved)

for (const route of [
  'conn:/api/prompt-enhance/settings',
  'conn:/api/prompt-enhance/context-status',
  'conn:/api/prompt-enhance',
  'web:prefix:/dsh-help-me-to-ask',
  'web:prefix:/dsh-claude-style',
  'web:exact:/dsh-claude-style/prices',
  'web:exact:/dsh-claude-style/session-cost',
  'web:exact:/dsh-claude-style/appearance-overlays',
  'web:exact:/dsh-codex-continuity/api',
]) assert.ok(routes.includes(route), `missing route ${route}`)

for (const hook of ['agent/created', 'agent/disposed']) {
  assert.ok(hooks.includes(hook), `missing Ask Guide hook ${hook}`)
}
assert.ok(hooks.includes('session/disposed'), 'missing A2UI session/disposed hook')
for (const hook of ['session/event', 'goal/changed', 'agent/created', 'agent/error']) {
  assert.ok(hooks.includes(hook), `missing Continuity hook ${hook}`)
}
for (const tool of ['a2ui_render', 'a2ui_ask']) {
  assert.ok(tools.includes(tool), `missing A2UI tool ${tool}`)
}
for (const section of ['tool:a2ui', 'tool:a2ui:arch-graph']) {
  assert.ok(promptSections.includes(section), `missing A2UI system prompt section ${section}`)
}
assert.ok(skills.includes('dsh-genui-a2ui'), 'A2UI skill provider must be registered')
for (const command of ['a2ui', 'a2ui-answer']) {
  assert.ok(commands.includes(command), `missing A2UI command ${command}`)
}
assert.equal(new Set(routes).size, routes.length, 'routes must not be registered twice')
assert.ok(routes.length >= 25, `expected all five host halves to register routes, got ${routes.length}`)

console.log('PASS merged host: Config has 115 fields from five components; routes, tools, prompts, commands and hooks register once')
process.exit(0)
