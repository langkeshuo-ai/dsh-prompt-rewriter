// Verification for the merged all-in-one package (Prompt Rewriter + Ask Guide + Claude Code Style + A2UI + Continuity Unified + Fold Fix + GEB Preset).
// Run: node tests/test-merge.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repo = path.resolve(root, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const cordis = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8')
const clientSource = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
const hostSource = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
const claudeClientSource = fs.readFileSync(path.join(repo, 'components', 'claude-style', 'lib', 'client.js'), 'utf8')

// ---------------------------------------------------------------------------
// Manifest / bundle wiring
// ---------------------------------------------------------------------------
assert.equal(pkg.name, 'dsh-prompt-rewriter')
assert.match(pkg.version, /^\d+\.\d+\.\d+-local\.\d+$/u, 'merged local version must stay valid semver')
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.ok(pkg.dsh.engines.dsh.includes('0.2.2-rc.3'), 'engine floor covers claude-style')
for (const service of [
  '@deepseek-ai/dsh-client-ui-conversation',
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-client-ui-settings',
]) assert.ok(pkg.dsh.client.inject.includes(service), `missing dsh.client.inject ${service}`)
assert.equal(pkg.dsh.client.platform, 'web')
assert.equal(pkg.dsh.client.immediately, true)

assert.equal((cordis.match(/- id: dsh-prompt-rewriter/g) || []).length, 1, 'exactly one merged Loader row')
assert.equal((cordis.match(/- id: dsh-claude-style/g) || []).length, 0, 'no standalone claude-style row')
assert.equal((cordis.match(/- id: dsh-help-me-to-ask/g) || []).length, 0, 'no standalone Ask Guide row')

for (const file of [
  'client.js', 'index.js', 'components/prompt-rewriter/index.js',
  'components/prompt-rewriter/legacy-rules.mjs', 'components/prompt-rewriter/intent-first-rules.mjs',
  'components/prompt-rewriter/workbuddy-rules.mjs',
  'components/ask-guide/ask-guide-host.js', 'components/ask-guide/LICENSE.ask-guide',
  'components/claude-style/package.json', 'components/claude-style/lib/host/index.js',
  'components/claude-style/lib/prices.json', 'components/claude-style/lib/peakrate-catalog.json',
  'components/claude-style/lib/model-descriptions.json',
  'components/claude-style/packages/client/src/features/sodium/LICENSE',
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
  'LICENSE', 'LICENSE.claude-style', 'LICENSE.ask-guide', 'LICENSE.prompt-rewriter', 'LICENSE.a2ui',
  'NOTICE.md', 'docs/MAINTENANCE.md',
]) {
  assert.ok(fs.existsSync(path.join(root, file)), `missing shipped file ${file}`)
}
assert.ok(pkg.files.includes('client.*.js'), 'chunk glob must be packed')
assert.ok(pkg.files.includes('components/claude-style/lib/host/*.js'), 'claude-style host must be packed')
assert.ok(pkg.files.includes('components/claude-style/packages/client/src/features/sodium/LICENSE'), 'PolyForm Shield licence must be packed')
assert.ok(pkg.files.includes('components/geb-preset/skills/geb-engineering/SKILL.md'), 'GEB main skill must be packed')
assert.ok(pkg.files.includes('components/geb-preset/skills/geb-engineering/references/*.md'), 'GEB reference skills must be packed')
assert.ok(pkg.files.includes('components/geb-preset/skills/windows-admin-broker/SKILL.md'), 'GEB admin skill must be packed')
assert.ok(pkg.files.includes('components/fold-fix/lib/index.js'), 'fold-fix host must be packed')

// ---------------------------------------------------------------------------
// Feature chunks must sit beside client.js and register under the merged id.
// ---------------------------------------------------------------------------
const referencedChunks = (() => {
  const found = new Set()
  const queue = [clientSource]
  while (queue.length > 0) {
    const src = queue.shift()
    for (const match of src.matchAll(/(?:chunk:"|\.\/)(client\.[A-Za-z0-9._-]+\.js)/g)) {
      const name = match[1]
      if (found.has(name)) continue
      found.add(name)
      const file = path.join(root, name)
      if (fs.existsSync(file)) queue.push(fs.readFileSync(file, 'utf8'))
    }
  }
  return [...found].sort()
})()
assert.ok(referencedChunks.length >= 13, 'claude-style + a2ui chunk list discovered')
for (const name of ['client.runtime.js', 'client.streaming.js', 'client.echarts.js', 'client.mermaid.js']) {
  assert.ok(referencedChunks.includes(name), `a2ui chunk ${name} must be referenced by the merged client`)
}
for (const name of referencedChunks) {
  const file = path.join(root, name)
  assert.ok(fs.existsSync(file), `missing chunk ${name} beside client.js`)
  const head = fs.readFileSync(file, 'utf8').slice(0, 400)
  assert.ok(head.includes('id: "dsh-prompt-rewriter"'), `${name} must register under dsh-prompt-rewriter`)
  assert.ok(head.includes(`chunk: "${name}"`), `${name} must keep its chunk name`)
  assert.ok(!head.includes('id: "dsh-claude-style"'), `${name} still registers under the old claude-style id`)
  assert.ok(!head.includes('id: "dsh-genui-a2ui"'), `${name} still registers under the old a2ui id`)
}

// ---------------------------------------------------------------------------
// Host entry composition
// ---------------------------------------------------------------------------
for (const marker of [
  "import * as rewriter from './components/prompt-rewriter/index.js'",
  "import * as askGuide from './components/ask-guide/ask-guide-host.js'",
  "import * as claudeStyle from './components/claude-style/lib/host/index.js'",
  "import * as a2ui from './components/a2ui/lib/index.js'",
  "import * as continuity from './components/continuity/lib/index.js'",
  "import * as foldFix from './components/fold-fix/lib/index.js'",
  "import * as gebPreset from './components/geb-preset/index.js'",
  'export const name = \'dsh-prompt-rewriter\'',
  'export const Config = z.object(dict)',
  // Component switches: volatile fields + child-fiber gating.
  'enablePromptRewriter: z',
  'enableAskGuide: z',
  'enableClaudeStyle: z',
  'enableA2ui: z',
  'enableContinuity: z',
  'enableFoldFix: z',
  'enableGebPreset: z',
  '.volatile()',
  "ctx.plugin(",
  "loader/volatile-update",
  "['prompt-rewriter', 'enablePromptRewriter', rewriter]",
  "['ask-guide', 'enableAskGuide', askGuide]",
  "['claude-style', 'enableClaudeStyle', claudeStyle]",
  "['a2ui', 'enableA2ui', a2ui]",
  "['continuity', 'enableContinuity', continuity]",
  "['fold-fix', 'enableFoldFix', foldFix]",
  "['geb-preset', 'enableGebPreset', gebPreset]",
  'component.apply(childCtx, childConfig)',
  'dsh-prompt-rewriter: component switches',
]) assert.ok(hostSource.includes(marker), `host marker missing: ${marker}`)

// ---------------------------------------------------------------------------
// Composed client module
// ---------------------------------------------------------------------------
for (const marker of [
  "window.__ModuleLoader__.load({",
  "id: 'dsh-prompt-rewriter'",
  'const __rewriter = (() => {',
  'const __askGuide = (() => {',
  'const __claudeStyle = (() => {',
  'const __a2ui = (() => {',
  'const __continuity = (() => {',
  'const __foldFix = (() => {',
  'const __gebPreset = { inject: [], apply() {} };',
  "const ROW_ID = 'dsh-prompt-rewriter'",
  '/dsh-help-me-to-ask',
  '/api/prompt-enhance',
  '/dsh-codex-continuity/api',
  // Component switch layer: five gated child fibers + merged-level panel.
  "const __SWITCH_NS = 'dsh-prompt-rewriter.components'",
  "['prompt-rewriter', 'enablePromptRewriter', __rewriter]",
  "['ask-guide', 'enableAskGuide', __askGuide]",
  "['claude-style', 'enableClaudeStyle', __claudeStyle]",
  "['a2ui', 'enableA2ui', __a2ui]",
  "['continuity', 'enableContinuity', __continuity]",
  "['fold-fix', 'enableFoldFix', __foldFix]",
  "['geb-preset', 'enableGebPreset', __gebPreset]",
  'function __ComponentsPanel(props)',
  "if (!pkg || pkg.name !== 'dsh-prompt-rewriter') return null",
  'function __ComponentsCard(props)',
  "name: 'plugins.bundle.settings'",
  "id: 'dsh-prompt-rewriter.switches'",
  'component.apply(childCtx, childConfig)',
  'component.apply(ctx, config)',
  'ref.subscribe(',
  'dsh-prompt-rewriter: component switches',
  'Ask Guide locale namespace already registered; reusing it',
  'Continuity locale namespace already registered; reusing it',
  'key:`dsh-prompt-rewriter`',
  "var STYLE_ID = 'dsh-fold-fix'",
  '.bt-ububble{color:var(--bt-user-ink,#fcfcfc)!important}',
  '[data-folded] .bt-fold-body{mask-image:none!important;-webkit-mask-image:none!important}',
  "'component.fold-fix'",
  "'component.geb-preset'",
]) assert.ok(clientSource.includes(marker), `client marker missing: ${marker}`)
assert.ok(!clientSource.includes('key:`dsh-genui-a2ui`'), 'a2ui plugin-manager settings must bind to the merged row id')
assert.ok(!clientSource.includes('data-plugin="dsh-codex-continuity"'), 'continuity CSS must not keep its standalone plugin-id exclusion')
assert.ok(clientSource.includes('[data-slot="conversation.input.model.options"] > [data-slot-item]{'), 'continuity CSS must hide every model-options slot item in its unified view')
assert.equal((clientSource.match(/window\.__ModuleLoader__\.load\(/g) || []).length, 1, 'exactly one module registration')
assert.ok(clientSource.includes('data-dsh-claude-style'), 'claude-style client code is embedded')

// Generated artefacts must be reproducible from components.
execFileSync(process.execPath, [path.join(repo, 'scripts', 'build-merged.mjs'), '--check'], { stdio: 'inherit' })

// ---------------------------------------------------------------------------
// Browser sandbox: execute the composed factory and its apply()
// ---------------------------------------------------------------------------
function makeElement(tag = 'div') {
  return {
    tagName: String(tag).toUpperCase(),
    dataset: {},
    style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return '' }, getPropertyPriority() { return '' } },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false } },
    children: [],
    textContent: '',
    innerHTML: '',
    className: '',
    id: '',
    hidden: false,
    parentNode: null,
    parentElement: null,
    firstElementChild: null,
    lastElementChild: null,
    nextElementSibling: null,
    previousElementSibling: null,
    firstChild: null,
    nextSibling: null,
    attachShadow() { return makeElement('shadow-root') },
    appendChild(child) { this.children.push(child); child.parentNode = this; return child },
    append(...nodes) { this.children.push(...nodes) },
    prepend(...nodes) { this.children.unshift(...nodes) },
    replaceChildren(...nodes) { this.children = nodes },
    insertBefore(child) { this.children.push(child); child.parentNode = this; return child },
    removeChild(child) { return child },
    remove() {},
    _attrs: new Map(),
    setAttribute(key, value) { this._attrs.set(String(key), String(value)) },
    removeAttribute(key) { this._attrs.delete(String(key)) },
    getAttribute(key) { return this._attrs.has(String(key)) ? this._attrs.get(String(key)) : null },
    hasAttribute(key) { return this._attrs.has(String(key)) },
    hasAttributes() { return this._attrs.size > 0 },
    getAttributeNames() { return [...this._attrs.keys()] },
    toggleAttribute(key, force) {
      const on = force === undefined ? !this._attrs.has(String(key)) : Boolean(force)
      if (on) this._attrs.set(String(key), '')
      else this._attrs.delete(String(key))
      return on
    },
    attributes: [],
    cloneNode() { return makeElement(tag) },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true },
    contains() { return false },
    closest() { return null },
    matches() { return false },
    getRootNode() { return doc },
    querySelector() { return null },
    querySelectorAll() { return [] },
    getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } },
    getContext(kind) {
      if (kind !== '2d') return null
      const self = this
      return {
        canvas: self,
        font: '',
        measureText: (text) => ({ width: String(text).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
        fillText() {}, strokeText() {}, clearRect() {}, fillRect() {}, drawImage() {},
        getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
        putImageData() {}, save() {}, restore() {}, scale() {}, translate() {},
      }
    },
    focus() {},
    blur() {},
    click() {},
    scrollIntoView() {},
    animate() { return { cancel() {}, finished: Promise.resolve() } },
    clientWidth: 0, clientHeight: 0, scrollHeight: 0, scrollTop: 0, scrollLeft: 0, scrollWidth: 0, offsetWidth: 0, offsetHeight: 0,
  }
}
const body = makeElement('body')
const documentElement = makeElement('html')
const head = makeElement('head')
const doc = {
  createElement: (tag) => makeElement(tag),
  createElementNS: (_ns, tag) => makeElement(tag),
  createTextNode: (text) => ({ textContent: text }),
  createDocumentFragment: () => makeElement('fragment'),
  head, body, documentElement,
  fonts: { addEventListener() {}, removeEventListener() {}, add() {}, delete() {}, check: async () => true, ready: Promise.resolve(), status: 'loaded' },
  styleSheets: [], adoptedStyleSheets: [],
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: () => null,
  getSelection: () => ({ rangeCount: 0, toString: () => '', getRangeAt: () => ({ commonAncestorContainer: null }), removeAllRanges() {}, addRange() {} }),
  hasFocus: () => true,
  activeElement: null,
  elementFromPoint: () => null,
  elementsFromPoint: () => [],
  createRange: () => ({ selectNodeContents() {}, setStart() {}, setEnd() {}, collapse() {}, getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) }),
  createComment: (text) => ({ textContent: text }),
  title: '',
  cookie: '',
  addEventListener() {},
  removeEventListener() {},
  baseURI: 'http://x/',
  defaultView: null,
  visibilityState: 'visible',
  hidden: false,
  readyState: 'complete',
  compatMode: 'CSS1Compat',
}

class FakeComponent {
  constructor(props) { this.props = props || {}; this.state = {}; this.context = {} }
  setState() {}
  forceUpdate() {}
  render() { return null }
}
const reactTarget = {
  Component: FakeComponent, PureComponent: FakeComponent,
  createElement: () => null, cloneElement: () => null, isValidElement: () => false,
  createRef: () => ({ current: null }),
  createContext: () => ({ Provider: () => null, Consumer: () => null }),
  forwardRef: (fn) => fn,
  useCallback: (fn) => fn, useEffect() {}, useLayoutEffect() {}, useInsertionEffect() {},
  useRef: (value) => ({ current: value }),
  useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
  useReducer: (_reducer, initial) => [initial, () => {}],
  useMemo: (fn) => fn(), useContext: () => null,
  useId: () => 'id', useSyncExternalStore: (subscribe) => subscribe(),
  memo: (component) => component, lazy: (fn) => fn,
  startTransition: (fn) => fn(), flushSync: (fn) => fn && fn(),
  Children: { map: () => [], toArray: () => [], count: () => 0 },
}
const reactProxy = new Proxy(reactTarget, {
  get(target, prop) {
    if (prop in target) return target[prop]
    if (prop === 'Fragment') return Symbol.for('fragment')
    if (prop === '__esModule') return true
    return () => null
  },
})
const anyProxy = new Proxy(function () {}, {
  get(_target, prop) {
    if (prop === '__esModule') return true
    if (prop === Symbol.toPrimitive) return () => ''
    return anyProxy
  },
  apply: () => anyProxy,
  construct: () => anyProxy,
})

class FakeObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } }
const base = {
  console,
  // Feature chunks schedule refresh/observation loops; the sandbox never needs
  // their timers to fire, so timers are inert and cannot keep the test alive.
  setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  requestAnimationFrame: () => 0, cancelAnimationFrame() {}, requestIdleCallback: () => 0, cancelIdleCallback() {},
  queueMicrotask, structuredClone, performance, Intl, URL, URLSearchParams, AbortController, AbortSignal,
  TextEncoder, TextDecoder, Blob: class {}, File: class {}, FileReader: class {},
  localStorage: { getItem() { return null }, setItem() {}, removeItem() {}, clear() {} },
  sessionStorage: { getItem() { return null }, setItem() {}, removeItem() {}, clear() {} },
  navigator: { userAgent: 'test', language: 'zh-CN', languages: ['zh-CN'], platform: 'test', clipboard: { writeText: async () => {}, readText: async () => '' } },
  location: { href: 'http://x/', origin: 'http://x', pathname: '/', search: '', hash: '', protocol: 'http:', host: 'x' },
  matchMedia: () => ({ matches: false, media: '', addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  getComputedStyle: () => ({ getPropertyValue() { return '' }, getPropertyPriority() { return '' }, getPropertyName() { return '' } }),
  MutationObserver: FakeObserver, ResizeObserver: FakeObserver, IntersectionObserver: FakeObserver,
  DOMParser: class { parseFromString() { return doc } },
  Image: class { constructor() { this.style = {} } addEventListener() {} set src(_) {} },
  Audio: class { constructor() { this.volume = 1 } play() { return Promise.resolve() } pause() {} addEventListener() {} },
  AudioContext: class {
    constructor() { this.state = 'running'; this.destination = {} }
    createOscillator() { return { connect() {}, start() {}, stop() {}, frequency: { value: 0, setValueAtTime() {} } } }
    createGain() { return { connect() {}, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} } } }
    close() { return Promise.resolve() }
  },
  fetch: async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => '', headers: { get() { return null } } }),
  CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail } },
  Event: class { constructor(type) { this.type = type } },
  EventTarget: class { addEventListener() {} removeEventListener() {} dispatchEvent() { return true } },
  HTMLElement: class {}, Element: class {}, Node: class {}, DocumentFragment: class {}, ShadowRoot: class {},
  CSS: { supports: () => true, escape: (value) => value }, CSSStyleSheet: class { replaceSync() {} },
  addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true },
}
for (const name of [
  'HTMLDivElement', 'HTMLSpanElement', 'HTMLButtonElement', 'HTMLInputElement', 'HTMLTextAreaElement',
  'HTMLSelectElement', 'HTMLAnchorElement', 'HTMLImageElement', 'HTMLCanvasElement', 'HTMLStyleElement',
  'HTMLTemplateElement', 'HTMLIFrameElement', 'SVGElement', 'SVGSVGElement',
  'MouseEvent', 'KeyboardEvent', 'PointerEvent', 'FocusEvent', 'InputEvent', 'WheelEvent', 'DragEvent', 'ClipboardEvent',
]) base[name] = class {}
base.window = base
base.self = base
base.globalThis = base
base.document = doc
base.top = base
base.parent = base
base.frames = base
base.screen = { width: 1280, height: 800 }
base.innerWidth = 1280
base.innerHeight = 800
base.devicePixelRatio = 1
base.scrollX = 0
base.scrollY = 0
base.scrollTo = () => {}
doc.defaultView = base
let registered
const chunkRegistrations = new Map()
const loadedChunks = []
base.__ModuleLoader__ = {
  load(entry) {
    if (entry.chunk) chunkRegistrations.set(entry.chunk, entry)
    else registered = entry
  },
}
vm.createContext(base)
vm.runInContext(clientSource, base)
assert.equal(registered?.id, 'dsh-prompt-rewriter')
assert.equal(typeof registered.factory, 'function')

const requireStub = (id) => {
  if (id === 'react') return reactProxy
  if (id === 'react-dom') return { createPortal: (node) => node, render: () => {}, unmount: () => {} }
  if (id === 'react-dom/client') return { createRoot: () => ({ render() {}, unmount() {} }) }
  return anyProxy
}
requireStub.async = async (spec) => {
  const name = String(spec).replace(/^\.\//u, '')
  if (!/^client\.[A-Za-z0-9._-]+\.js$/u.test(name)) throw new Error(`invalid chunk request ${spec}`)
  const code = fs.readFileSync(path.join(root, name), 'utf8')
  vm.runInContext(code, base)
  const chunk = chunkRegistrations.get(name)
  assert.equal(chunk?.id, 'dsh-prompt-rewriter', `${name} must register under the merged id`)
  loadedChunks.push(name)
  return chunk.factory()
}
const plugin = registered.factory(requireStub)
assert.equal(plugin.name, 'dsh-prompt-rewriter')
assert.equal(typeof plugin.apply, 'function')
for (const service of ['slots', 'locale', 'remote', 'remote.session', 'configForms', 'modelDirectories']) {
  assert.ok(plugin.inject.includes(service), `missing injected service ${service}`)
}

const slots = []
const locales = []
const configRows = []
const effectErrors = []
const runtimeErrors = []
const originalConsoleError = console.error
console.error = (...args) => {
  runtimeErrors.push(args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' '))
}
const form = {
  id: 'dsh-prompt-rewriter',
  snapshot: { status: 'ready', writable: true, values: {} },
  subscribe() { return () => {} },
  getSnapshot() { return this.snapshot },
  adopt() { return () => {} },
  effect() { return () => {} },
  read() {},
  write() {},
}
const ctx = {
  slots: {
    inject(_name, factory) {
      const result = factory()
      // A2UI registers its slots from generator functions (`yield register(...)`).
      if (result && typeof result.next === 'function') {
        let step = result.next()
        while (!step.done) step = result.next()
      }
      return result
    },
    register(meta) { slots.push(meta); return () => {} },
  },
  uiConversation: {
    events: { register() { return () => {} } },
    userText: { register() { return () => {} } },
  },
  sessions: {
    binding() { return undefined },
    scope() { return undefined },
    list: { getSnapshot() { return { byId: {} } } },
  },
  locale: {
    register(ns) { locales.push(ns); return () => {} },
    bind() { return (key) => key },
  },
  configForms: {
    get(rowId) { configRows.push(rowId); return form },
    adopt() { return () => {} },
    dispose() {},
    subscribe() { return () => {} },
    getSnapshot() { return form.snapshot },
  },
  effect(fn) { try { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} } catch (error) { effectErrors.push(error); return () => {} } },
  inject(_names, callback) { return callback(ctx) },
  get() { return undefined },
  on() { return () => {} },
  emit() {},
  logger: { info() {}, warn() {}, error() {}, debug() {} },
  remote: { get: async () => null, post: async () => null },
}
plugin.apply(ctx)

const bySlot = (name, id) => slots.find((slot) => slot.name === name && slot.id === id)
const byKey = (name, key) => slots.find((slot) => slot.name === name && slot.key === key)
assert.ok(bySlot('conversation.input.right', 'prompt-enhance'), 'Prompt Rewriter composer control missing')
assert.ok(bySlot('settings.section', 'prompt-enhance'), 'Prompt Rewriter settings section missing')
assert.ok(bySlot('conversation.input.left', 'dsh-help-me-to-ask-quick'), 'Ask Guide quick control missing')
assert.ok(bySlot('conversation.input.dock', 'dsh-help-me-to-ask-pending'), 'Ask Guide pending card missing')
assert.ok(bySlot('settings.section', 'dsh-help-me-to-ask'), 'Ask Guide settings section missing')
// A2UI surfaces
assert.ok(bySlot('conversation.input.left', 'dsh-genui-a2ui.tier'), 'A2UI tier control missing')
assert.ok(bySlot('conversation.chat.turnTail', 'dsh-genui-a2ui'), 'A2UI turn tail missing')
assert.ok(bySlot('conversation.input.dock', 'dsh-genui-a2ui.ask'), 'A2UI ask card missing')
assert.ok(bySlot('conversation.input.dock', 'dsh-genui-a2ui.dock'), 'A2UI dock missing')
assert.ok(bySlot('conversation.chat.markdown.fence', 'arch-graph'), 'A2UI arch-graph fence missing')
assert.ok(byKey('conversation.user.text.node', 'a2ui-action'), 'A2UI action node missing')
assert.ok(byKey('tool.call.toolview', 'a2ui_render'), 'A2UI render tool view missing')
assert.ok(byKey('tool.call.toolview', 'a2ui_ask'), 'A2UI ask tool view missing')
assert.ok(
  byKey('plugins.bundle.config', 'dsh-prompt-rewriter'),
  'A2UI plugin-manager settings must bind to the merged row id',
)
assert.ok(
  !byKey('plugins.bundle.config', 'dsh-genui-a2ui'),
  'A2UI plugin-manager settings must not keep the old bundle key',
)
assert.ok(
  slots.some((slot) => slot.name === 'plugins.bundle.settings' && slot.id === 'dsh-prompt-rewriter.switches' && slot.locale === 'dsh-prompt-rewriter.components'),
  'merged component switches panel must register into plugins.bundle.settings',
)
assert.ok(
  !slots.some((slot) => slot.name === 'plugins.bundle.config' && slot.locale === 'dsh-prompt-rewriter.components'),
  'switches panel must not compete with A2UI for the keyed plugins.bundle.config cell',
)
// Continuity Unified: one priority -1 occupant of the model slot, backed by
// its own locale namespace and the per-session model directory.
const modelSlot = slots.find((slot) => slot.name === 'conversation.input.model' && slot.priority === -1)
assert.ok(modelSlot, 'Continuity unified model slot missing')
assert.equal(modelSlot.locale, 'modelGlance', 'Continuity model slot must use its locale namespace')
assert.equal(typeof modelSlot.inject, 'function', 'Continuity model slot must inject the session directory')
assert.deepEqual([...new Set(locales)].sort(), ['dsh-help-me-to-ask', 'dsh-prompt-rewriter.components', 'modelGlance', 'prompt-enhance'])
assert.deepEqual([...new Set(configRows)], ['dsh-prompt-rewriter'], 'every config form must bind to the merged row id')
assert.deepEqual(effectErrors, [], 'no effect callback threw')
for (const name of [
  'client.ban.js', 'client.chatSend.js', 'client.composerMarkdown.js', 'client.contextStats.js',
  'client.mascot.js', 'client.search.js', 'client.settings.js', 'client.turnNav.js',
]) {
  assert.ok(loadedChunks.includes(name), `Claude Style feature chunk ${name} must be loaded`)
}
assert.deepEqual(
  runtimeErrors.filter((line) => /dsh-claude-style|hands back no body|exports no install/u.test(line)),
  [],
  'every Claude Style feature chunk must load and install without a runtime error',
)
assert.notEqual(body.getAttribute('data-dsh-claude-style'), null, 'claude-style apply claimed the page')

// A standalone Ask Guide still mounted in the same profile (ds-bot bundles one)
// registers the same locale namespace. The merged apply() must survive that
// duplicate and still mount the remaining components.
const slotsBeforeDuplicate = slots.length
body.removeAttribute('data-dsh-claude-style')
const duplicateCtx = {
  ...ctx,
  locale: {
    register(ns) {
      if (ns === 'dsh-help-me-to-ask') throw new Error('locale namespace "dsh-help-me-to-ask" already has locale "en"')
      return () => {}
    },
    bind() { return (key) => key },
  },
  slots: {
    inject(_name, factory) {
      const result = factory()
      if (result && typeof result.next === 'function') {
        let step = result.next()
        while (!step.done) step = result.next()
      }
      return result
    },
    register(meta) { slots.push(meta); return () => {} },
  },
}
plugin.apply(duplicateCtx)
assert.ok(slots.length > slotsBeforeDuplicate, 'components after a failing one must still apply')
assert.notEqual(body.getAttribute('data-dsh-claude-style'), null, 'claude-style still claims the page after a duplicate locale error')
assert.deepEqual(effectErrors, [], 'duplicate locale must be handled inside Ask Guide, not by effect failure')

// A standalone Continuity Unified (or ModelGlance) in the same profile also
// claims the `modelGlance` namespace. Continuity must reuse it without
// throwing inside its effect.
const slotsBeforeModelDuplicate = slots.length
const duplicateModelCtx = {
  ...ctx,
  locale: {
    register(ns) {
      if (ns === 'modelGlance') throw new Error('locale namespace "modelGlance" already has locale "en"')
      return () => {}
    },
    bind() { return (key) => key },
  },
  slots: {
    inject(_name, factory) {
      const result = factory()
      if (result && typeof result.next === 'function') {
        let step = result.next()
        while (!step.done) step = result.next()
      }
      return result
    },
    register(meta) { slots.push(meta); return () => {} },
  },
}
plugin.apply(duplicateModelCtx)
assert.ok(slots.length > slotsBeforeModelDuplicate, 'continuity must still register its model slot after a duplicate locale error')
assert.deepEqual(effectErrors, [], 'duplicate modelGlance locale must be handled inside Continuity, not by effect failure')

// ---------------------------------------------------------------------------
// Component switches (client half): each enabled component runs in its own
// child fiber; flipping a synced switch mounts / disposes it live.
// ---------------------------------------------------------------------------
{
  const switchSlots = []
  const switchComponents = new Map()
  const switchLocales = []
  const switchRows = []
  const switchFibers = []
  const switchErrors = []
  const switchForm = {
    id: 'dsh-prompt-rewriter',
    snapshot: { status: 'ready', writable: true, values: { enableA2ui: false } },
    subscribe() { return () => {} },
    getSnapshot() { return this.snapshot },
    mutate() { return Promise.resolve(true) },
  }
  const switchCtx = {
    ...ctx,
    slots: {
      inject(_name, factory) {
        const result = factory()
        if (result && typeof result.next === 'function') {
          let step = result.next()
          while (!step.done) step = result.next()
        }
        return result
      },
      register(meta, component) {
        switchSlots.push(meta)
        if (component !== undefined) switchComponents.set(meta.name + '|' + (meta.id ?? meta.key ?? ''), component)
        return () => {}
      },
    },
    locale: {
      register(ns) { switchLocales.push(ns); return () => {} },
      bind() { return (key) => key },
    },
    configForms: {
      get(rowId) { switchRows.push(rowId); return switchForm },
      adopt() { return () => {} },
      dispose() {},
      subscribe() { return () => {} },
      getSnapshot() { return switchForm.snapshot },
    },
    plugin(spec, cfg) {
      const fiber = {
        name: spec?.name,
        disposed: false,
        dispose() { fiber.disposed = true; return Promise.resolve() },
      }
      switchFibers.push(fiber)
      try {
        spec.apply(switchCtx, cfg)
      } catch (error) {
        switchErrors.push(error)
      }
      return fiber
    },
  }
  const values = { enablePromptRewriter: true, enableAskGuide: true, enableClaudeStyle: true, enableA2ui: false, enableContinuity: true, enableFoldFix: true, enableGebPreset: true }
  const subscribers = new Map()
  const refs = {}
  for (const key of Object.keys(values)) {
    const set = new Set()
    subscribers.set(key, set)
    refs[key] = {
      get: () => values[key],
      subscribe(fn) { set.add(fn); return () => set.delete(fn) },
    }
  }
  const config = { ...refs }
  const hasSlot = (name, id) => switchSlots.some((slot) => slot.name === name && slot.id === id)
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
  const fire = async (key) => {
    for (const fn of subscribers.get(key)) fn()
    // Disposal is asynchronous; the switch layer remounts after it settles.
    await tick()
  }
  const switchPanelSlots = () => switchSlots.filter((slot) => slot.name === 'plugins.bundle.settings' && slot.locale === 'dsh-prompt-rewriter.components')

  plugin.apply(switchCtx, config)
  await tick()

  assert.deepEqual(
    switchFibers.map((fiber) => fiber.name),
    ['dsh-prompt-rewriter:prompt-rewriter', 'dsh-prompt-rewriter:ask-guide', 'dsh-prompt-rewriter:claude-style', 'dsh-prompt-rewriter:continuity', 'dsh-prompt-rewriter:fold-fix', 'dsh-prompt-rewriter:geb-preset'],
    'disabled A2UI must not get a client fiber',
  )
  const foldStyle = head.children.find((el) => el.id === 'dsh-fold-fix')
  assert.ok(foldStyle, 'Fold Fix injects its <style id="dsh-fold-fix"> when mounted')
  assert.ok(foldStyle.textContent.includes('.bt-ububble'), 'Fold Fix style pins readable ink in user bubbles')
  assert.ok(hasSlot('conversation.input.right', 'prompt-enhance'), 'Prompt Rewriter mounted')
  assert.ok(hasSlot('conversation.input.left', 'dsh-help-me-to-ask-quick'), 'Ask Guide mounted')
  assert.ok(!hasSlot('conversation.input.left', 'dsh-genui-a2ui.tier'), 'A2UI must not mount while enableA2ui is false')
  assert.ok(switchSlots.some((slot) => slot.name === 'conversation.input.model'), 'Continuity model slot mounted')
  assert.equal(switchPanelSlots().length, 1, 'switches panel stays mounted even when A2UI is off')
  assert.equal(switchPanelSlots()[0].id, 'dsh-prompt-rewriter.switches', 'switches panel registers as a list entry in plugins.bundle.settings')
  assert.equal(
    switchSlots.filter((slot) => slot.name === 'plugins.bundle.config' && slot.locale === 'dsh-prompt-rewriter.components').length,
    0,
    'switches panel must leave the keyed plugins.bundle.config cell to A2UI',
  )
  const panel = switchComponents.get('plugins.bundle.settings|dsh-prompt-rewriter.switches')
  assert.equal(typeof panel, 'function', 'switches panel component registered')
  assert.equal(panel({ subject: { kind: 'bundle', pkg: { name: 'some-other-plugin' } } }), null, 'switches panel renders nothing on other bundles pages')
  assert.ok(switchRows.length >= 1 && switchRows.every((id) => id === 'dsh-prompt-rewriter'), 'switches panel and Ask Guide both bind to the merged row config')
  assert.equal(switchLocales.filter((ns) => ns === 'dsh-prompt-rewriter.components').length, 1, 'switches panel registers its locale namespace once')
  assert.deepEqual(switchErrors, [], 'no component threw while mounting')

  // Turn A2UI on live.
  const beforeOn = switchSlots.length
  values.enableA2ui = true
  await fire('enableA2ui')
  assert.ok(switchSlots.length > beforeOn, 'turning enableA2ui on mounts A2UI live')
  assert.ok(hasSlot('conversation.input.left', 'dsh-genui-a2ui.tier'), 'A2UI tier control appears after switching on')
  assert.equal(switchPanelSlots().length, 1, 'switches panel must not register twice after a live toggle')

  // Turn Continuity off live.
  const continuityFiber = switchFibers.find((fiber) => fiber.name === 'dsh-prompt-rewriter:continuity')
  assert.ok(continuityFiber && !continuityFiber.disposed, 'Continuity starts mounted')
  values.enableContinuity = false
  await fire('enableContinuity')
  assert.equal(continuityFiber.disposed, true, 'turning enableContinuity off disposes the Continuity fiber')
  assert.ok(hasSlot('conversation.input.right', 'prompt-enhance'), 'Prompt Rewriter stays mounted')
  assert.ok(hasSlot('conversation.input.left', 'dsh-genui-a2ui.tier'), 'A2UI stays mounted')

  // Turn Continuity back on live.
  const beforeBack = switchSlots.length
  values.enableContinuity = true
  await fire('enableContinuity')
  assert.ok(switchSlots.length > beforeBack, 'turning enableContinuity back on remounts Continuity')
  assert.equal(
    switchFibers.filter((fiber) => fiber.name === 'dsh-prompt-rewriter:continuity' && !fiber.disposed).length,
    1,
    'exactly one live Continuity fiber after toggling back on',
  )

  // Turn Fold Fix off and back on live.
  const foldFiber = switchFibers.find((fiber) => fiber.name === 'dsh-prompt-rewriter:fold-fix')
  assert.ok(foldFiber && !foldFiber.disposed, 'Fold Fix starts mounted')
  values.enableFoldFix = false
  await fire('enableFoldFix')
  assert.equal(foldFiber.disposed, true, 'turning enableFoldFix off disposes the Fold Fix fiber')
  values.enableFoldFix = true
  await fire('enableFoldFix')
  assert.equal(
    switchFibers.filter((fiber) => fiber.name === 'dsh-prompt-rewriter:fold-fix' && !fiber.disposed).length,
    1,
    'exactly one live Fold Fix fiber after toggling back on',
  )

  // Turn GEB preset off and back on live (client stub only; the Host half owns registration).
  const gebFiber = switchFibers.find((fiber) => fiber.name === 'dsh-prompt-rewriter:geb-preset')
  assert.ok(gebFiber && !gebFiber.disposed, 'GEB preset client stub starts mounted')
  values.enableGebPreset = false
  await fire('enableGebPreset')
  assert.equal(gebFiber.disposed, true, 'turning enableGebPreset off disposes the GEB preset fiber')
  values.enableGebPreset = true
  await fire('enableGebPreset')
  assert.equal(
    switchFibers.filter((fiber) => fiber.name === 'dsh-prompt-rewriter:geb-preset' && !fiber.disposed).length,
    1,
    'exactly one live GEB preset fiber after toggling back on',
  )
  assert.deepEqual(switchErrors, [], 'no component threw while switching')
}

console.error = originalConsoleError
assert.deepEqual(
  runtimeErrors.filter((line) => /dsh-claude-style|hands back no body|exports no install/u.test(line)),
  [],
  'no Claude Style feature chunk failed during any apply',
)
console.log('PASS merged client factory: Prompt Rewriter + Ask Guide + Claude Code Style + A2UI + Continuity Unified + Fold Fix + GEB preset load from one module')
console.log('PASS merged component switches: each bundled component runs in its own child fiber and can be switched off/on live')
console.log('PASS merged package: one Loader row, one config form, chunks and licences shipped')
process.exit(0)
