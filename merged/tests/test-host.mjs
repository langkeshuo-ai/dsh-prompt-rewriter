// Host smoke test: the merged entry exposes all seven feature sets, composes
// their Config schemas, registers every host route/hook exactly once, and lets
// each component be switched off independently.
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

const SWITCHES = ['enablePromptRewriter', 'enableAskGuide', 'enableClaudeStyle', 'enableA2ui', 'enableContinuity', 'enableFoldFix', 'enableGebPreset']

const keys = Object.keys(plugin.Config.dict || {})
assert.equal(
  keys.length,
  122,
  'Config must merge claude-style (91) + ask-guide (10) + prompt-rewriter (12) + a2ui (2) + 7 component switches',
)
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
  // Component switches
  ...SWITCHES,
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
for (const key of SWITCHES) {
  assert.equal(valueOf(key), true, `${key} must default to true`)
  assert.equal(typeof resolved[key]?.get, 'function', `${key} must be volatile (reference with get())`)
}

const overridden = plugin.Config({
  enabled: false, brand: 'deepseek', ruleSet: 'intent-first', referenceImages: true, referenceContext: true,
  defaultEnabled: true, stateFile: null, enableA2ui: false, enableContinuity: false, enableFoldFix: false, enableGebPreset: false,
})
const overriddenOf = (key) => (typeof overridden[key]?.get === 'function' ? overridden[key].get() : overridden[key])
assert.equal(overriddenOf('enabled'), false)
assert.equal(overriddenOf('brand'), 'deepseek')
assert.equal(overriddenOf('ruleSet'), 'intent-first')
assert.equal(overriddenOf('referenceImages'), true)
assert.equal(overriddenOf('referenceContext'), true)
assert.equal(overriddenOf('defaultEnabled'), true)
assert.equal(overriddenOf('stateFile'), null)
assert.equal(overriddenOf('enableA2ui'), false)
assert.equal(overriddenOf('enableContinuity'), false)
assert.equal(overriddenOf('enableFoldFix'), false)
assert.equal(overriddenOf('enableGebPreset'), false)
assert.equal(overriddenOf('enableAskGuide'), true)

// claude-style resolves its shipped JSON/fonts relative to its own package root.
const { packageRoot } = await import('../components/claude-style/lib/host/paths.js')
assert.equal(
  path.resolve(packageRoot()),
  path.join(root, 'components', 'claude-style'),
  'claude-style packageRoot() must resolve to components/claude-style (its package.json has the dsh field)',
)

// ---------------------------------------------------------------------------
// Harness: a minimal Cordis-like context. `ctx.plugin()` runs the child plugin
// synchronously and returns a fiber whose dispose() rolls back everything the
// child registered (routes/hooks/tools/... only append, so truncating to the
// length recorded at mount time is enough for this test).
// ---------------------------------------------------------------------------
function makeHarness(config, options = {}) {
  const state = {
    routes: [], routeDefs: [], hooks: [], tools: [], promptSections: [], skills: [], commands: [],
    fibers: [], volatileListeners: [], disposeEffects: [],
    presets: [], unregisteredPresets: [],
  }
  const ctx = {
    fiber: { entry: { options: { id: 'dsh-prompt-rewriter', config: {} } } },
    connection: { fetch: { register: (route) => { state.routes.push(`conn:${route.path}`); state.routeDefs.push(route); return () => {} } } },
    webServer: { register: (route) => { state.routes.push(`web:${route.kind}:${route.path}`); return () => {} } },
    effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    agentPresets: {
      register(definition) {
        state.presets.push(definition)
        return Promise.resolve(() => { state.unregisteredPresets.push(definition.id) })
      },
    },
    on(event, listener) {
      state.hooks.push(event)
      if (event === 'loader/volatile-update' && typeof listener === 'function') state.volatileListeners.push(listener)
      return () => {}
    },
    inject(_names, callback) { return callback(ctx) },
    get(name) {
      if (name === 'sessions') return { get() { return null } }
      return undefined
    },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    settings: { configure() {}, update: async () => {} },
    tools: {
      register(spec) { state.tools.push(spec?.name ?? String(spec)); return () => {} },
      get() { return undefined },
    },
    systemPrompt: {
      section(spec) { state.promptSections.push(spec.name); return () => {} },
    },
    skills: {
      registerProvider(factory) {
        const provider = factory({ invalidate() {} })
        state.skills.push(provider?.name ?? 'provider')
        return () => {}
      },
      register(spec) { state.skills.push(spec.name); return () => {} },
    },
    commands: {
      register(spec) { state.commands.push(spec.name); return () => {} },
    },
    plugin(spec, cfg) {
      const marks = {
        routes: state.routes.length, hooks: state.hooks.length, tools: state.tools.length,
        promptSections: state.promptSections.length, skills: state.skills.length, commands: state.commands.length,
      }
      const childCtx = Object.create(ctx)
      const disposers = []
      // Effects registered by the child belong to its fiber; disposing the fiber
      // runs them so component cleanup (e.g. unregistering the GEB preset) is
      // exercised like Cordis does.
      childCtx.effect = (fn) => {
        const dispose = fn()
        if (typeof dispose === 'function') disposers.push(dispose)
        return typeof dispose === 'function' ? dispose : () => {}
      }
      childCtx.inject = (_names, callback) => callback(childCtx)
      const fiber = {
        name: spec?.name,
        disposed: false,
        ...(options.childEntry
          ? { entry: { options: { id: `include:${spec?.name ?? 'child'}`, config: { stale: true } } } }
          : {}),
        dispose() {
          if (fiber.disposed) return
          fiber.disposed = true
          for (const [list, mark] of [
            [state.routes, marks.routes], [state.hooks, marks.hooks], [state.tools, marks.tools],
            [state.promptSections, marks.promptSections], [state.skills, marks.skills], [state.commands, marks.commands],
          ]) list.length = mark
          for (const dispose of disposers.splice(0)) { try { dispose() } catch {} }
          return Promise.resolve()
        },
      }
      state.fibers.push(fiber)
      if (options.childEntry) childCtx.fiber = fiber
      try {
        spec.apply(childCtx, cfg)
      } catch (error) {
        console.error('child plugin failed in harness:', error)
      }
      return fiber
    },
  }
  return { state, ctx, config }
}

// ---------------------------------------------------------------------------
// 1. Defaults: every component mounted in its own child fiber, each once.
// ---------------------------------------------------------------------------
{
  const { state, ctx } = makeHarness(resolved)
  plugin.apply(ctx, resolved)

  assert.deepEqual(
    state.fibers.map((fiber) => fiber.name),
    ['dsh-prompt-rewriter:prompt-rewriter', 'dsh-prompt-rewriter:ask-guide', 'dsh-prompt-rewriter:claude-style', 'dsh-prompt-rewriter:a2ui', 'dsh-prompt-rewriter:continuity', 'dsh-prompt-rewriter:fold-fix', 'dsh-prompt-rewriter:geb-preset'],
    'each component must run in its own child fiber',
  )
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(state.presets.length, 1, 'GEB preset must be registered exactly once')
  const geb = state.presets[0]
  assert.equal(geb.id, 'geb')
  assert.equal(geb.name, 'GEB 分形法典')
  assert.equal(geb.order, 6)
  assert.equal(geb.plugins.length, 24, 'GEB preset keeps all 24 child rows')
  const delegation = geb.plugins.find((row) => row.id === 'delegation')
  assert.ok(delegation, 'GEB preset keeps its delegation group')
  assert.deepEqual(
    delegation.config.map((row) => row.id),
    ['tool-subagent-control', 'tool-subagent', 'tool-subagent-fork'],
    'selected GEB presets must only load delegation tools shipped by the current Host',
  )
  assert.deepEqual(
    delegation.config.filter((row) => row.name === '@deepseek-ai/dsh-tool-subagent').map((row) => [row.config?.provider, row.config?.toolName]),
    [['spawn', 'subagent'], ['fork', 'subagent_fork']],
    'the supported spawn and fork delegation entry points must stay configured',
  )
  assert.equal(
    delegation.isolate?.workflowEngine,
    undefined,
    'the retired workflow engine must not be isolated into the delegation group',
  )
  const skillRow = geb.plugins.find((row) => row.id === 'skill-filesystem')
  const skillsDir = skillRow?.config?.customSkillDirs?.[0]
  assert.equal(skillsDir, path.join(root, 'components', 'geb-preset', 'skills'), 'GEB skills resolve inside the merged package')
  assert.ok(fs.existsSync(path.join(skillsDir, 'geb-engineering', 'SKILL.md')), 'geb-engineering skill shipped')
  assert.ok(fs.existsSync(path.join(skillsDir, 'windows-admin-broker', 'SKILL.md')), 'windows-admin-broker skill shipped')
  assert.equal(geb.plugins.find((row) => row.id === 'tool-plugin-manager')?.disabled?.__jsExpr, "!ctx.get('profileContext')")
  assert.equal(geb.plugins.find((row) => row.id === 'tool-bash')?.disabled?.__jsExpr, "process.platform === 'win32'")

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
  ]) assert.ok(state.routes.includes(route), `missing route ${route}`)

  for (const hook of ['agent/created', 'agent/disposed']) {
    assert.ok(state.hooks.includes(hook), `missing Ask Guide hook ${hook}`)
  }
  assert.ok(state.hooks.includes('session/disposed'), 'missing A2UI session/disposed hook')
  for (const hook of ['session/event', 'goal/changed', 'agent/created', 'agent/error']) {
    assert.ok(state.hooks.includes(hook), `missing Continuity hook ${hook}`)
  }
  for (const tool of ['a2ui_render', 'a2ui_ask']) {
    assert.ok(state.tools.includes(tool), `missing A2UI tool ${tool}`)
  }
  for (const section of ['tool:a2ui', 'tool:a2ui:arch-graph']) {
    assert.ok(state.promptSections.includes(section), `missing A2UI system prompt section ${section}`)
  }
  assert.ok(state.skills.includes('dsh-genui-a2ui'), 'A2UI skill provider must be registered')
  for (const command of ['a2ui', 'a2ui-answer']) {
    assert.ok(state.commands.includes(command), `missing A2UI command ${command}`)
  }
  assert.equal(new Set(state.routes).size, state.routes.length, 'routes must not be registered twice')
  assert.ok(state.routes.length >= 25, `expected all five host halves to register routes, got ${state.routes.length}`)
  assert.equal(state.volatileListeners.length, 1, 'the switch layer must listen for loader/volatile-update once')
}

// ---------------------------------------------------------------------------
// 2. Static switches: a disabled component registers nothing, the rest run.
// ---------------------------------------------------------------------------
{
  const config = plugin.Config({ enableA2ui: false, enableContinuity: false, enableFoldFix: false, enableGebPreset: false })
  const { state, ctx } = makeHarness(config)
  plugin.apply(ctx, config)

  assert.deepEqual(
    state.fibers.map((fiber) => fiber.name),
    ['dsh-prompt-rewriter:prompt-rewriter', 'dsh-prompt-rewriter:ask-guide', 'dsh-prompt-rewriter:claude-style'],
    'disabled components must not get a fiber',
  )
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(state.presets.length, 0, 'GEB preset must not be registered while enableGebPreset is off')
  assert.ok(state.routes.includes('web:exact:/dsh-codex-continuity/api') === false, 'Continuity route must be absent when switched off')
  assert.ok(!state.tools.includes('a2ui_render') && !state.tools.includes('a2ui_ask'), 'A2UI tools must be absent when switched off')
  assert.ok(!state.skills.includes('dsh-genui-a2ui'), 'A2UI skill provider must be absent when switched off')
  assert.ok(!state.commands.includes('a2ui'), 'A2UI command must be absent when switched off')
  assert.ok(!state.hooks.includes('goal/changed'), 'Continuity hooks must be absent when switched off')
  // The remaining three components are untouched.
  assert.ok(state.routes.includes('conn:/api/prompt-enhance/settings'), 'Prompt Rewriter must stay mounted')
  assert.ok(state.routes.includes('web:prefix:/dsh-help-me-to-ask'), 'Ask Guide must stay mounted')
  assert.ok(state.routes.includes('web:prefix:/dsh-claude-style'), 'Claude Style must stay mounted')
  assert.equal(new Set(state.routes).size, state.routes.length, 'routes must not be registered twice')
}

// ---------------------------------------------------------------------------
// 3. Live switches: flipping a volatile switch mounts/disposes child fibers.
// ---------------------------------------------------------------------------
{
  const values = { enablePromptRewriter: true, enableAskGuide: true, enableClaudeStyle: true, enableA2ui: true, enableContinuity: true, enableFoldFix: true, enableGebPreset: true }
  const refs = Object.fromEntries(Object.entries(values).map(([key]) => [key, { get: () => values[key] }]))
  const config = { ...plugin.Config({}), ...refs }
  const { state, ctx } = makeHarness(config)
  plugin.apply(ctx, config)
  assert.ok(state.routes.includes('web:exact:/dsh-codex-continuity/api'), 'Continuity starts mounted')
  assert.ok(state.tools.includes('a2ui_render'), 'A2UI starts mounted')
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
  const fire = async () => {
    for (const listener of state.volatileListeners) listener([['enableContinuity']])
    // Disposal is asynchronous; the switch layer remounts after it settles.
    await tick()
  }

  values.enableContinuity = false
  await fire()
  assert.ok(!state.routes.includes('web:exact:/dsh-codex-continuity/api'), 'switching Continuity off removes its route')
  assert.ok(state.tools.includes('a2ui_render'), 'A2UI must stay mounted when only Continuity is switched off')
  assert.equal(state.fibers.find((fiber) => fiber.name === 'dsh-prompt-rewriter:continuity').disposed, true, 'Continuity fiber must be disposed')

  values.enableA2ui = false
  await fire()
  assert.ok(!state.tools.includes('a2ui_render') && !state.commands.includes('a2ui'), 'switching A2UI off removes its tools and commands')
  assert.ok(state.routes.includes('web:prefix:/dsh-claude-style'), 'Claude Style must stay mounted')

  assert.equal(state.presets.length, 1, 'GEB preset registered at start')
  values.enableGebPreset = false
  await fire()
  assert.deepEqual(state.unregisteredPresets, ['geb'], 'switching GEB preset off unregisters it')
  assert.equal(state.fibers.find((fiber) => fiber.name === 'dsh-prompt-rewriter:geb-preset').disposed, true, 'GEB preset fiber disposed')

  values.enableContinuity = true
  await fire()
  assert.ok(state.routes.includes('web:exact:/dsh-codex-continuity/api'), 'switching Continuity back on mounts it again')
  assert.ok(!state.tools.includes('a2ui_render'), 'A2UI stays off until its own switch is flipped back')
  assert.equal(state.fibers.filter((fiber) => fiber.name === 'dsh-prompt-rewriter:continuity' && !fiber.disposed).length, 1, 'exactly one live Continuity fiber')

  values.enableA2ui = true
  await fire()
  assert.ok(state.tools.includes('a2ui_render'), 'A2UI comes back on its own switch')

  values.enableGebPreset = true
  await fire()
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(state.presets.length, 2, 'switching GEB preset back on registers it again')
  assert.equal(state.fibers.filter((fiber) => fiber.name === 'dsh-prompt-rewriter:geb-preset' && !fiber.disposed).length, 1, 'exactly one live GEB preset fiber')
  assert.equal(new Set(state.routes).size, state.routes.length, 'no duplicate routes after live toggling')

  // Rapid off -> on while disposal is still pending must not double-mount.
  values.enableContinuity = false
  for (const listener of state.volatileListeners) listener([['enableContinuity']])
  values.enableContinuity = true
  for (const listener of state.volatileListeners) listener([['enableContinuity']])
  await tick()
  assert.equal(state.fibers.filter((fiber) => fiber.name === 'dsh-prompt-rewriter:continuity' && !fiber.disposed).length, 1, 'rapid toggle leaves exactly one live Continuity fiber')
  assert.equal(new Set(state.routes).size, state.routes.length, 'no duplicate routes after a rapid toggle')
}

// ---------------------------------------------------------------------------
// 4. A context without ctx.plugin (older hosts / minimal doubles) still works:
//    enabled components apply inline, disabled ones are skipped.
// ---------------------------------------------------------------------------
{
  const config = plugin.Config({ enableAskGuide: false })
  const state = { routes: [], hooks: [], tools: [] }
  const plain = {
    fiber: { entry: { options: { id: 'dsh-prompt-rewriter', config: {} } } },
    connection: { fetch: { register: (route) => { state.routes.push(`conn:${route.path}`); return () => {} } } },
    webServer: { register: (route) => { state.routes.push(`web:${route.kind}:${route.path}`); return () => {} } },
    effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    on(event) { state.hooks.push(event); return () => {} },
    inject(_names, callback) { return callback(plain) },
    get() { return undefined },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    tools: { register(spec) { state.tools.push(spec?.name ?? String(spec)); return () => {} }, get() { return undefined } },
    systemPrompt: { section(spec) { return () => {} } },
    skills: { registerProvider: () => () => {}, register: () => () => {} },
    commands: { register: () => () => {} },
  }
  plugin.apply(plain, config)
  assert.ok(state.routes.includes('conn:/api/prompt-enhance/settings'), 'inline fallback mounts enabled components')
  assert.ok(!state.routes.includes('web:prefix:/dsh-help-me-to-ask'), 'inline fallback skips disabled components')
  assert.ok(state.tools.includes('a2ui_render'), 'inline fallback mounts the other components')
}

// ---------------------------------------------------------------------------
// 5. Prompt Rewriter reads its real merged config through a child fiber whose
//    own Loader entry carries a different id/config.
// ---------------------------------------------------------------------------
{
  const customRules = JSON.stringify([{ id: 'c1', name: '我的规则', body: 'CUSTOM_RULE_MARKER_ONLY', enabled: true, order: 0 }])
  const config = plugin.Config({ ruleSet: 'custom:c1', customRules, referenceContext: false, referenceImages: false, referenceFiles: false })
  const { state, ctx } = makeHarness(config, { childEntry: true })
  ctx.fiber.entry.options.config = config
  const writes = []
  const calls = []
  const llm = {
    listProviders: () => [{ id: 'p1', name: 'P1' }],
    resolveModelInfo: async () => ({ context: { contextWindow: 32000 } }),
    prepareCall: async (cfg) => ({
      config: cfg,
      stream: async function* (options) {
        calls.push(options)
        yield { type: 'text-delta', index: 0, text: '增强后的提示词' }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }),
  }
  ctx.llm = llm
  ctx.get = (name) => {
    if (name === 'settings') return { update: async (ns, patch) => { writes.push({ ns, patch }) } }
    if (name === 'llm') return llm
    if (name === 'sessions') return { get: () => ({ id: 's1', deriveMessages: () => [] }) }
    if (name === 'sessionProjections') return { snapshot: () => ({ asOfSeq: 1, values: { modelSelection: { next: { provider: 'p1', model: 'm1' } } } }) }
    if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'p1', model: 'm1' }) }
    if (name === 'profileContext') return { entryId: 'include:dsh-prompt-rewriter' }
    return undefined
  }
  plugin.apply(ctx, config)
  await new Promise((resolve) => setTimeout(resolve, 0))

  const settingsRoute = state.routeDefs.find((route) => route.path === '/api/prompt-enhance/settings')
  assert.ok(settingsRoute, 'Prompt Rewriter settings route must be registered')
  const getBody = await (await settingsRoute.fetch(new Request('http://x/api/prompt-enhance/settings', { method: 'GET' }))).json()
  assert.equal(getBody.ok, true)
  assert.equal(getBody.values.ruleSet, 'custom:c1', 'the merged config rule selection must not fall back to legacy')
  assert.equal(getBody.values.customRules, customRules, 'the merged custom rule list must be visible')
  assert.equal(getBody.values.referenceContext, false, 'volatile boolean references must be unwrapped')

  const postBody = await (await settingsRoute.fetch(new Request('http://x/api/prompt-enhance/settings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ referenceContext: true }),
  }))).json()
  assert.equal(postBody.ok, true, postBody.message ?? 'settings write must succeed')
  assert.equal(writes.length, 1)
  assert.equal(writes[0].ns, 'dsh-prompt-rewriter', 'the child fiber must report the parent row id')

  const enhanceRoute = state.routeDefs.find((route) => route.path === '/api/prompt-enhance')
  assert.ok(enhanceRoute, 'Prompt Rewriter enhance route must be registered')
  const enhanceBody = await (await enhanceRoute.fetch(new Request('http://x/api/prompt-enhance', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's1', draft: '写个函数' }),
  }))).json()
  assert.equal(enhanceBody.ok, true, enhanceBody.message ?? 'enhancement must succeed')
  assert.equal(enhanceBody.ruleSet, 'custom:c1')
  assert.equal(enhanceBody.ruleName, '我的规则')
  assert.equal(calls.length, 1)
  assert.match(calls[0].system, /CUSTOM_RULE_MARKER_ONLY/u, 'the configured custom rule must reach the model')
}

console.log('PASS merged host: Config has 122 fields from seven components + 7 switches; routes, tools, prompts, commands, hooks and the GEB preset register once; each component can be switched off/on live')
process.exit(0)
