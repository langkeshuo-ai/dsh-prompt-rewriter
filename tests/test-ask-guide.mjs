// Ask Guide standalone package tests: manifest/bundle wiring, client slots,
// host route/hooks, drift brief update and HTTP admission.
// Run: node tests/test-ask-guide.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-guide-home-'));
process.env.DSH_HOME = dshHome;

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundleDir = path.join(repo, 'components', 'ask-guide');
const askGuide = await import('../components/ask-guide/index.js');

let failures = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log('PASS ' + name);
  } catch (error) {
    failures += 1;
    console.log('FAIL ' + name + '\n   ' + (error?.message ?? error));
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makeReq({ method = 'GET', url = '/', headers = {}, body, remoteAddress = '127.0.0.1' } = {}) {
  const listeners = new Map();
  const req = {
    method,
    url,
    headers: { host: '127.0.0.1:9999', ...headers },
    socket: { remoteAddress },
    on(event, cb) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(cb);
      return req;
    },
    destroy() {},
  };
  const emit = (event, payload) => {
    for (const cb of listeners.get(event) ?? []) cb(payload);
  };
  if (body !== undefined) {
    const chunk = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8');
    setImmediate(() => {
      emit('data', chunk);
      emit('end');
    });
  } else if (method === 'POST') {
    setImmediate(() => emit('end'));
  }
  return req;
}

function makeRes() {
  const res = {
    status: 200,
    headers: {},
    body: '',
    writeHead(status, headers) {
      this.status = status;
      this.headers = headers;
    },
    end(body = '') {
      this.body = typeof body === 'string' ? body : String(body);
    },
    destroy() {},
  };
  return res;
}

async function callRoute(handler, options) {
  const req = makeReq(options);
  const res = makeRes();
  await handler(req, res);
  return { status: res.status, headers: res.headers, body: res.body ? JSON.parse(res.body) : null };
}

function makeHarness({ config = {}, connection } = {}) {
  let onCreated;
  let routeHandler;
  let routeDef;
  const hookEvents = [];
  const logs = [];
  const llmCalls = [];
  const llm = {
    listProviders: () => [{ id: 'p1', name: 'P1' }],
    listModels: async () => [{ id: 'm1', name: 'M1' }],
    resolveModelInfo: async () => ({ name: 'M1', reasoning: { efforts: [{ id: 'max', name: 'Max' }] } }),
    stream: async function* (options) {
      llmCalls.push(options);
      yield {
        type: 'text-delta',
        text: JSON.stringify({
          summary: '新简报',
          goal: '新目标：做视频',
          deliverable: '视频脚本',
          constraints: [],
          acceptance: [],
          outOfScope: [],
          assumptions: [],
        }),
      };
      yield { type: 'finish', reason: { kind: 'stop' } };
    },
  };
  const ctx = {
    effect(fn) {
      const dispose = fn();
      return () => {
        if (typeof dispose === 'function') dispose();
      };
    },
    on(event, listener) {
      hookEvents.push(event);
      if (event === 'agent/created') onCreated = listener;
      return () => {};
    },
    inject(_names, cb) {
      cb(ctx);
      return () => {};
    },
    webServer: {
      register(route) {
        routeDef = route;
        routeHandler = route.handler;
        return () => {};
      },
    },
    get(name) {
      if (name === 'llm') return llm;
      if (name === 'connection') return connection;
      if (name === 'agents') return undefined;
      return undefined;
    },
    logger: {
      info(message) { logs.push({ level: 'info', message }); },
      warn(message) { logs.push({ level: 'warn', message }); },
      error(message) { logs.push({ level: 'error', message }); },
    },
  };
  const resolved = askGuide.Config({
    enabled: true,
    triggerMode: 'vague',
    maxClarifyRounds: 1,
    watchTurns: true,
    briefConfirm: true,
    soundAlert: false,
    brainProvider: '',
    brainModel: '',
    brainEffort: '',
    cardClaimWaitMs: 2000,
    ...config,
  });
  askGuide.apply(ctx, resolved);
  return { ctx, logs, llmCalls, route: routeHandler, routeDef, hookEvents, fireCreated: (agent) => onCreated({ agent }) };
}

function makeAgent() {
  let preStep;
  const agent = {
    id: 's1',
    session: { id: 's1', header: {} },
    ctx: {
      on(event, listener) {
        if (event === 'agent/pre-step') preStep = listener;
        return () => {};
      },
    },
  };
  return { agent, getPreStep: () => preStep };
}

await test('standalone package manifest, bundle patch and locale are self-contained', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(bundleDir, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'dsh-help-me-to-ask');
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u);
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh?.client?.platform, 'web');
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-locale'));
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings'));
  for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'icon.svg', 'LICENSE', 'README.md', 'CHANGELOG.md']) {
    assert.ok(fs.existsSync(path.join(bundleDir, file)), 'missing standalone file ' + file);
  }
  for (const entry of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'icon.svg', 'LICENSE']) {
    assert.ok(pkg.files.includes(entry), 'files[] must ship ' + entry);
  }
  const cordis = fs.readFileSync(path.join(bundleDir, 'cordis.patch.yml'), 'utf8');
  const rowIds = [...cordis.matchAll(/- id: (\S+)/gu)].map((match) => match[1]);
  assert.deepEqual(rowIds, ['dsh-help-me-to-ask'], 'bundle patch inserts exactly its own row');
  assert.ok(cordis.includes("name: 'dsh-help-me-to-ask'"));
  assert.ok(!cordis.includes('dsh-prompt-rewriter'), 'standalone patch must not reference the merged row');
  const zh = JSON.parse(fs.readFileSync(path.join(bundleDir, 'locale', 'zh.json'), 'utf8'));
  const en = JSON.parse(fs.readFileSync(path.join(bundleDir, 'locale', 'en.json'), 'utf8'));
  assert.equal(zh.meta.title, '提问引导 Ask Guide');
  assert.equal(en.meta.title, 'Ask Guide');
  assert.ok(fs.readFileSync(path.join(bundleDir, 'icon.svg'), 'utf8').trimStart().startsWith('<svg'));
  assert.ok(fs.readFileSync(path.join(bundleDir, 'LICENSE'), 'utf8').includes('MIT License'));
  assert.equal(askGuide.name, 'dsh-help-me-to-ask');
  const keys = Object.keys(askGuide.Config.dict || {});
  assert.equal(keys.length, 10, 'Ask Guide Config keeps its 10 fields');
  for (const key of ['enabled', 'triggerMode', 'maxClarifyRounds', 'watchTurns', 'briefConfirm', 'soundAlert', 'brainProvider', 'brainModel', 'brainEffort', 'cardClaimWaitMs']) {
    assert.ok(keys.includes(key), 'missing Config key ' + key);
  }
  const resolved = askGuide.Config({});
  for (const key of keys) {
    assert.equal(typeof resolved[key]?.get, 'function', key + ' must stay volatile');
  }
});

await test('Ask Guide registers its standalone prefix route and hooks', async () => {
  const { routeDef, hookEvents } = makeHarness();
  assert.equal(routeDef?.kind, 'prefix');
  assert.equal(routeDef?.path, '/dsh-help-me-to-ask');
  assert.ok(hookEvents.includes('agent/created'));
  assert.ok(hookEvents.includes('agent/disposed'));
});

await test('standalone client registers its own slots, config row and locale namespace', async () => {
  const clientSource = fs.readFileSync(path.join(bundleDir, 'client.js'), 'utf8');
  let registered;
  const sandbox = {
    console,
    window: { __ModuleLoader__: { load(entry) { registered = entry; } } },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(clientSource, sandbox);
  assert.equal(registered?.id, 'dsh-help-me-to-ask');
  assert.equal(typeof registered.factory, 'function');
  const anyProxy = new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === '__esModule') return true;
      if (prop === Symbol.toPrimitive) return () => '';
      return anyProxy;
    },
    apply: () => anyProxy,
    construct: () => anyProxy,
  });
  const reactStub = {
    ...anyProxy,
    createElement: () => null,
    createContext: () => ({ Provider: () => null, Consumer: () => null }),
    forwardRef: (fn) => fn,
    useCallback: (fn) => fn,
    useEffect() {},
    useLayoutEffect() {},
    useMemo: (fn) => fn(),
    useRef: (value) => ({ current: value }),
    useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
    useSyncExternalStore: (subscribe) => subscribe(),
    memo: (component) => component,
  };
  const requireStub = (id) => (id === 'react' ? reactStub : id === 'react-dom' ? { createPortal: (node) => node } : anyProxy);
  const plugin = registered.factory(requireStub);
  assert.deepEqual([...plugin.inject].sort(), ['configForms', 'locale', 'slots']);
  const slots = [];
  const locales = [];
  const configRows = [];
  const effectErrors = [];
  const scope = { getSnapshot: () => ({ status: 'ready', writable: true, value: {} }), subscribe: () => () => {}, mutate: async () => true };
  const ctx = {
    configForms: { get(rowId) { configRows.push(rowId); return scope; } },
    locale: {
      register(ns) { locales.push(ns); return () => {}; },
      bind() { return (key) => key; },
    },
    slots: {
      inject(_name, factory) { return factory(); },
      register(meta, component) { slots.push({ meta, component }); return () => {}; },
    },
    effect(fn) {
      try {
        const dispose = fn();
        return typeof dispose === 'function' ? dispose : () => {};
      } catch (error) {
        effectErrors.push(error);
        return () => {};
      }
    },
    get() { return undefined; },
  };
  plugin.apply(ctx);
  const bySlot = (name, id) => slots.find((slot) => slot.meta.name === name && slot.meta.id === id);
  assert.ok(bySlot('conversation.input.dock', 'dsh-help-me-to-ask-pending'), 'clarification card slot missing');
  assert.ok(bySlot('conversation.input.left', 'dsh-help-me-to-ask-quick'), 'composer quick control slot missing');
  assert.ok(bySlot('settings.section', 'dsh-help-me-to-ask'), 'settings section slot missing');
  assert.deepEqual([...new Set(locales)], ['dsh-help-me-to-ask']);
  assert.ok(configRows.includes('dsh-help-me-to-ask'), 'client must bind to its own config row');
  assert.ok(!configRows.includes('dsh-prompt-rewriter'), 'client must not bind to the merged row');
  assert.deepEqual(effectErrors, []);
});

const validPost = {
  method: 'POST',
  url: '/dsh-help-me-to-ask/once',
  headers: {
    'content-type': 'application/json',
    origin: 'http://127.0.0.1:9999',
    'sec-fetch-site': 'same-origin',
  },
  body: { armed: true, fallback: 'vague' },
};

await test('Ask Guide route accepts a same-origin JSON POST', async () => {
  const { route } = makeHarness();
  const response = await callRoute(route, validPost);
  assert.equal(response.status, 200);
  assert.equal(response.body.ok, true);
  assert.equal(response.body.once.armed, true);
});

await test('Ask Guide route rejects a cross-site Origin', async () => {
  const { route } = makeHarness();
  const response = await callRoute(route, {
    ...validPost,
    headers: { ...validPost.headers, origin: 'http://evil.example' },
  });
  assert.equal(response.status, 403);
  assert.equal(response.body.ok, false);
});

await test('Ask Guide route rejects a cross-site fetch metadata header', async () => {
  const { route } = makeHarness();
  const response = await callRoute(route, {
    ...validPost,
    headers: { ...validPost.headers, 'sec-fetch-site': 'cross-site' },
  });
  assert.equal(response.status, 403);
});

await test('Ask Guide route requires application/json for POST', async () => {
  const { route } = makeHarness();
  const response = await callRoute(route, {
    ...validPost,
    headers: { ...validPost.headers, 'content-type': 'text/plain' },
  });
  assert.equal(response.status, 415);
  assert.equal(response.body.ok, false);
});

await test('Ask Guide route rejects a non-loopback peer', async () => {
  const { route } = makeHarness();
  const response = await callRoute(route, { ...validPost, remoteAddress: '192.168.1.20' });
  assert.equal(response.status, 403);
});

await test('Ask Guide route defers to connection.requestRejection when present', async () => {
  const { route } = makeHarness({ connection: { requestRejection: () => 401 } });
  const response = await callRoute(route, validPost);
  assert.equal(response.status, 401);
  assert.equal(response.body.error, 'unauthorized');
});

await test('drift detection updates the brief without an error log', async () => {
  const sessionFile = path.join(dshHome, 'dsh-help-me-to-ask-sessions.json');
  fs.writeFileSync(sessionFile, JSON.stringify({
    s1: {
      skipClarify: false,
      onceArmed: false,
      intentHandled: true,
      brief: { summary: '旧简报', goal: '旧目标：做网页', deliverable: '网页', constraints: [], acceptance: [], outOfScope: [], assumptions: [] },
      updatedAt: 1,
    },
  }), 'utf8');
  const { logs, llmCalls, route, fireCreated } = makeHarness();
  const { agent, getPreStep } = makeAgent();
  fireCreated(agent);
  const preStep = getPreStep();
  assert.equal(typeof preStep, 'function', 'agent/pre-step handler registered');

  const nextCalls = [];
  const next = async () => {
    nextCalls.push(1);
    return { kind: 'enter', messages: [{ id: 'm1', role: 'user', content: [{ type: 'text', text: '原有消息' }] }] };
  };
  const pendingRun = preStep({
    messages: [{ role: 'user', content: [{ type: 'text', text: '换个方向，改成做视频' }] }],
    turn: 2,
    step: 1,
  }, next);

  let pending;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    await sleep(10);
    const status = await callRoute(route, {
      method: 'GET',
      url: '/dsh-help-me-to-ask/pending?sessionId=s1',
    });
    if (status.body?.pending) {
      pending = status.body.pending;
      break;
    }
  }
  assert.ok(pending, 'the drift interaction card must be claimable');
  assert.equal(pending.mode, 'drift');
  assert.equal(pending.brief.goal, '新目标：做视频');

  const decide = await callRoute(route, {
    method: 'POST',
    url: '/dsh-help-me-to-ask/decide',
    headers: {
      'content-type': 'application/json',
      origin: 'http://127.0.0.1:9999',
      'sec-fetch-site': 'same-origin',
    },
    body: { sessionId: 's1', action: 'apply' },
  });
  assert.equal(decide.status, 200);

  const decision = await pendingRun;
  assert.equal(decision.kind, 'enter');
  const appended = decision.messages.at(-1);
  assert.match(appended.content[0].text, /新目标：做视频/u, 'the updated brief is injected');
  assert.equal(llmCalls.length, 1, 'the drift branch calls the brain once');

  await sleep(60);
  const logFile = path.join(dshHome, 'dsh-help-me-to-ask.log');
  const logText = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
  assert.equal(logText.includes('"event":"error"'), false, 'the drift branch must not log an error');
  assert.equal(logs.some((entry) => entry.level === 'warn'), false, 'no warning log from pre-step');
  assert.equal(fs.readFileSync(sessionFile, 'utf8').includes('新目标：做视频'), true, 'the brief is persisted');

  // Same session/turn cannot re-trigger the same drift update.
  const second = await preStep({
    messages: [{ role: 'user', content: [{ type: 'text', text: '再换个方向' }] }],
    turn: 2,
    step: 1,
  }, next);
  assert.equal(llmCalls.length, 1, 'a duplicate drift turn is deduplicated');
  assert.equal(second.messages.length, 1);
});

fs.rmSync(dshHome, { recursive: true, force: true });
console.log(failures === 0 ? '\nALL ASK GUIDE TESTS PASSED' : `\n${failures} ASK GUIDE TEST(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
