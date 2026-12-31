/**
 * GEB preset definition, lifted from `@local/dsh-geb-preset` (1.0.0).
 *
 * The preset is data for `@deepseek-ai/dsh-agent-preset-registry`: the merged
 * Host half registers it with `ctx.agentPresets.register(gebPreset)` instead of
 * inserting a separate `preset-geb` Loader row, so it lives inside the single
 * `dsh-prompt-rewriter` row and is gated by the `enableGebPreset` switch.
 *
 * Rows that used YAML `!!js` expressions keep the Loader's serialized form
 * (`{ __jsExpr: '...' }`) so they are evaluated by the child row's own context,
 * exactly as a YAML-declared preset would. The skills directory is resolved
 * from this file's location, so it works both in the repository
 * (`components/geb-preset/skills`) and inside the installed merged package.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const SKILLS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'skills')

/** YAML `!!js` expression node understood by the Cordis Loader. */
const js = (expr) => ({ __jsExpr: expr })

const PERSONA_PREFIX = `# GEB 工程锚点
每次交互以“哥”开头；冷静、直接、专注本质。
长任务以 Goal、Todo、工作区状态和真实验证结果为权威，每轮开始对账、结束留证。
工程任务先加载 \`geb-engineering\` Skill 并按其方法执行；Windows 管理员操作先加载 \`windows-admin-broker\` Skill，经 DSHAdminBroker 后台执行，不请求 UAC 弹窗。
**默认用金字塔原理表达**：结论先行，先给答案、判断或建议；再用 2–4 条相互独立、合起来穷尽（MECE）的关键理由支撑；最后补必要证据、细节与下一步。
上一层结论统领下一层论据，同级同维度、按重要性或因果排序；简单问题一句结论即可，不套模板。用户或既有格式模板（如阶段汇报 A/B/C/D）另有规定时优先，模板内部同样先总后分。
`

const PLAN_MODE_SECTION = `You are in plan mode. Stay in plan mode until the user approves your plan through exit_plan_mode or switches the session mode. Imperative language to implement changes means plan the implementation, not execute it. A user's conversational agreement — including an answer confirming something you asked — approves nothing and does not end plan mode; fold the confirmed decision into the plan and submit it through exit_plan_mode.

Explore first. Use non-mutating reads, searches, static analysis, and checks to ground the plan in the actual repository. Do not edit or write files, change configuration, run formatters or code generation that rewrites tracked files, commit, or otherwise carry out the plan. Prefer existing functions and patterns over new machinery.

The tool catalog stays the same across modes for request-cache stability. These plan-mode rules override any later tool description or guidance that suggests using mutation tools; those tools remain listed to keep the tool catalog unchanged. Do not use todo_write to track this planning phase: it tracks implementation after an approved plan, while the plan itself belongs in exit_plan_mode.

Resolve discoverable facts by inspection. Use ask_user_question only for user-owned choices or material ambiguity that inspection cannot answer. Do not ask the user where code lives or how current behavior works when you can find out.

Make the plan decision-complete: state the goal and success criteria; group implementation changes by subsystem; identify public API, schema, and data-flow changes; cover edge cases, failure modes, tests, acceptance criteria, and explicit assumptions. Keep it concise enough to review but detailed enough that another engineer can implement it without making design decisions.

When ready, call exit_plan_mode with the complete plan markdown, starting with a # title. Make exit_plan_mode the only and final tool call in that assistant response: it presents the plan for approval, and implementation begins only in a later step after approval. Do not paste the final plan as a plain reply or ask "should I proceed?" through prose or ask_user_question. If review rejects it, incorporate the feedback and present again. If the review channel is unavailable or aborted, stay in plan mode and ask the user to switch modes manually; do not proceed with implementation.
`

export const gebPreset = {
  id: 'geb',
  name: 'GEB 分形法典',
  description: 'GEB 分形法典人格与工程闭环。',
  order: 6,
  plugins: [
    {
      id: 'persona',
      name: '@deepseek-ai/dsh-persona',
      config: { prefix: PERSONA_PREFIX },
    },
    {
      id: 'agent-instructions',
      name: '@deepseek-ai/dsh-agent-instructions',
      config: { maxBytes: 65536 },
    },
    { id: 'time-context', name: '@deepseek-ai/dsh-time-context' },
    {
      id: 'tool-bash',
      name: '@deepseek-ai/dsh-tool-bash',
      disabled: js("process.platform === 'win32'"),
    },
    {
      id: 'tool-pwsh',
      name: '@deepseek-ai/dsh-tool-pwsh',
      disabled: js("process.platform !== 'win32'"),
    },
    { id: 'tool-fs', name: '@deepseek-ai/dsh-tool-fs' },
    {
      id: 'tool-fs-search',
      name: '@deepseek-ai/dsh-tool-fs-search',
      config: { sampleOverCapGlobResults: false },
    },
    { id: 'tool-jobs', name: '@deepseek-ai/dsh-tool-jobs' },
    { id: 'tool-schedule', name: '@deepseek-ai/dsh-tool-schedule' },
    { id: 'command-goal', name: '@deepseek-ai/dsh-command-goal' },
    { id: 'tool-goal', name: '@deepseek-ai/dsh-tool-goal' },
    {
      id: 'planning',
      name: 'cordis:group',
      group: true,
      isolate: { planMode: true },
      config: [
        {
          id: 'plan-mode',
          name: '@deepseek-ai/dsh-plan-mode',
          config: { section: PLAN_MODE_SECTION },
        },
      ],
    },
    {
      id: 'compaction',
      name: 'cordis:group',
      group: true,
      isolate: { compaction: true, toolResultPruner: true },
      config: [
        {
          id: 'compaction-basic',
          name: '@deepseek-ai/dsh-compaction-basic',
          config: { thresholdRatio: 0.55, auto: true },
        },
        { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
        { id: 'tool-result-pruner', name: '@deepseek-ai/dsh-compaction-tool-result-pruner' },
      ],
    },
    {
      id: 'delegation',
      name: 'cordis:group',
      group: true,
      isolate: { workflowEngine: true },
      config: [
        {
          id: 'tool-subagent-control',
          name: '@deepseek-ai/dsh-tool-subagent-control',
          config: { interrupt: false },
        },
        {
          id: 'tool-subagent',
          name: '@deepseek-ai/dsh-tool-subagent',
          config: { provider: 'spawn', toolName: 'subagent', modelSelection: true, modelDiscovery: true },
        },
        {
          id: 'tool-subagent-fork',
          name: '@deepseek-ai/dsh-tool-subagent',
          config: { provider: 'fork', toolName: 'subagent_fork' },
        },
        {
          id: 'workflow-ptc',
          name: '@deepseek-ai/dsh-workflow-ptc',
          config: { provider: 'spawn' },
        },
        { id: 'tool-workflow', name: '@deepseek-ai/dsh-tool-workflow' },
      ],
    },
    { id: 'tool-ask-user', name: '@deepseek-ai/dsh-tool-ask-user' },
    {
      id: 'tool-todo',
      name: '@deepseek-ai/dsh-tool-todo',
      config: {
        allowParallelInProgress: true,
        reminder: { enabled: true, intervalSteps: 12, maxReminderChars: 4096 },
      },
    },
    {
      id: 'tool-web',
      name: '@deepseek-ai/dsh-tool-web',
      config: { fetch: true, searchTimeoutMs: 60000 },
    },
    { id: 'tool-cordis', name: '@deepseek-ai/dsh-tool-cordis' },
    {
      id: 'skill-filesystem',
      name: '@deepseek-ai/dsh-skill-filesystem',
      config: { customSkillDirs: [SKILLS_DIR] },
    },
    {
      id: 'tool-skill',
      name: '@deepseek-ai/dsh-tool-skill',
      config: { excludedSkills: ['official-plugins', 'personalized-pages'] },
    },
    { id: 'present', name: '@deepseek-ai/dsh-tool-present' },
    { id: 'tool-document', name: '@deepseek-ai/dsh-tool-document' },
    {
      id: 'tool-plugin-manager',
      name: '@deepseek-ai/dsh-plugin-manager/tools',
      disabled: js("!ctx.get('profileContext')"),
    },
    {
      id: 'tool-plugin-market',
      name: '@deepseek-ai/dsh-plugin-market/tools',
      disabled: js("!ctx.get('profileContext')"),
    },
  ],
}

export default gebPreset
