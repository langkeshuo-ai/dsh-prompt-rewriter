/**
 * DSH model picker. The host keeps its model trigger, native searchable list,
 * provider labels and selection validation. We supply only a root menu view
 * and a per-session label. No host files, session logs or React internals patched.
 */
window.__ModuleLoader__.load({
  id: 'dsh-continuity-unified',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const { createElement: h, useState, useRef, useEffect, useLayoutEffect, useSyncExternalStore } = React
    const API = '/dsh-codex-continuity/api'
    const RIGHT = 'conversation.input.right'
    const OPTIONS = 'conversation.input.model.options'
    const PERSISTENT = { label: '持续', persistent: true }
    const THEMES = [['blue', 'DSH 蓝'], ['purple', '星云紫']]
    const THEME_KEY = 'dsh-codex-continuity.theme'
    const labels = {
      off: '关闭', none: '无', auto: '自动', minimal: '极低', low: '轻度',
      medium: '中', high: '高', xhigh: '极高', max: 'Max', ultra: 'Ultra', pro: 'Pro',
    }
    const ranks = ['auto', 'off', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'pro']
    const normalize = id => String(id ?? '').toLowerCase().replace(/^(extra[-_ ]?high|very[-_ ]?high)$/, 'xhigh')
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
    const message = e => e?.message || String(e)
    const modelKey = c => JSON.stringify([c?.provider, c?.model])

    // ModelGlance UI is vendored (MIT, DavidLiu12-code) inside this package.
    // It is an internal component library, not a second DSH plugin module.
    const Glance = (() => {
    const React = require('react')
    const { createPortal } = require('react-dom')

    const {
      useCallback,
      useEffect,
      useLayoutEffect,
      useMemo,
      useRef,
      useState,
      useSyncExternalStore,
    } = React

    const h = React.createElement
    const NS = 'modelGlance'

    // ------------------------------------------------------------- dictionaries

    const zh = {
      'trigger.placeholder': '选择模型',
      'trigger.aria': '当前模型：{model}，点击更换',
      'trigger.ariaEmpty': '选择模型',
      'trigger.ariaEffort': '推理强度：{effort}',
      'menu.aria': '模型选择',
      'search.placeholder': '搜索模型…',
      'search.placeholderWide': '搜索模型名称、提供商或简介…',
      'search.clear': '清除搜索',
      'group.favorites': '我的收藏',
      'group.recent': '最近使用',
      'group.all': '全部模型',
      'nav.all': '全部模型',
      'nav.favorites': '我的收藏',
      'nav.recent': '最近使用',
      'nav.providers': '提供商',
      'effort.label': '推理强度',
      'effort.note': '档位越高，思考越久',
      'effort.none': '该模型未声明推理档位',
      'effort.supported': '支持推理强度调节',
      'effort.default': 'Default',
      'current.label': '当前',
      'count.available': '{count} 个可用模型',
      'action.expand': '全部',
      'action.expandTitle': '展开全部模型',
      'action.collapse': '收起为紧凑弹窗',
      'action.close': '关闭',
      'action.retry': '重试',
      'action.reload': '重新加载',
      'favorite.add': '收藏模型',
      'favorite.remove': '取消收藏',
      'status.loading': '正在加载模型…',
      'status.empty': '没有匹配的模型',
      'status.emptyFavorites': '悬停模型行并点击星标即可收藏',
      'status.emptyRecent': '暂无最近使用记录',
      'status.emptyCatalog': '没有可用的模型',
      'status.unavailable': '当前会话不可用',
      'error.switch': '切换失败，仍在用原来的模型（{message}）',
      'error.sessionInUse': '当前会话已被占用，请退出其他正在运行的 DSH 后重试',
      'provider.account': 'DeepSeek 账号',
    }

    const en = {
      'trigger.placeholder': 'Select model',
      'trigger.aria': 'Current model: {model}. Click to change',
      'trigger.ariaEmpty': 'Select model',
      'trigger.ariaEffort': 'Reasoning effort: {effort}',
      'menu.aria': 'Model selection',
      'search.placeholder': 'Search models…',
      'search.placeholderWide': 'Search models, providers, or descriptions…',
      'search.clear': 'Clear search',
      'group.favorites': 'Favorites',
      'group.recent': 'Recent',
      'group.all': 'All models',
      'nav.all': 'All models',
      'nav.favorites': 'Favorites',
      'nav.recent': 'Recent',
      'nav.providers': 'Providers',
      'effort.label': 'Effort',
      'effort.note': 'Higher means longer thinking',
      'effort.none': 'No reasoning efforts advertised',
      'effort.supported': 'Supports reasoning effort',
      'effort.default': 'Default',
      'current.label': 'Current',
      'count.available': '{count} models available',
      'action.expand': 'All',
      'action.expandTitle': 'Browse all models',
      'action.collapse': 'Collapse to popover',
      'action.close': 'Close',
      'action.retry': 'Retry',
      'action.reload': 'Reload',
      'favorite.add': 'Favorite model',
      'favorite.remove': 'Remove favorite',
      'status.loading': 'Loading models…',
      'status.empty': 'No matching model',
      'status.emptyFavorites': 'Hover a model and click the star to favorite it',
      'status.emptyRecent': 'No recently used models yet',
      'status.emptyCatalog': 'No models available',
      'status.unavailable': 'This session is unavailable',
      'error.switch': 'Switch failed, still using the previous model ({message})',
      'error.sessionInUse': 'This session is busy. Quit other running DSH windows and try again',
      'provider.account': 'DeepSeek account',
    }

    // ---------------------------------------------------------------- storage

    const FAVORITES_KEY = 'modelGlance.favorites.v1'
    const RECENT_KEY = 'modelGlance.recent.v1'
    const RECENT_MAX = 8

    function storage() {
      try {
        return window.localStorage
      } catch (error) {
        return null
      }
    }

    function readIds(key) {
      try {
        const raw = storage() && storage().getItem(key)
        if (!raw) return []
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []
        return parsed.filter((item) => typeof item === 'string')
      } catch (error) {
        return []
      }
    }

    function writeIds(key, ids) {
      try {
        const store = storage()
        if (store) store.setItem(key, JSON.stringify(ids))
      } catch (error) {
        /* localStorage can be unavailable or full; the UI still works */
      }
    }

    const rowKey = (provider, model) => provider + '/' + model

    // Curated Apple-grade restrained brand color & monogram mapping.
    // Unknown third-party providers deterministically hash into a 10-color low-saturation palette.
    const FALLBACK_BRANDS = [
      '#3B7BF6', '#0D9488', '#7C5CFA', '#C96442', '#109472',
      '#D44D8A', '#C88218', '#5264F0', '#0284C7', '#E05275',
    ]

    const BRAND_RULES = [
      { test: (id, s) => id === 'deepseek-account' || (/deepseek/i.test(s) && /账号|account/i.test(s)), mono: 'DS', color: '#3B7BF6' },
      { test: (id, s) => /deepseek/i.test(s) && /api/i.test(s), mono: 'API', color: '#0D9488' },
      { test: (id, s) => /deepseek/i.test(s), mono: 'DS', color: '#3B7BF6' },
      { test: (id, s) => /opencode/i.test(s), mono: 'OG', color: '#7C5CFA' },
      { test: (id, s) => /opendesign/i.test(s), mono: 'OD', color: '#D44D8A' },
      { test: (id, s) => /commandcode/i.test(s), mono: 'CC', color: '#C88218' },
      { test: (id, s) => /\bgoat\b|goat-/i.test(s), mono: 'GT', color: '#B87333' },
      { test: (id, s) => /openrout/i.test(s), mono: 'OR', color: '#6C5CE7' },
      { test: (id, s) => /silicon|硅基/i.test(s), mono: 'SF', color: '#5B6CFA' },
      { test: (id, s) => /anthropic|claude/i.test(s), mono: 'AN', color: '#C96442' },
      { test: (id, s) => /azure/i.test(s), mono: 'AZ', color: '#0078D4' },
      { test: (id, s) => /openai/i.test(s), mono: 'OA', color: '#109472' },
      { test: (id, s) => /vertex/i.test(s), mono: 'VX', color: '#0D9488' },
      { test: (id, s) => /google|gemini/i.test(s), mono: 'GM', color: '#5264F0' },
      { test: (id, s) => /zhipu|glm|智谱/i.test(s), mono: 'GL', color: '#4263EB' },
      { test: (id, s) => /qwen|dashscope|alibaba|aliyun|通义|百炼/i.test(s), mono: 'QW', color: '#8655E8' },
      { test: (id, s) => /moonshot|kimi|月之暗面/i.test(s), mono: 'KM', color: '#0284C7' },
      { test: (id, s) => /minimax/i.test(s), mono: 'MM', color: '#E05275' },
      { test: (id, s) => /volc|doubao|bytedance|ark|豆包|火山/i.test(s), mono: 'DB', color: '#2589F5' },
      { test: (id, s) => /stepfun|阶跃/i.test(s), mono: 'ST', color: '#D97706' },
      { test: (id, s) => /hunyuan|tencent|混元|腾讯/i.test(s), mono: 'HY', color: '#0F9D8A' },
      { test: (id, s) => /groq/i.test(s), mono: 'GQ', color: '#E05A2B' },
      { test: (id, s) => /mistral/i.test(s), mono: 'MS', color: '#D96B27' },
      { test: (id, s) => /together/i.test(s), mono: 'TG', color: '#3B6CE8' },
      { test: (id, s) => /fireworks/i.test(s), mono: 'FW', color: '#9333EA' },
      { test: (id, s) => /cloudflare/i.test(s), mono: 'CF', color: '#EA6A1F' },
      { test: (id, s) => /bedrock|aws/i.test(s), mono: 'AW', color: '#D97706' },
      { test: (id, s) => /hugging/i.test(s), mono: 'HF', color: '#D4940A' },
      { test: (id, s) => /perplexity/i.test(s), mono: 'PX', color: '#0E8A8A' },
      { test: (id, s) => /xai|grok/i.test(s), mono: 'XA', color: '#6B7280' },
      { test: (id, s) => /ollama/i.test(s), mono: 'OL', color: '#78716C' },
      { test: (id, s) => /lmstudio|lm-studio/i.test(s), mono: 'LM', color: '#78716C' },
      { test: (id, s) => /vllm/i.test(s), mono: 'VL', color: '#64748B' },
    ]

    function hashString(text) {
      let hash = 2166136261
      for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i)
        hash = Math.imul(hash, 16777619)
      }
      return hash >>> 0
    }

    function providerMonogram(name, id) {
      const rawName = String(name || id || '').trim()
      const asciiWords = rawName.match(/[A-Za-z0-9]+/g)
      if (asciiWords && asciiWords.length >= 2) {
        return (asciiWords[0][0] + asciiWords[1][0]).toUpperCase()
      }
      if (asciiWords && asciiWords.length === 1) {
        return asciiWords[0].slice(0, 2).toUpperCase()
      }
      return rawName.slice(0, 1).toUpperCase() || 'M'
    }

    function providerBrand(name, id) {
      const combined = String(id || '') + ' ' + String(name || '')
      for (const rule of BRAND_RULES) {
        if (rule.test(id, combined)) return { mono: rule.mono, color: rule.color }
      }
      const key = String(id || name || 'provider').toLowerCase()
      return {
        mono: providerMonogram(name, id),
        color: FALLBACK_BRANDS[hashString(key) % FALLBACK_BRANDS.length],
      }
    }

    // The host can carry a verbose error payload; keep one readable line.
    function tidyDetail(value) {
      const text = typeof value === 'string' ? value : String(value === undefined ? '' : value)
      const flat = text.replace(/\s+/g, ' ').trim()
      return flat.length > 160 ? flat.slice(0, 160) + '...' : flat
    }

    // ----------------------------------------------------------------- icons

    const svg = (props, ...children) =>
      h('svg', Object.assign({ viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, props), ...children)

    const iconChevron = () =>
      svg({ width: 11, height: 11, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, className: 'mg-chevron' },
        h('path', { d: 'M4.2 6.5 8 10.2 11.8 6.5', strokeLinecap: 'round', strokeLinejoin: 'round' }))

    const iconCheck = () =>
      svg({ width: 13, height: 13, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 },
        h('path', { d: 'M3.2 8.5 6.4 11.7 13 4.8', strokeLinecap: 'round', strokeLinejoin: 'round' }))

    const iconStar = (filled) =>
      svg({ width: 13, height: 13, fill: filled ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' },
        h('path', { d: 'M8 2.1 9.8 5.8 13.8 6.4 10.9 9.2 11.6 13.2 8 11.3 4.4 13.2 5.1 9.2 2.2 6.4 6.2 5.8Z' }))

    const iconSpark = () =>
      svg({ width: 10, height: 10, fill: 'currentColor', className: 'mg-spark-svg' },
        h('path', { d: 'M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z' }))

    const iconClose = () =>
      svg({ width: 13, height: 13, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 },
        h('path', { d: 'M4.2 4.2 11.8 11.8M11.8 4.2 4.2 11.8', strokeLinecap: 'round' }))

    const iconCollapse = () =>
      svg({ width: 13, height: 13, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M10 3.5H12.5V6' }),
        h('path', { d: 'M12.5 3.5 9 7' }),
        h('path', { d: 'M6 12.5H3.5V10' }),
        h('path', { d: 'M3.5 12.5 7 9' }))

    const iconArrowUpRight = () =>
      svg({ width: 11, height: 11, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M5 11 11 5M6 5h5v5' }))

    const iconSearch = () =>
      svg({ width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, className: 'mg-search-icon' },
        h('circle', { cx: 7.2, cy: 7.2, r: 4.5 }),
        h('path', { d: 'M10.6 10.6 13.8 13.8', strokeLinecap: 'round' }))

    const iconGrid = () =>
      svg({ width: 13, height: 13, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, className: 'mg-nav-ico' },
        h('rect', { x: 2.5, y: 2.5, width: 4.5, height: 4.5, rx: 1.2 }),
        h('rect', { x: 9, y: 2.5, width: 4.5, height: 4.5, rx: 1.2 }),
        h('rect', { x: 2.5, y: 9, width: 4.5, height: 4.5, rx: 1.2 }),
        h('rect', { x: 9, y: 9, width: 4.5, height: 4.5, rx: 1.2 }))

    const iconClock = () =>
      svg({ width: 13, height: 13, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', className: 'mg-nav-ico' },
        h('circle', { cx: 8, cy: 8, r: 5.5 }),
        h('path', { d: 'M8 4.8V8L10.2 9.4' }))

    const iconAlert = () =>
      svg({ width: 13, height: 13, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', className: 'mg-alert-ico' },
        h('circle', { cx: 8, cy: 8, r: 5.8 }),
        h('path', { d: 'M8 5.2v3.3M8 11h.01' }))

    // ------------------------------------------------------------------- CSS
    // Apple / Arc Liquid-Glass Aesthetic — strictly derived from DSH --dsw-alias-* tokens

    const CSS = `
.mg-trigger{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%;height:28px;padding:0 9px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;font-weight:500;letter-spacing:-.012em;line-height:1;cursor:pointer}
.mg-trigger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.mg-trigger[aria-expanded="true"]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);box-shadow:inset 0 0 0 .5px color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.mg-trigger:disabled{opacity:.55;cursor:default}
.mg-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.mg-trigger-name{display:none}
.mg-trigger-dot{flex:none;width:6px;height:6px;border-radius:999px;background:var(--mg-brand,var(--dsw-alias-brand-primary));opacity:.9}
.mg-trigger-effort{flex:none;display:inline-flex;align-items:center;gap:3px;height:19px;padding:0 7px;border:0;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-secondary);font-size:10.5px;font-weight:550;letter-spacing:.01em;line-height:1}
.mg-trigger-effort-text{display:none}
.mg-trigger:hover:not(:disabled) .mg-trigger-effort{color:var(--dsw-alias-label-primary)}
.mg-chevron{flex:none;color:var(--dsw-alias-label-secondary);opacity:.8}
.mg-spark-svg{flex:none;opacity:.8}

.mg-pop{
  --mg-hair:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);
  --mg-hair-soft:color-mix(in srgb,var(--dsw-alias-label-primary) 5.5%,transparent);
  --mg-hover:color-mix(in srgb,var(--dsw-alias-label-primary) 4.5%,transparent);
  --mg-active:color-mix(in srgb,var(--dsw-alias-label-primary) 7.5%,transparent);
  --mg-track:color-mix(in srgb,var(--dsw-alias-label-primary) 5.5%,transparent);
  --mg-surface:color-mix(in srgb,var(--dsw-alias-bg-base) 86%,transparent);
  --mg-rail:color-mix(in srgb,var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base)) 72%,transparent);
  --mg-dock:color-mix(in srgb,var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base)) 76%,transparent);
  --mg-tint-bg:12%;
  --mg-tint-ring:22%;
  --mg-chip-tint:13%;
  position:relative;min-height:0;z-index:2147483000;display:flex;flex-direction:column;box-sizing:border-box;
  border:0;border-radius:18px;overflow:hidden;
  background:var(--mg-surface);
  backdrop-filter:blur(34px) saturate(185%);-webkit-backdrop-filter:blur(34px) saturate(185%);
  color:var(--dsw-alias-label-primary);
  box-shadow:0 30px 70px -16px rgba(15,23,42,.20),0 10px 24px -8px rgba(15,23,42,.08),0 0 0 .5px color-mix(in srgb,var(--dsw-alias-label-primary) 11%,transparent),inset 0 1px 0 rgba(255,255,255,.55);
  font-size:13px;line-height:1.4;text-align:left;outline:none
}
.mg-pop *{box-sizing:border-box}
@media (prefers-color-scheme: dark){
  .mg-pop{
    --mg-tint-bg:17%;
    --mg-tint-ring:28%;
    --mg-chip-tint:18%;
    box-shadow:0 36px 84px -14px rgba(0,0,0,.72),0 12px 28px -6px rgba(0,0,0,.46),0 0 0 .5px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.12)
  }
  .mg-seg-thumb{
    background:color-mix(in srgb,var(--dsw-alias-label-primary) 15%,var(--dsw-alias-bg-base));
    box-shadow:0 1px 3px rgba(0,0,0,.4),inset 0 .5px 0 rgba(255,255,255,.16)
  }
}

.mg-cmd-bar{flex:none;display:flex;align-items:center;gap:9px;height:44px;padding:0 14px;border-bottom:1px solid var(--mg-hair-soft)}
.mg-search-icon{flex:none;color:var(--dsw-alias-label-secondary);opacity:.72}
.mg-pop input.mg-search-input{flex:1 1 auto;min-width:0;height:28px;padding:0;margin:0;border:0;border-radius:0;background:transparent;box-shadow:none;appearance:none;-webkit-appearance:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:13.5px;letter-spacing:-.01em;line-height:28px;outline:none}
.mg-pop input.mg-search-input::-webkit-search-cancel-button{display:none}
.mg-pop input.mg-search-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.68}
.mg-kbd{flex:none;font-size:10px;font-weight:550;color:var(--dsw-alias-label-secondary);opacity:.72;padding:2px 6px;border-radius:5px;background:var(--mg-track);letter-spacing:.04em;user-select:none}

.mg-chips{flex:none;display:flex;align-items:center;gap:6px;padding:8px 10px 4px}
.mg-chips-pin{flex:none;display:flex;align-items:center;gap:6px}
.mg-chips-divider{width:1px;height:14px;background:var(--mg-hair);flex:none}
.mg-chips-rail-wrap{position:relative;flex:1;min-width:0;display:flex;align-items:center}
.mg-chips-rail{display:flex;align-items:center;gap:4px;overflow-x:auto;scroll-behavior:smooth;scrollbar-width:none;padding:1px 14px 1px 2px;mask-image:linear-gradient(to right,transparent 0,black 8px,black calc(100% - 22px),transparent 100%);-webkit-mask-image:linear-gradient(to right,transparent 0,black 8px,black calc(100% - 22px),transparent 100%)}
.mg-chips-rail.at-start{mask-image:linear-gradient(to right,black 0,black calc(100% - 22px),transparent 100%);-webkit-mask-image:linear-gradient(to right,black 0,black calc(100% - 22px),transparent 100%)}
.mg-chips-rail.at-end{mask-image:linear-gradient(to right,transparent 0,black 10px,black 100%);-webkit-mask-image:linear-gradient(to right,transparent 0,black 10px,black 100%)}
.mg-chips-rail.no-overflow{mask-image:none;-webkit-mask-image:none;padding-right:2px}
.mg-chips-rail::-webkit-scrollbar{display:none}
.mg-chip{flex:none;display:inline-flex;align-items:center;gap:5px;height:25px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:480;line-height:25px;cursor:pointer;white-space:nowrap}
.mg-chip:hover{background:var(--mg-hover);color:var(--dsw-alias-label-primary)}
.mg-chip.is-on{background:var(--mg-active);color:var(--dsw-alias-label-primary);font-weight:580;box-shadow:inset 0 0 0 .5px var(--mg-hair)}
.mg-chip.is-brand.is-on{background:color-mix(in srgb,var(--mg-brand) var(--mg-chip-tint),transparent);color:var(--mg-brand);box-shadow:inset 0 0 0 .5px color-mix(in srgb,var(--mg-brand) var(--mg-tint-ring),transparent)}
.mg-chip-dot{flex:none;width:5.5px;height:5.5px;border-radius:999px;background:var(--mg-brand);opacity:.8}
.mg-chip.is-on .mg-chip-dot{opacity:1}
.mg-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}

.mg-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:6px 7px 8px}
.mg-scroll::-webkit-scrollbar,.mg-list-scroll::-webkit-scrollbar,.mg-nav::-webkit-scrollbar{width:4px}
.mg-scroll::-webkit-scrollbar-track,.mg-list-scroll::-webkit-scrollbar-track,.mg-nav::-webkit-scrollbar-track{background:transparent}
.mg-scroll::-webkit-scrollbar-thumb,.mg-list-scroll::-webkit-scrollbar-thumb,.mg-nav::-webkit-scrollbar-thumb{background:var(--mg-hair);border-radius:999px}

.mg-sect{display:flex;align-items:center;gap:6px;padding:10px 10px 4px;color:var(--dsw-alias-label-secondary);opacity:.78;font-size:10.5px;font-weight:560;letter-spacing:.04em;text-transform:uppercase}
.mg-scroll>.mg-sect:first-child{padding-top:4px}
.mg-sect b{font-weight:560}
.mg-sect .n{font-variant-numeric:tabular-nums;opacity:.75}

.mg-row{position:relative;display:flex;align-items:center;gap:9px;height:38px;padding:0 7px 0 9px;border-radius:10px;cursor:pointer;box-sizing:border-box}
.mg-row:hover{background:var(--mg-hover)}
.mg-row.is-active{background:var(--mg-active);box-shadow:inset 0 0 0 .5px var(--mg-hair)}
.mg-row[aria-selected="true"]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7.5%,transparent);box-shadow:inset 0 .5px 0 rgba(255,255,255,.22)}
.mg-row[aria-selected="true"]:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 9.5%,transparent)}
.mg-row[aria-selected="true"] .mg-name{font-weight:580;color:var(--dsw-alias-label-primary)}

.mg-monogram{flex:none;min-width:22px;height:19px;padding:0 4px;border-radius:6px;background:color-mix(in srgb,var(--mg-brand,var(--dsw-alias-label-secondary)) var(--mg-tint-bg),transparent);box-shadow:inset 0 0 0 .5px color-mix(in srgb,var(--mg-brand,var(--dsw-alias-label-secondary)) var(--mg-tint-ring),transparent);color:var(--mg-brand,var(--dsw-alias-label-secondary));font-size:9px;font-weight:680;letter-spacing:-.01em;display:inline-flex;align-items:center;justify-content:center;user-select:none}

.mg-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;letter-spacing:-.012em;color:var(--dsw-alias-label-primary)}
.mg-reason-glyph{flex:none;display:inline-flex;align-items:center;color:var(--dsw-alias-label-secondary);opacity:.62}
.mg-row[aria-selected="true"] .mg-reason-glyph{color:var(--dsw-alias-brand-primary);opacity:.92}

.mg-desc{flex:0 1 auto;min-width:0;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;color:var(--dsw-alias-label-secondary);opacity:.78;font-size:11.5px}
.mg-prov{flex:none;color:var(--dsw-alias-label-secondary);opacity:.78;font-size:11px;white-space:nowrap;text-align:right}
.mg-check{flex:none;width:15px;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-brand-primary)}

.mg-star{flex:none;display:flex;align-items:center;justify-content:center;width:24px;height:24px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;opacity:0}
.mg-row:hover .mg-star,.mg-row:focus-within .mg-star,.mg-star.is-on{opacity:1}
.mg-star:hover{background:var(--mg-active);color:var(--dsw-alias-label-primary)}
.mg-star:active{transform:scale(.92)}
.mg-star.is-on{color:var(--dsw-alias-warn-primary,#d98a1c)}
.mg-star:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}

.mg-foot{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px 8px 12px;border-top:1px solid var(--mg-hair-soft);background:var(--mg-dock)}
.mg-foot-left{display:flex;align-items:center;gap:7px;min-width:0}
.mg-foot-right{display:flex;align-items:center;gap:8px;flex:none}
.mg-foot-label{color:var(--dsw-alias-label-secondary);font-size:11px;letter-spacing:.01em;white-space:nowrap}
.mg-foot-count{color:var(--dsw-alias-label-secondary);opacity:.8;font-size:11px;padding-left:2px;white-space:nowrap}
.mg-foot-cur{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:12px}
.mg-foot-cur b{font-weight:580;color:var(--dsw-alias-label-primary)}
.mg-foot-note{color:var(--dsw-alias-label-secondary);opacity:.78;font-size:11px;white-space:nowrap}

.mg-more{flex:none;display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:500;cursor:pointer;white-space:nowrap}
.mg-more:hover{background:var(--mg-hover);color:var(--dsw-alias-label-primary)}
.mg-more:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}

.mg-seg{position:relative;display:inline-flex;align-items:center;padding:2px;border-radius:999px;background:var(--mg-track)}
.mg-seg-thumb{position:absolute;top:2px;bottom:2px;left:0;border-radius:999px;background:var(--dsw-alias-bg-base);box-shadow:0 1px 3px rgba(0,0,0,.12),0 0 0 .5px color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);pointer-events:none;z-index:0;transition:transform 200ms cubic-bezier(.22,1,.36,1),width 200ms cubic-bezier(.22,1,.36,1),opacity 120ms ease}
.mg-seg button{position:relative;z-index:1;height:22px;min-width:34px;padding:0 8px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;font-weight:500;cursor:pointer;white-space:nowrap}
.mg-seg button:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.mg-seg button.is-on{color:var(--dsw-alias-label-primary);font-weight:600}
.mg-seg button:disabled{opacity:.5;cursor:default}
.mg-seg button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}

.mg-status{padding:28px 14px;color:var(--dsw-alias-label-secondary);opacity:.82;font-size:12px;line-height:1.6;text-align:center}
.mg-status-reset{margin-top:8px;height:26px;padding:0 11px;border:1px solid var(--mg-hair);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer}
.mg-status-reset:hover{background:var(--mg-hover);color:var(--dsw-alias-label-primary)}

.mg-spin{display:inline-block;width:12px;height:12px;border:1.5px solid color-mix(in srgb,var(--dsw-alias-label-secondary) 35%,transparent);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;flex:none;animation:mg-spin .65s linear infinite}
@keyframes mg-spin{to{transform:rotate(360deg)}}

.mg-error{display:flex;align-items:center;gap:8px;margin:8px 10px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 24%,transparent);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent);color:var(--dsw-alias-state-error-primary);font-size:12px}
.mg-error button{margin-left:auto;height:24px;padding:0 10px;border:1px solid currentColor;border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:11px;cursor:pointer}
.mg-foot-error{display:flex;align-items:center;gap:7px;padding:8px 12px;border-top:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 22%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);color:var(--dsw-alias-state-error-primary);font-size:11.5px}
.mg-alert-ico{flex:none}

.mg-pane{width:100%}
.mg-head-divider{width:1px;height:16px;background:var(--mg-hair-soft);margin:0 3px;flex:none}
.mg-head-actions{display:flex;align-items:center;gap:3px;flex:none}
.mg-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;flex:none}
.mg-icon-btn:hover{background:var(--mg-hover);color:var(--dsw-alias-label-primary)}
.mg-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}

.mg-body{flex:1;min-height:0;display:flex}
.mg-nav{flex:none;width:182px;padding:10px 8px;border-right:1px solid var(--mg-hair-soft);background:var(--mg-rail);overflow-y:auto}
.mg-nav-item{display:flex;align-items:center;gap:8px;width:100%;height:33px;padding:0 9px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;font-weight:480;cursor:pointer;text-align:left}
.mg-nav-item:hover{background:var(--mg-hover);color:var(--dsw-alias-label-primary)}
.mg-nav-item.is-on{background:var(--mg-active);box-shadow:inset 0 .5px 0 rgba(255,255,255,.2);color:var(--dsw-alias-label-primary);font-weight:570}
.mg-nav-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.mg-nav-ico{flex:none;opacity:.75}
.mg-nav-item.is-on .mg-nav-ico{opacity:1}
.mg-nav-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mg-nav-count{margin-left:auto;color:var(--dsw-alias-label-secondary);opacity:.72;font-size:11px;font-variant-numeric:tabular-nums}
.mg-nav-item.is-on .mg-nav-count{color:var(--dsw-alias-brand-primary);opacity:1}
.mg-nav-sep{height:1px;margin:10px 6px;background:var(--mg-hair-soft)}
.mg-nav-head{padding:4px 9px 6px;color:var(--dsw-alias-label-secondary);opacity:.68;font-size:10px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}

.mg-list{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
.mg-list-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:6px 10px 10px}
.mg-group-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:6px;padding:10px 10px 4px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 96%,transparent);color:var(--dsw-alias-label-secondary);opacity:.86;font-size:10.5px;font-weight:620;letter-spacing:.05em;text-transform:uppercase}
.mg-group-dot{flex:none;width:6px;height:6px;border-radius:999px;background:var(--mg-brand,var(--dsw-alias-label-secondary))}
.mg-group-head:first-child{padding-top:4px}
.mg-pane .mg-row{height:40px}

.mg-row,.mg-chip,.mg-nav-item,.mg-more,.mg-seg button,.mg-star,.mg-trigger,.mg-icon-btn{transition:background-color 110ms ease,color 110ms ease,opacity 120ms ease,box-shadow 110ms ease,transform 110ms ease}
@media (prefers-reduced-motion: no-preference){.mg-pop{animation:mg-in .16s cubic-bezier(.16,1,.3,1)}}
@keyframes mg-in{from{opacity:0;transform:translateY(5px) scale(.988)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.mg-pop{animation:none}.mg-spin{animation:none}.mg-seg-thumb{transition:none}}
`

    // -------------------------------------------------------------- component

    function ModelGlance(props) {
      const { locked, available, directory, load, select, t: translate, continuityStore, continuityPalette } = props
      const t = useCallback(
        (key, vars) => {
          const raw = translate ? translate(key, vars) : key
          if (!vars) return raw
          return String(raw).replace(/\{(\w+)\}/g, (match, name) =>
            vars[name] === undefined ? match : String(vars[name]))
        },
        [translate],
      )

      const state = useSyncExternalStore(
        useCallback((notify) => directory.subscribe(notify), [directory]),
        useCallback(() => directory.getSnapshot(), [directory]),
        useCallback(() => directory.getSnapshot(), [directory]),
      )

      const [open, setOpen] = useState(false)
      const [expanded, setExpanded] = useState(false)
      const [continuityPage, setContinuityPage] = useState(false)
      const continuityView = useSyncExternalStore(
        useCallback((notify) => continuityStore ? continuityStore.subscribe(notify) : () => {}, [continuityStore]),
        useCallback(() => continuityStore ? continuityStore.snapshot() : null, [continuityStore]),
        useCallback(() => continuityStore ? continuityStore.snapshot() : null, [continuityStore]),
      )
      const continuityLevel = continuityStore && continuityView ? currentLevel(continuityView) : null
      const [query, setQuery] = useState('')
      const [providerFilter, setProviderFilter] = useState('all')
      const [navKey, setNavKey] = useState('all')
      const [activeIndex, setActiveIndex] = useState(-1)
      // Keyboard highlight only appears once the user actually navigated with
      // the arrow keys; opening the panel must not look like a pre-selection.
      const [keysActive, setKeysActive] = useState(false)
      const [switchError, setSwitchError] = useState(null)
      const [pos, setPos] = useState(null)
      const [favoriteIds, setFavoriteIds] = useState(() => readIds(FAVORITES_KEY))
      const [recentIds, setRecentIds] = useState(() => readIds(RECENT_KEY))
      const [thumbStyle, setThumbStyle] = useState(null)
      const [railEdge, setRailEdge] = useState('no-overflow')

      const rootRef = useRef(null)
      const panelRef = useRef(null)
      const searchRef = useRef(null)
      const segRef = useRef(null)
      const chipsRailRef = useRef(null)

      const current = state && state.current ? state.current : null
      const groups = (state && state.groups) || []
      const status = state && state.status ? state.status : 'idle'
      // The shipped build publishes `pending` as undefined on some snapshots, so
      // compare against null rather than against a concrete null value.
      const busy = Boolean(state && state.pending != null)
      const pendingKey = state && state.pending ? rowKey(state.pending.provider, state.pending.model) : null

      // Load the directory as soon as the seat mounts, otherwise the trigger has
      // no model to show until the user opens the panel once.
      useEffect(() => {
        if (available) load()
      }, [available, load])

      // The host has no history API, so the model a session is already using is
      // the only honest seed for "recent". Everything after that is recorded
      // when a switch actually succeeds.
      const currentKey = current ? rowKey(current.provider, current.model) : null
      useEffect(() => {
        if (!currentKey) return
        setRecentIds((previous) => {
          if (previous[0] === currentKey) return previous
          const next = [currentKey].concat(previous.filter((item) => item !== currentKey)).slice(0, RECENT_MAX)
          writeIds(RECENT_KEY, next)
          return next
        })
      }, [currentKey])

      const rows = useMemo(() => {
        const list = []
        for (const group of groups) {
          const providerName = group.id === 'deepseek-account' ? t('provider.account') : group.name
          const brand = providerBrand(providerName, group.id)
          for (const model of group.models || []) {
            list.push({
              key: rowKey(group.id, model.id),
              providerId: group.id,
              providerName,
              monogram: brand.mono,
              brandColor: brand.color,
              model,
              name: model.name || model.id,
              description: model.description || '',
              reasoning: model.reasoning,
            })
          }
        }
        return list
      }, [groups, t])

      const currentRow = useMemo(() => rows.find((row) => row.key === currentKey) || null, [rows, currentKey])
      const reasoning = currentRow ? currentRow.reasoning : undefined
      const efforts = reasoning && Array.isArray(reasoning.efforts) ? reasoning.efforts : []
      const effectiveEffort = current && current.reasoningEffort !== undefined
        ? current.reasoningEffort
        : (reasoning ? reasoning.defaultEffort : undefined)

      const effortName = (() => {
        if (!reasoning) return state && state.retainedEffort ? state.retainedEffort : null
        if (effectiveEffort === undefined) return t('effort.default')
        const match = efforts.find((item) => item.id === effectiveEffort)
        if (match) return match.name
        return effectiveEffort
      })()

      const matches = useCallback((row) => {
        const needle = query.trim().toLowerCase()
        if (!needle) return true
        const haystack = (row.name + ' ' + row.model.id + ' ' + row.providerName + ' ' + row.description).toLowerCase()
        return haystack.indexOf(needle) !== -1
      }, [query])

      const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds])
      const favoriteRows = useMemo(() => rows.filter((row) => favoriteSet.has(row.key)), [rows, favoriteSet])
      const recentRows = useMemo(
        () => recentIds.map((key) => rows.find((row) => row.key === key)).filter(Boolean),
        [recentIds, rows],
      )

      const providers = useMemo(() => {
        const seen = new Map()
        for (const group of groups) {
          if (!seen.has(group.id)) {
            const name = group.id === 'deepseek-account' ? t('provider.account') : group.name
            const brand = providerBrand(name, group.id)
            seen.set(group.id, {
              id: group.id,
              name,
              monogram: brand.mono,
              brandColor: brand.color,
              count: rows.filter((row) => row.providerId === group.id).length,
            })
          }
        }
        return Array.from(seen.values())
      }, [groups, rows, t])

      const multiProvider = providers.length >= 2

      // The compact chip row is a compact-surface control. Expanding must not
      // keep a provider hidden behind a chip the expanded panel cannot show.
      const scoped = useMemo(() => {
        if (expanded || !multiProvider || providerFilter === 'all') return rows
        return rows.filter((row) => row.providerId === providerFilter)
      }, [rows, expanded, multiProvider, providerFilter])
      const visible = useMemo(() => scoped.filter(matches), [scoped, matches])

      // Left navigation always answers from the full catalog; a navigation entry
      // that announces N models must be able to show those N rows.
      const paneRows = useMemo(() => {
        if (navKey === 'favorites') return favoriteRows.filter(matches)
        if (navKey === 'recent') return recentRows.filter(matches)
        if (navKey.indexOf('provider:') === 0) {
          const id = navKey.slice('provider:'.length)
          return rows.filter((row) => row.providerId === id && matches(row))
        }
        return visible
      }, [navKey, favoriteRows, recentRows, rows, visible, matches])

      const keyboardRows = expanded ? paneRows : visible
      // Highlight by row identity, not by render index: the same catalog row can
      // be drawn in more than one section, so positional indices no longer match.
      const activeRow = keysActive && activeIndex >= 0 ? keyboardRows[activeIndex] : null
      const activeKey = activeRow ? activeRow.key : null

      const showEfforts = efforts.length > 0 && Boolean(currentRow)
      const triggerLabel = currentRow ? currentRow.name : t('trigger.placeholder')

      const close = useCallback(() => {
        setOpen(false)
        setExpanded(false)
        setContinuityPage(false)
        setProviderFilter('all')
        setNavKey('all')
        setQuery('')
        setActiveIndex(-1)
        setKeysActive(false)
        setSwitchError(null)
      }, [])

      const openPanel = useCallback(() => {
        setOpen(true)
        setContinuityPage(false)
        setActiveIndex(-1)
        setKeysActive(false)
        setSwitchError(null)
      }, [])

      const openContinuity = useCallback(() => {
        setExpanded(false)
        openPanel()
        setContinuityPage(true)
      }, [openPanel])

      // Handing the compact chip filter over to the left navigation, and back.
      const expandPanel = useCallback(() => {
        setExpanded(true)
        setNavKey('all')
        setActiveIndex(-1)
        setKeysActive(false)
      }, [])

      const collapsePanel = useCallback(() => {
        setExpanded(false)
        setNavKey('all')
        setActiveIndex(-1)
        setKeysActive(false)
      }, [])

      // ------------------------------------------------------------- placement

      const place = useCallback(() => {
        const trigger = rootRef.current
        const panel = panelRef.current
        if (!trigger) return
        const rect = trigger.getBoundingClientRect()
        const viewportWidth = window.innerWidth
        const viewportHeight = window.innerHeight
        const width = Math.min(expanded ? 720 : 356, viewportWidth - 24)
        const gap = 8
        const roomAbove = rect.top - gap - 12
        const roomBelow = viewportHeight - rect.bottom - gap - 12
        const maxHeight = Math.round(Math.max(180, Math.min(expanded ? 520 : 480, Math.max(roomAbove, roomBelow))))
        const measured = panel ? panel.getBoundingClientRect().height : 0
        const height = Math.round(Math.min(measured > 0 ? measured : maxHeight, maxHeight))
        let left = Math.round(rect.right - width)
        left = Math.max(12, Math.min(left, Math.round(viewportWidth - width - 12)))
        let top = Math.round(rect.top - gap - height)
        if (top < 12) top = Math.round(Math.min(rect.bottom + gap, viewportHeight - height - 12))
        top = Math.max(12, top)
        setPos((previous) => {
          if (previous && previous.left === left && previous.top === top && previous.width === width && previous.maxHeight === maxHeight) return previous
          return { left, top, width, maxHeight }
        })
      }, [expanded])

      useLayoutEffect(() => {
        if (!open) {
          setPos((previous) => (previous === null ? previous : null))
          return undefined
        }
        place()
        const panel = panelRef.current
        let observer = null
        if (panel && typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => place())
          observer.observe(panel)
        }
        const onResize = () => place()
        window.addEventListener('resize', onResize)
        window.addEventListener('scroll', onResize, true)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', onResize)
          window.removeEventListener('scroll', onResize, true)
        }
      }, [open, expanded, continuityPage, place, rows.length, visible.length, query, navKey, providerFilter])

      // Measure & slide the segmented-control pill thumb smoothly.
      useLayoutEffect(() => {
        if (!open || !showEfforts || !segRef.current) {
          setThumbStyle((previous) => (previous === null ? previous : null))
          return
        }
        const seg = segRef.current
        const activeBtn = seg.querySelector('button.is-on')
        if (!activeBtn) {
          setThumbStyle((previous) => (previous === null ? previous : null))
          return
        }
        const nextWidth = activeBtn.offsetWidth + 'px'
        const nextTransform = 'translateX(' + activeBtn.offsetLeft + 'px)'
        setThumbStyle((previous) => {
          if (previous && previous.width === nextWidth && previous.transform === nextTransform) return previous
          return { width: nextWidth, transform: nextTransform, opacity: 1 }
        })
      }, [open, expanded, showEfforts, effectiveEffort, efforts.length])

      // Keep horizontal provider rail edge-fade mask synchronized.
      const syncRailFade = useCallback(() => {
        const rail = chipsRailRef.current
        if (!rail) return
        const maxScroll = rail.scrollWidth - rail.clientWidth
        let next = 'middle'
        if (maxScroll <= 2) next = 'no-overflow'
        else if (rail.scrollLeft <= 2) next = 'at-start'
        else if (rail.scrollLeft >= maxScroll - 2) next = 'at-end'
        setRailEdge((previous) => (previous === next ? previous : next))
      }, [])

      useLayoutEffect(() => {
        if (!open || expanded || !multiProvider) return undefined
        syncRailFade()
        const rail = chipsRailRef.current
        let observer = null
        if (rail && typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => syncRailFade())
          observer.observe(rail)
        }
        return () => {
          if (observer) observer.disconnect()
        }
      }, [open, expanded, multiProvider, providers.length, syncRailFade])

      const onChipsWheel = useCallback((event) => {
        const rail = chipsRailRef.current
        if (!rail || rail.scrollWidth <= rail.clientWidth + 2) return
        if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
          event.preventDefault()
          rail.scrollLeft += event.deltaY
          syncRailFade()
        }
      }, [syncRailFade])

      // Keep keyboard-highlighted row visible when navigating long catalogs.
      useEffect(() => {
        if (!open || !keysActive || !activeKey || !panelRef.current) return
        const node = panelRef.current.querySelector('.mg-row.is-active')
        if (node && typeof node.scrollIntoView === 'function') {
          node.scrollIntoView({ block: 'nearest' })
        }
      }, [open, keysActive, activeKey])

      // Focus: the search field when expanded, the panel otherwise, so the
      // keyboard handler is always reachable without a mouse.
      useEffect(() => {
        if (!open || !pos) return
        if (continuityPage && panelRef.current) panelRef.current.focus()
        else if (expanded && searchRef.current) searchRef.current.focus()
        else if (panelRef.current) panelRef.current.focus()
      }, [open, expanded, continuityPage, pos])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          const panel = panelRef.current
          const trigger = rootRef.current
          const target = event.target
          if (panel && panel.contains(target)) return
          if (trigger && trigger.contains(target)) return
          close()
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          close()
          const trigger = rootRef.current
          if (trigger) trigger.focus()
        }
        window.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('mousedown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('mousedown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open, close])

      // ------------------------------------------------------------- selection

      const toSelection = useCallback((row) => {
        const sameRoute = Boolean(current && current.provider === row.providerId && current.model === row.model.id)
        const next = { provider: row.providerId, model: row.model.id }
        const fallback = row.reasoning ? row.reasoning.defaultEffort : undefined
        const effort = sameRoute ? (current.reasoningEffort !== undefined ? current.reasoningEffort : fallback) : fallback
        if (effort !== undefined) next.reasoningEffort = effort
        return next
      }, [current])

      const describeFailure = useCallback((result) => {
        if (!result || result.ok) return null
        const error = result.error || {}
        if (error.code === 'session/writer-held') return t('error.sessionInUse')
        const detail = tidyDetail(error.message || error.code || 'unknown')
        return t('error.switch', { message: detail })
      }, [t])

      const rememberRecent = useCallback((key) => {
        setRecentIds((previous) => {
          if (previous[0] === key) return previous
          const next = [key].concat(previous.filter((item) => item !== key)).slice(0, RECENT_MAX)
          writeIds(RECENT_KEY, next)
          return next
        })
      }, [])

      const submit = useCallback(async (row) => {
        if (!row || busy) return
        setSwitchError(null)
        const stayingOpen = expanded
        try {
          const result = await select(toSelection(row))
          const failure = describeFailure(result)
          if (failure) {
            // A rejected selection must leave the previous model in place; the
            // host is the only owner of `current`, so nothing is rewritten here.
            setSwitchError({ key: row.key, message: failure })
            return
          }
          rememberRecent(row.key)
          if (!stayingOpen) {
            close()
            const trigger = rootRef.current
            if (trigger) trigger.focus()
          }
        } catch (error) {
          setSwitchError({ key: row.key, message: t('error.switch', { message: tidyDetail(error && error.message) }) })
        }
      }, [busy, expanded, select, toSelection, describeFailure, rememberRecent, close, t])

      const submitEffort = useCallback(async (effortId) => {
        if (busy || !currentRow) return
        const next = { provider: currentRow.providerId, model: currentRow.model.id }
        if (effortId !== undefined) next.reasoningEffort = effortId
        setSwitchError(null)
        try {
          const result = await select(next)
          const failure = describeFailure(result)
          if (failure) setSwitchError({ key: currentRow.key, message: failure })
        } catch (error) {
          setSwitchError({ key: currentRow.key, message: t('error.switch', { message: tidyDetail(error && error.message) }) })
        }
      }, [busy, currentRow, select, describeFailure, t])

      const toggleFavorite = useCallback((key) => {
        setFavoriteIds((previous) => {
          const next = previous.indexOf(key) === -1
            ? [key].concat(previous)
            : previous.filter((item) => item !== key)
          writeIds(FAVORITES_KEY, next)
          return next
        })
      }, [])

      const onSearchKeyDown = useCallback((event) => {
        // Chinese/Japanese IME: Enter commits the candidate, it must never
        // trigger a model switch.
        const native = event.nativeEvent || {}
        if (native.isComposing || event.keyCode === 229) return
        const stop = () => {
          event.preventDefault()
          event.stopPropagation()
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          stop()
          if (!keyboardRows.length) return
          const delta = event.key === 'ArrowDown' ? 1 : -1
          setKeysActive(true)
          setActiveIndex((previous) => {
            // First press starts next to the current model, so one ↓ followed
            // by Enter always moves to a different model instead of
            // re-selecting the one that is already active.
            let start = previous
            if (start < 0) {
              const currentIndex = keyboardRows.findIndex((row) => row.key === currentKey)
              start = currentIndex < 0 ? (delta > 0 ? -1 : 0) : currentIndex
            }
            return (start + delta + keyboardRows.length) % keyboardRows.length
          })
          return
        }
        if (event.key === 'Enter') {
          const row = activeIndex >= 0 ? keyboardRows[activeIndex] : null
          if (!row) return
          stop()
          submit(row)
          return
        }
        if (event.key === 'Tab') {
          stop()
          close()
          return
        }
        if (event.key === 'ArrowRight') {
          if (expanded) return
          const inSearch = searchRef.current && event.target === searchRef.current
          if (inSearch && query) return
          stop()
          expandPanel()
          return
        }
        if (event.key === 'ArrowLeft') {
          if (!expanded) return
          const inSearch = searchRef.current && event.target === searchRef.current
          if (inSearch && query) return
          stop()
          collapsePanel()
        }
      }, [keyboardRows, activeIndex, currentKey, submit, expanded, query, expandPanel, collapsePanel, close])

      // ------------------------------------------------------------- rendering

      const renderRow = (row, options) => {
        const selected = row.key === currentKey
        const isPending = pendingKey === row.key
        const favorited = favoriteSet.has(row.key)
        const hasReasoning = Boolean(row.reasoning && Array.isArray(row.reasoning.efforts) && row.reasoning.efforts.length > 0)
        const classes = ['mg-row']
        if (activeKey !== null && row.key === activeKey) classes.push('is-active')
        return h('div', {
          key: row.key + (options.suffix || ''),
          className: classes.join(' '),
          role: 'option',
          'aria-selected': selected ? 'true' : 'false',
          'data-provider-id': row.providerId,
          'data-model-id': row.model.id,
          onClick: () => submit(row),
        },
        options.withMonogram
          ? h('span', { className: 'mg-monogram', style: { '--mg-brand': row.brandColor }, title: row.providerName }, row.monogram)
          : null,
        h('span', { className: 'mg-name', title: row.name }, row.name),
        hasReasoning ? h('span', { className: 'mg-reason-glyph', title: t('effort.supported') }, iconSpark()) : null,
        options.withDescription && row.description ? h('span', { className: 'mg-desc', title: row.description }, row.description) : null,
        options.withProvider ? h('span', { className: 'mg-prov' }, row.providerName) : null,
        h('span', { className: 'mg-check' }, isPending ? h('span', { className: 'mg-spin' }) : (selected ? iconCheck() : null)),
        h('button', {
          type: 'button',
          className: 'mg-star' + (favorited ? ' is-on' : ''),
          title: favorited ? t('favorite.remove') : t('favorite.add'),
          'aria-label': favorited ? t('favorite.remove') : t('favorite.add'),
          'aria-pressed': favorited ? 'true' : 'false',
          onClick: (event) => { event.stopPropagation(); toggleFavorite(row.key) },
        }, iconStar(favorited)))
      }

      const effortSeg = !continuityStore && showEfforts
        ? h('span', { ref: segRef, className: 'mg-seg', role: 'group', 'aria-label': t('effort.label') },
          thumbStyle ? h('span', { className: 'mg-seg-thumb', style: thumbStyle, 'aria-hidden': 'true' }) : null,
          h('button', {
            type: 'button',
            className: effectiveEffort === undefined ? 'is-on' : undefined,
            'aria-pressed': effectiveEffort === undefined ? 'true' : 'false',
            disabled: busy,
            onClick: () => submitEffort(undefined),
          }, t('effort.default')),
          efforts.map((effort) => h('button', {
            key: 'effort:' + effort.id,
            type: 'button',
            className: effectiveEffort === effort.id ? 'is-on' : undefined,
            'aria-pressed': effectiveEffort === effort.id ? 'true' : 'false',
            disabled: busy,
            onClick: () => submitEffort(effort.id),
          }, effort.name)))
        : null

      const sections = (() => {
        if (expanded) return null
        if (status === 'loading' && !rows.length) {
          return [h('div', { key: 'loading', className: 'mg-status' }, h('span', { className: 'mg-spin' }), ' ', t('status.loading'))]
        }
        if (!visible.length) {
          const hasQuery = Boolean(query.trim())
          return [h('div', { key: 'empty', className: 'mg-status' },
            h('div', null, rows.length ? t('status.empty') : t('status.emptyCatalog')),
            hasQuery
              ? h('button', {
                type: 'button',
                className: 'mg-status-reset',
                onClick: () => { setQuery(''); setActiveIndex(-1); setKeysActive(false) },
              }, t('search.clear'))
              : null)]
        }
        const out = []
        // A model shown under 我的收藏 / 最近使用 must not be repeated again in
        // the full list below, otherwise the same row appears twice and both
        // copies look selected at the same time.
        const placed = new Set()
        if (providerFilter === 'all' && !query.trim()) {
          const favorites = favoriteRows.filter(matches)
          if (favorites.length) {
            out.push(h('div', { key: 'sect-fav', className: 'mg-sect' },
              h('b', null, t('group.favorites')), h('span', { className: 'n' }, String(favorites.length))))
            favorites.forEach((row) => {
              placed.add(row.key)
              out.push(renderRow(row, { withMonogram: multiProvider, suffix: ':fav' }))
            })
          }
          const recent = recentRows.filter((row) => !placed.has(row.key) && matches(row))
          if (recent.length) {
            out.push(h('div', { key: 'sect-recent', className: 'mg-sect' },
              h('b', null, t('group.recent')), h('span', { className: 'n' }, String(recent.length))))
            recent.forEach((row) => {
              placed.add(row.key)
              out.push(renderRow(row, { withMonogram: multiProvider, suffix: ':recent' }))
            })
          }
        }
        const rest = visible.filter((row) => !placed.has(row.key))
        if (rest.length) {
          out.push(h('div', { key: 'sect-all', className: 'mg-sect' },
            h('b', null, t('group.all')), h('span', { className: 'n' }, String(rest.length))))
          rest.forEach((row) => out.push(renderRow(row, { withMonogram: multiProvider && providerFilter === 'all' })))
        }
        return out
      })()

      const panelStyle = { width: '100%', maxHeight: pos ? pos.maxHeight : undefined }

      const continuityBar = continuityStore && continuityPalette && continuityView?.info
        ? h(UnifiedContinuityBar, { store: continuityStore, palette: continuityPalette, locked, onSettings: openContinuity })
        : null
      const continuitySettingsPanel = h('div', {
          ref: panelRef,
          style: panelStyle,
          className: 'mg-pop mg-continuity-settings',
          role: 'dialog',
          'aria-label': '持续模式与配色',
          tabIndex: -1,
        },
        continuityPalette ? h(UnifiedContinuitySettings, {
          store: continuityStore, palette: continuityPalette, locked, onBack: () => setContinuityPage(false),
        }) : null)

      const compactPanel = h('div', {
          ref: panelRef,
          style: panelStyle,
          className: 'mg-pop',
          role: 'dialog',
          'aria-label': t('menu.aria'),
          tabIndex: -1,
          onKeyDown: onSearchKeyDown,
        },
        continuityBar,
        h('div', { className: 'mg-cmd-bar' },
          iconSearch(),
          h('input', {
            ref: searchRef,
            className: 'mg-search-input',
            type: 'search',
            value: query,
            placeholder: t('search.placeholder'),
            'aria-label': t('search.placeholder'),
            onChange: (event) => { setQuery(event.target.value); setActiveIndex(-1); setKeysActive(false) },
            onCompositionStart: () => {},
          }),
          query
            ? h('button', {
              type: 'button',
              className: 'mg-icon-btn',
              title: t('search.clear'),
              'aria-label': t('search.clear'),
              onClick: () => { setQuery(''); setActiveIndex(-1); setKeysActive(false); if (searchRef.current) searchRef.current.focus() },
            }, iconClose())
            : h('span', { className: 'mg-kbd', 'aria-hidden': 'true' }, 'ESC')),
        multiProvider
          ? h('div', { className: 'mg-chips' },
            h('div', { className: 'mg-chips-pin' },
              h('button', {
                type: 'button',
                className: 'mg-chip' + (providerFilter === 'all' ? ' is-on' : ''),
                onClick: () => { setProviderFilter('all'); setNavKey('all') },
              }, t('nav.all')),
              h('span', { className: 'mg-chips-divider', 'aria-hidden': 'true' })),
            h('div', { className: 'mg-chips-rail-wrap' },
              h('div', {
                ref: chipsRailRef,
                className: 'mg-chips-rail' + (railEdge !== 'middle' ? ' ' + railEdge : ''),
                onWheel: onChipsWheel,
                onScroll: syncRailFade,
              },
              providers.map((provider) => h('button', {
                key: 'chip:' + provider.id,
                type: 'button',
                className: 'mg-chip is-brand' + (providerFilter === provider.id ? ' is-on' : ''),
                style: { '--mg-brand': provider.brandColor },
                title: provider.name,
                onClick: (event) => {
                  setProviderFilter(provider.id)
                  setNavKey('all')
                  if (event.currentTarget && typeof event.currentTarget.scrollIntoView === 'function') {
                    event.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }
                },
              },
              h('span', { className: 'mg-chip-dot', 'aria-hidden': 'true' }),
              provider.name)))))
          : null,
        h('div', { className: 'mg-scroll' },
          status === 'error' && state && state.error
            ? h('div', { className: 'mg-error', role: 'alert' }, tidyDetail(state.error),
              h('button', { type: 'button', onClick: () => load() }, t('action.retry')))
            : null,
          sections),
        h('div', { className: 'mg-foot' },
          effortSeg
            ? h('div', { className: 'mg-foot-left' }, effortSeg)
            : h('span', { className: 'mg-foot-count' }, t('count.available', { count: rows.length })),
          h('div', { className: 'mg-foot-right' },
            continuityStore ? h('button', {
              type: 'button', className: 'mg-more mg-continuity-open', title: '持续模式与配色',
              onClick: openContinuity,
            }, continuityLevel?.persistent ? '∞ 持续' : '持续/配色') : null,
            h('button', {
              type: 'button',
              className: 'mg-more',
              title: t('action.expandTitle'),
              'aria-label': t('action.expandTitle'),
              onClick: expandPanel,
            }, t('action.expand'), iconArrowUpRight()))),
        switchError
          ? h('div', { className: 'mg-foot-error', role: 'alert' }, iconAlert(), h('span', null, switchError.message))
          : null)

      const navItem = (key, label, count, iconNode) => h('button', {
        key: 'nav:' + key,
        type: 'button',
        className: 'mg-nav-item' + (navKey === key ? ' is-on' : ''),
        onClick: () => { setNavKey(key); setActiveIndex(-1); setKeysActive(false) },
      },
      iconNode,
      h('span', { className: 'mg-nav-label' }, label),
      h('span', { className: 'mg-nav-count' }, String(count)))

      const paneBody = (() => {
        if (status === 'loading' && !paneRows.length) {
          return h('div', { className: 'mg-status' }, h('span', { className: 'mg-spin' }), ' ', t('status.loading'))
        }
        if (!paneRows.length) {
          if (query.trim()) {
            return h('div', { className: 'mg-status' },
              h('div', null, t('status.empty')),
              h('button', {
                type: 'button',
                className: 'mg-status-reset',
                onClick: () => { setQuery(''); setActiveIndex(-1); setKeysActive(false) },
              }, t('search.clear')))
          }
          if (!rows.length) return h('div', { className: 'mg-status' }, t('status.emptyCatalog'))
          if (navKey === 'favorites') return h('div', { className: 'mg-status' }, t('status.emptyFavorites'))
          if (navKey === 'recent') return h('div', { className: 'mg-status' }, t('status.emptyRecent'))
          return h('div', { className: 'mg-status' }, t('status.empty'))
        }
        const isGrouped = navKey === 'all' || navKey.indexOf('provider:') === 0
        const out = []
        if (isGrouped) {
          let lastProvider = null
          for (const row of paneRows) {
            if (row.providerId !== lastProvider) {
              lastProvider = row.providerId
              out.push(h('div', { key: 'head:' + row.providerId, className: 'mg-group-head', style: { '--mg-brand': row.brandColor } },
                h('span', { className: 'mg-group-dot', 'aria-hidden': 'true' }),
                h('b', null, row.providerName)))
            }
            out.push(renderRow(row, { withDescription: true, withMonogram: false, withProvider: false }))
          }
        } else {
          for (const row of paneRows) {
            out.push(renderRow(row, { withDescription: true, withMonogram: multiProvider, withProvider: false }))
          }
        }
        return out
      })()

      const expandedPanel = h('div', {
          ref: panelRef,
          style: panelStyle,
          className: 'mg-pop mg-pane',
          role: 'dialog',
          'aria-label': t('menu.aria'),
          tabIndex: -1,
          onKeyDown: onSearchKeyDown,
        },
        continuityBar,
        h('div', { className: 'mg-cmd-bar' },
          iconSearch(),
          h('input', {
            ref: searchRef,
            className: 'mg-search-input',
            type: 'search',
            value: query,
            placeholder: t('search.placeholderWide'),
            'aria-label': t('search.placeholderWide'),
            onChange: (event) => { setQuery(event.target.value); setActiveIndex(-1); setKeysActive(false) },
            onCompositionStart: () => {},
          }),
          query
            ? h('button', {
              type: 'button',
              className: 'mg-icon-btn',
              title: t('search.clear'),
              'aria-label': t('search.clear'),
              onClick: () => { setQuery(''); setActiveIndex(-1); setKeysActive(false); if (searchRef.current) searchRef.current.focus() },
            }, iconClose())
            : null,
          h('span', { className: 'mg-head-divider', 'aria-hidden': 'true' }),
          h('span', { className: 'mg-head-actions' },
            h('button', { type: 'button', className: 'mg-icon-btn', title: t('action.collapse'), 'aria-label': t('action.collapse'), onClick: collapsePanel }, iconCollapse()),
            h('button', { type: 'button', className: 'mg-icon-btn', title: t('action.close'), 'aria-label': t('action.close'), onClick: () => { close() } }, iconClose()))),
        h('div', { className: 'mg-body' },
          h('div', { className: 'mg-nav' },
            navItem('all', t('nav.all'), rows.length, iconGrid()),
            navItem('favorites', t('nav.favorites'), favoriteRows.length, h('span', { className: 'mg-nav-ico' }, iconStar(false))),
            navItem('recent', t('nav.recent'), recentRows.length, iconClock()),
            h('div', { key: 'nav-sep', className: 'mg-nav-sep' }),
            h('div', { key: 'nav-head', className: 'mg-nav-head' }, t('nav.providers')),
            providers.map((provider) => navItem(
              'provider:' + provider.id,
              provider.name,
              provider.count,
              h('span', { className: 'mg-monogram', style: { '--mg-brand': provider.brandColor }, title: provider.name }, provider.monogram),
            ))),
          h('div', { className: 'mg-list' },
            h('div', { className: 'mg-list-scroll' },
              status === 'error' && state && state.error
                ? h('div', { className: 'mg-error', role: 'alert' }, tidyDetail(state.error),
                  h('button', { type: 'button', onClick: () => load() }, t('action.retry')))
                : null,
              paneBody))),
        h('div', { className: 'mg-foot' },
          h('div', { className: 'mg-foot-left' },
            currentRow
              ? h(React.Fragment, null,
                h('span', { className: 'mg-foot-cur' }, t('current.label')),
                h('span', { className: 'mg-monogram', style: { '--mg-brand': currentRow.brandColor }, title: currentRow.providerName }, currentRow.monogram),
                h('span', { className: 'mg-foot-cur' }, h('b', null, currentRow.name)))
              : h('span', { className: 'mg-foot-count' }, t('count.available', { count: rows.length }))),
          h('div', { className: 'mg-foot-right' },
            continuityStore
              ? h('button', { type: 'button', className: 'mg-more mg-continuity-open', title: '持续模式与配色',
                onClick: openContinuity }, continuityLevel?.persistent ? '∞ 持续设置' : '持续/配色')
              : h(React.Fragment, null,
                effortSeg ? h('span', { className: 'mg-foot-label' }, t('effort.label')) : null,
                effortSeg || h('span', { className: 'mg-foot-note' }, t('effort.none'))))),
        switchError
          ? h('div', { className: 'mg-foot-error', role: 'alert' }, iconAlert(), h('span', null, switchError.message))
          : null)

      const panel = h('div', {
        className: 'mg-panel-host',
        style: pos
          ? { position: 'fixed', left: pos.left, top: pos.top, width: pos.width, display: 'flex', flexDirection: 'column', zIndex: 2147483000 }
          : { position: 'fixed', left: -9999, top: 0, width: expanded ? 720 : 356, visibility: 'hidden' },
      }, continuityPage ? continuitySettingsPanel : expanded ? expandedPanel : compactPanel)

      const shownEffort = continuityLevel ? (continuityLevel.persistent ? '持续' : continuityLevel.label) : (effortName && reasoning ? effortName : null)
      const triggerContent = [
        multiProvider && currentRow ? h('span', { key: 'dot', className: 'mg-trigger-dot', style: { '--mg-brand': currentRow.brandColor }, 'aria-hidden': 'true' }) : null,
        h('span', { key: 'name', className: 'mg-trigger-name' }, triggerLabel),
        shownEffort ? h('span', { key: 'effort', className: 'mg-trigger-effort',
          'data-continuity-state': continuityLevel?.persistent ? 'persistent' : undefined },
          continuityLevel?.persistent ? icon('infinity', 12) : iconSpark(), h('span', { className: 'mg-trigger-effort-text' }, shownEffort)) : null,
        busy ? h('span', { key: 'spin', className: 'mg-spin' }) : h('span', { key: 'chevron', style: { display: 'flex' } }, iconChevron()),
      ]

      return h(React.Fragment, null,
        h('style', { key: 'mg-css' }, CSS),
        h('button', {
          key: 'trigger',
          ref: rootRef,
          type: 'button',
          className: 'mg-trigger',
          'aria-haspopup': 'dialog',
          'aria-expanded': open ? 'true' : 'false',
          'aria-busy': busy ? 'true' : undefined,
          'aria-label': currentRow ? t('trigger.aria', { model: currentRow.name }) + (shownEffort ? '，' + shownEffort : '') : t('trigger.ariaEmpty'),
          title: currentRow ? currentRow.name + (shownEffort ? ' · ' + shownEffort : '') + ' · 点击切换模型，右键设置持续模式与配色' : t('trigger.placeholder'),
          disabled: Boolean(locked) || !available,
          onClick: () => { if (open) close(); else openPanel() },
          onContextMenu: continuityStore ? (event) => { event.preventDefault(); event.stopPropagation(); openContinuity() } : undefined,
        }, triggerContent),
        open ? createPortal(panel, document.body) : null)
    }

      return { ModelGlance, NS, zh, en }
    })()

    function describe(snapshot) {
      const current = snapshot?.current
      const group = snapshot?.groups?.find(g => g.id === current?.provider)
      const model = group?.models.find(m => m.id === current?.model)
      if (!current || !model) return null
      const reasoning = model.reasoning
      const standard = reasoning?.defaultEffort
      const chosen = current.reasoningEffort ?? standard
      const hideOff = ['deepseek-account', 'deepseek-official'].includes(group.id)
      const levels = (reasoning?.efforts ?? [])
        .filter(e => e.id !== 'off' || !hideOff || e.id === chosen || e.id === standard)
        .map(e => ({ id: e.id, label: labels[normalize(e.id)] || e.name || e.id }))
      if (standard == null || !levels.length) levels.unshift({ id: undefined, label: '默认' })
      const selected = levels.find(l => l.id === chosen) ?? levels[0]
      const manual = levels.filter(l => l.id != null && normalize(l.id) !== 'auto')
      // Several providers return their list in descending order. Unknown vendor
      // grades keep the order in which the provider supplied them.
      if (manual.length && manual.every(l => ranks.includes(normalize(l.id)))) {
        const order = l => ranks.indexOf(normalize(l.id))
        levels.sort((a, b) => order(a) - order(b))
        manual.sort((a, b) => order(a) - order(b))
      }
      return {
        current, model, key: modelKey(current), levels: [...levels, PERSISTENT], selected,
        strongest: manual.at(-1) ?? selected,
        standard: levels.find(l => l.id === standard) ?? levels[0], pending: !!snapshot.pending,
      }
    }

    async function request(sessionId, body) {
      const response = await fetch(API + (body ? '' : '?sessionId=' + encodeURIComponent(sessionId)), {
        cache: 'no-store', signal: AbortSignal.timeout(12000),
        ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...body, sessionId }) } : {}),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.ok) throw Error(data?.error || '持续模式暂不可用（HTTP ' + response.status + '）')
      return data.status
    }

    // Appearance is shared across sessions. Never send a model selection or
    // modify a goal just to change the colors of the picker.
    function createPalette() {
      const listeners = new Set()
      let current = 'blue'
      function update(value) {
        const next = THEMES.some(([id]) => id === value) ? value : 'blue'
        if (current === next) return
        current = next
        for (const notify of listeners) notify()
      }
      try { update(window.localStorage.getItem(THEME_KEY)) } catch { /* Storage can be disabled. */ }
      return {
        snapshot: () => current,
        subscribe(notify) {
          listeners.add(notify)
          return () => listeners.delete(notify)
        },
        select(value) {
          update(value)
          try { window.localStorage.setItem(THEME_KEY, current) } catch { /* Keep the in-memory choice. */ }
        },
        onStorage(event) {
          if (event.key === THEME_KEY || event.key === null) update(event.newValue)
        },
      }
    }

    // The toolbar and the portal-mounted menu are separate DSH slots. Share
    // only their own session's state. A late GET must never overwrite a POST.
    function createStore(ctx, id, release) {
      const listeners = new Set()
      let view = { status: null, info: null, busy: false, error: '', offline: '', preview: null }
      let dir, unsubscribe, timer, detach, settle, version = 0, reading = false
      let changedModel = null
      function set(patch) {
        view = { ...view, ...patch }
        for (const notify of listeners) notify()
      }
      function sync() {
        const info = describe(dir?.store.getSnapshot())
        const changed = info?.key !== view.info?.key
        if (changed && info && view.info && view.status?.managed && view.status.enabled && !view.busy) {
          changedModel = info.key
        }
        set({ info, ...(changed ? { preview: null, error: '' } : {}) })
        // Native selection first publishes the provider's default. Wait for
        // pending and other menu extensions to settle before applying ∞.
        if (info && changedModel === info.key && !info.pending) {
          clearTimeout(settle)
          settle = setTimeout(() => {
            if (changedModel !== info.key || view.info?.key !== info.key || view.info.pending) return
            changedModel = null
            if (listeners.size && view.status?.enabled && !view.busy && !view.preview &&
                view.info.strongest.id !== view.info.selected.id) void commit(PERSISTENT)
          }, 160)
        }
      }
      function connect() {
        try {
          const candidate = ctx.modelDirectories.directoryFor(id)
          if (!candidate?.store || candidate === dir) return
          unsubscribe?.()
          dir = candidate
          unsubscribe = dir.store.subscribe(sync)
          sync()
          if (dir.store.getSnapshot().status === 'idle') Promise.resolve(dir.load()).catch(() => {})
        } catch { /* The first session binding can arrive after the slot mounts. */ }
      }
      function later() {
        clearTimeout(timer)
        if (listeners.size) timer = setTimeout(refresh, !view.info ? 500 : view.status?.enabled ? 1600 : 6000)
      }
      async function refresh() {
        connect()
        if (view.busy || reading || document.hidden) return later()
        const ticket = version
        reading = true
        try {
          const status = await request(id)
           if (version === ticket) set({ status, offline: '', error: '' })
        } catch (e) {
          if (version === ticket) set({ offline: message(e) })
        } finally { reading = false; later() }
      }
      function subscribe(listener) {
        clearTimeout(detach)
        listeners.add(listener)
        if (listeners.size === 1) {
          document.addEventListener('visibilitychange', refresh)
          refresh()
        }
        return () => {
          listeners.delete(listener)
          if (!listeners.size) {
            clearTimeout(timer)
            clearTimeout(settle)
            document.removeEventListener('visibilitychange', refresh)
            detach = setTimeout(() => { unsubscribe?.(); release() }, 0)
          }
        }
      }
      async function choose(info, level, pin = false) {
        const now = describe(dir.store.getSnapshot())
        if (info.key !== now?.key) throw Error('模型已切换，请重新选择档位')
        if (now.pending) throw Error('请等模型切换完成')
        // A blank DSH chat inherits the most recently selected model until
        // its first explicit selection. Pin ∞ even if it already shows Max.
        if (level.id === now.selected.id && !pin) return
        const selection = { provider: now.current.provider, model: now.current.model }
        if (level.id != null) selection.reasoningEffort = level.id
        const result = await dir.select(selection)
        if (result?.ok === false) throw Error(result.error?.message || 'DSH 拒绝了当前档位')
        sync()
        if (view.info?.key === info.key && view.info.selected.id !== level.id) {
          // The session projection can arrive after the selection RPC.
          await new Promise(resolve => {
            const check = () => {
              if (view.info?.key !== info.key || view.info.selected.id === level.id) done()
            }
            const done = () => { clearTimeout(timeout); off?.(); resolve() }
            const timeout = setTimeout(done, 4000)
            let off
            off = dir.store.subscribe(check)
            check()
          })
        }
        if (view.info?.key !== info.key) throw Error('模型已切换，请重新选择档位')
        if (view.info.selected.id !== level.id) throw Error('DSH 未确认所选档位，请重试')
      }

      async function commit(level, action) {
        if (view.busy || !view.info || view.info.pending) return false
         const info = view.info
         const was = view.status
         const previousLevel = info.selected
        const target = level?.persistent ? info.strongest : level
        const enabling = action?.op === 'enable' || level?.persistent
        const disabling = action?.op === 'disable' || (level && !level.persistent && was?.enabled)
        let switched = false
        ++version
        set({ busy: true, error: '', preview: level ?? null })
        try {
          if ((enabling || disabling) && (!was || view.offline || !was.available)) {
            throw Error(view.offline || '会话尚未连接，暂时无法切换持续模式')
          }
          const mutate = async body => {
            const status = await request(id, { ...body, expectedGoalId: was?.goal?.id ?? null })
            set({ status, offline: '' })
          }
          if (disabling) await mutate({ op: 'disable' })
          if (target) {
            await choose(info, target, enabling && !was?.enabled)
            switched = target.id !== info.selected.id
          }
          if (enabling && !was?.enabled && !action) action = { op: 'enable' }
          if (action && !disabling) await mutate(action)
          return true
        } catch (error) {
          // A failed enable must not quietly leave the model at a more costly grade.
          if (switched && enabling && view.info?.key === info.key && view.info.selected.id === target.id) {
             try { await choose(info, previousLevel) } catch { /* report the original failure */ }
          }
          set({ error: message(error) })
          return false
        } finally {
          set({ busy: false, preview: null })
          void refresh()
        }
      }
      return { subscribe, snapshot: () => view, set, refresh, commit }
    }

    const paths = {
      reset: 'M3.4 4v5h5M3.7 8.9a8.7 8.7 0 1 1-.35 5.14',
      next: 'm9 5 7 7-7 7', back: 'm15 5-7 7 7 7',
      infinity: 'M12 12c-2.2-2.7-3.86-4.78-6.25-4.78A4.76 4.76 0 0 0 1.1 12a4.76 4.76 0 0 0 4.65 4.78C10.41 16.78 13.6 7.22 18.25 7.22A4.76 4.76 0 0 1 22.9 12a4.76 4.76 0 0 1-4.65 4.78c-2.39 0-4.05-2.08-6.25-4.78Z',
      check: 'm4.6 12.1 5.1 5.1L19.6 7.3',
    }
    function icon(name, size = 16) {
      return h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: name === 'infinity' ? 2.1 : 1.65, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true }, h('path', { d: paths[name] }))
    }
    function button(label, props, ...children) {
      return h('button', { type: 'button', title: label, 'aria-label': label, ...props }, ...children)
    }
    function currentLevel(view) {
      return view.preview ?? (view.status?.enabled ? PERSISTENT : view.info?.selected)
    }
    const glow = l => l?.persistent || ['xhigh', 'max', 'ultra', 'pro'].includes(normalize(l?.id))
    function tone(level) {
      if (level?.persistent) return 'infinite'
      if (glow(level)) return 'strong'
      return ['low', 'medium', 'high'].includes(normalize(level?.id)) ? 'normal' : 'quiet'
    }

    // Claude Style keeps DSH's button in the DOM but can replace it with
    // separate model and effort buttons. Only bind to the current model seat.
    function modelTrigger(scope) {
      const slot = scope.querySelector('[data-slot="conversation.input.model"]')
      if (!slot) return null
      const themed = slot.querySelector('.dsh-claude-model-btn')
      if (themed && slot.querySelector('[data-dsh-claude-model-host]')) return themed
      return slot.querySelector(
        'button[aria-haspopup="menu"]:not(.dsh-claude-effort-btn):not(.dsh-claude-model-btn), ' +
        'button.mg-trigger[aria-haspopup="dialog"]'
      ) ?? themed
    }

    function watchThemeMenu(root, close) {
      const popover = root.closest('.dsh-claude-model-popover')
      if (!popover) return
      const open = () => popover.getAttribute('data-open') === 'true'
      // The theme retains its portal after closing. Discard the previous
      // page, and let its own scroll listener position the card after a
      // resize (settings/detail rows can otherwise extend below the window).
      const visibility = new MutationObserver(() => { if (!open()) close() })
      visibility.observe(popover, { attributeFilter: ['data-open'] })
      const size = new ResizeObserver(() => {
        if (open()) root.dispatchEvent(new Event('scroll'))
      })
      size.observe(root)
      // The theme opens its model search during document capture. React's
      // bubble handler is too late. Keep the browser's normal editing action
      // intact and only isolate text typed into our three controls.
      const preserveTyping = event => {
        if (!open() || event.key.length !== 1 || event.isComposing ||
            event.ctrlKey || event.metaKey || event.altKey) return
        if (root.contains(event.target) && event.target.matches('input,textarea')) event.stopPropagation()
      }
      window.addEventListener('keydown', preserveTyping, true)
      return () => {
        window.removeEventListener('keydown', preserveTyping, true)
        visibility.disconnect()
        size.disconnect()
      }
    }

    function Seat({ store, palette }) {
      const theme = useSyncExternalStore(palette.subscribe, palette.snapshot)
      const view = useSyncExternalStore(store.subscribe, store.snapshot)
      const anchor = useRef(null)
      const [host, setHost] = useState(null)
      const themed = host?.matches('.dsh-claude-model-btn')
      const level = currentLevel(view)
      useLayoutEffect(() => {
        const scope = anchor.current?.closest('[data-slot="conversation.input.right"]')?.parentElement
          ?? anchor.current?.closest('[data-composer-card]')
        if (!scope) return
        const find = () => {
          const found = modelTrigger(scope)
          setHost(old => old === found ? old : found)
        }
        find()
        const observer = new MutationObserver(find)
        observer.observe(scope, { childList: true, subtree: true, attributeFilter: ['data-dsh-claude-model-host'] })
        return () => observer.disconnect()
      }, [])
      const detail = view.status?.waiting ? '发出下一条消息后开始' : view.status?.active && view.status.deadline
        ? '到 ' + new Date(view.status.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' 暂停' : ''
      useLayoutEffect(() => {
        if (!host || !view.info || !level) return
        const oldTitle = host.title
        const oldLabel = host.getAttribute('aria-label')
        const label = view.info.model.name + ' ' + level.label + (detail ? ' · ' + detail : '')
        const title = label + ' · 点击切换模型和档位，右键设置配色与持续模式'
        host.title = title
        if (!themed) host.setAttribute('aria-label', label)
        const onContext = event => {
          if (host.disabled) return
          event.preventDefault()
          store.set({ openSettings: true })
          if (host.getAttribute('aria-expanded') !== 'true') host.click()
        }
        host.addEventListener('contextmenu', onContext)
        return () => {
          host.removeEventListener('contextmenu', onContext)
          if (host.title === title) host.title = oldTitle
          if (!themed && host.getAttribute('aria-label') === label) {
            if (oldLabel == null) host.removeAttribute('aria-label')
            else host.setAttribute('aria-label', oldLabel)
          }
        }
      }, [host, themed, view.info?.model.name, level?.label, detail, store])
      return h(React.Fragment, null, h('span', { hidden: true, ref: anchor }),
        themed ? (level?.persistent ? createPortal(h('span', { 'data-dcc-active': '', 'data-dcc-theme': theme,
          'aria-hidden': true }, icon('infinity', 15)), host) : null) :
        host && view.info && level ? createPortal(h('span', { 'data-dcc-badge': tone(level), 'data-dcc-theme': theme,
          'aria-hidden': true }, level.label), host) : null)
    }

    // Two seamless 240-unit tiles per layer. Compose them once so moving the
    // knob or refreshing a goal never regenerates particles or restarts a loop.
    function noise(i) {
      const value = Math.sin(103.33 * i + 17.19) * 34856.234
      return value - Math.floor(value)
    }
    function current(name, wave, count, seed) {
      const stars = Array.from({ length: count }, (_, i) => {
        const j = seed + i
        const cx = 3 + 234 * (i + noise(j)) / count
        const cy = 3 + 18 * noise(j + 37)
        const opacity = .48 + .5 * noise(j + 71)
        if (name === 'near' && i % 6 === 2) {
          return h('path', { key: i, opacity, transform: 'translate(' + cx + ' ' + cy + ')',
            d: 'M0 -2.5 Q.24 -.3 2.2 0 Q.24 .3 0 2.5 Q-.24 .3 -2.2 0 Q-.24 -.3 0 -2.5Z' })
        }
        return h('circle', { key: i, cx, cy, opacity, r: .42 + noise(j + 23) * (name === 'near' ? .77 : .45) })
      })
      const d = 'M0 12 ' + wave + wave
      return h('svg', { className: 'dcc-stream dcc-' + name, viewBox: '0 0 480 24',
        preserveAspectRatio: 'none', focusable: 'false', fill: 'white' },
        h('g', { fill: 'none', stroke: 'currentColor' },
          ...[[17, .035], [13, .04], [10, .055], [7, .08], [5, .10], [3, .13], [1.8, .18], [.78, .72]]
            .map(([strokeWidth, opacity]) => h('path', { key: strokeWidth, d, strokeWidth, opacity }))),
        h('g', null, stars), h('g', { transform: 'translate(240 0)' }, stars))
    }
    const sky = h('div', { className: 'dcc-sky' },
      h('div', { className: 'dcc-aurora' }),
      current('far', 'c35 0 44 -8 80 -8 s46 15 85 15 s48 -7 75 -7 ', 24, 12),
      current('near', 'c20 0 36 6 56 6 s36 -12 70 -12 s34 10 58 10 s30 -4 56 -4 ', 14, 143))

    function Rail({ view, store, settings, disabled }) {
      const { levels, key } = view.info
      const last = levels.length - 1
      const drag = useRef(null)
      const [position, setPosition] = useState(null)
      const selected = currentLevel(view)
      const index = selected.persistent ? last : Math.max(0, levels.findIndex(l => l.id === selected.id))
      const part = position ?? index / last
      const level = levels[index]
      const kind = tone(level)
      function preview(pos) {
        setPosition(pos)
        store.set({ preview: pos == null ? null : levels[Math.round(pos * last)] })
      }
      function cancel() {
        drag.current = null
        preview(null)
      }
      useLayoutEffect(() => () => {
        if (drag.current) {
          drag.current = null
          store.set({ preview: null })
        }
      }, [store])
      function move(event) {
        const current = drag.current
        if (!current || current.id !== event.pointerId) return
        const box = event.currentTarget.getBoundingClientRect()
        const value = clamp((event.clientX - box.left - 14) / Math.max(1, box.width - 28), 0, 1)
        current.to = Math.round(value * last)
        preview(value)
      }
      function down(event) {
        if (disabled || drag.current || event.button !== 0 || !event.isPrimary) return
        event.preventDefault()
        event.stopPropagation()
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { id: event.pointerId, from: index, to: index, key, x: event.clientX }
        move(event)
      }
      function up(event) {
        const current = drag.current
        if (!current || current.id !== event.pointerId) return
        move(event)
        cancel()
        if (disabled || current.key !== key || store.snapshot().info?.key !== key) return
        if (current.to === last && current.from === last && Math.abs(current.x - event.clientX) < 4) {
          settings()
        } else if (current.from !== current.to) void store.commit(levels[current.to])
      }
      function onKeyDown(event) {
        const next = { ArrowRight: index + 1, ArrowLeft: index - 1, ArrowUp: index + 1,
          ArrowDown: index - 1, Home: 0, End: last, PageUp: index + 2, PageDown: index - 2 }[event.key]
        if (event.key === 'Escape' && drag.current) {
          event.stopPropagation()
          cancel()
          return
        }
        if (next == null && !['Enter', ' '].includes(event.key)) return
        event.preventDefault()
        event.stopPropagation()
        if (disabled || drag.current) return
        if (next == null) settings()
        else if (index !== clamp(next, 0, last)) void store.commit(levels[clamp(next, 0, last)])
      }
      return h('div', {
        className: 'dcc-rail', role: 'slider', tabIndex: 0, 'data-reasoning-slider': '',
        'aria-label': '推理档位与持续模式', 'aria-valuemin': 0, 'aria-valuemax': last,
        'aria-valuenow': index, 'aria-valuetext': level.label, 'aria-disabled': disabled,
        'data-drag': !!drag.current, 'data-tone': kind,
        title: levels.map(l => l.label).join(' · ') + '\n拖到 ∞ 开启持续，点击上方档位设置定时',
        style: { '--dcc-p': String(part) },
        onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: cancel,
        onLostPointerCapture: e => { if (drag.current?.id === e.pointerId) cancel() },
        onContextMenu: e => { e.preventDefault(); cancel(); settings() }, onKeyDown,
      },
        h('div', { className: 'dcc-track', 'aria-hidden': true },
          h('div', { className: 'dcc-fill' }, kind === 'quiet' ? null : sky),
          levels.map((l, i) => i === last
            ? h('span', { key: i, className: 'dcc-end' }, icon('infinity', 13))
            : h('span', { key: i, className: 'dcc-tick', 'data-lit': i < index, style: { '--dcc-t': i / last } })),
        ),
        h('span', { className: 'dcc-knob', 'aria-hidden': true }, level.persistent ? icon('infinity') : null),
      )
    }

    function duration(ms) {
      const secs = Math.ceil(Math.max(ms, 0) / 1000)
      const mins = Math.floor(secs / 60)
      return mins + ' 分 ' + String(secs % 60).padStart(2, '0') + ' 秒'
    }
    function Clock({ deadline }) {
      const [now, setNow] = useState(Date.now)
      useEffect(() => {
        const handle = setInterval(() => setNow(Date.now()), 500)
        return () => clearInterval(handle)
      }, [deadline])
      return h('span', null, '剩余 ' + duration(deadline - now))
    }
    function toggle(title, enabled, disabled, onClick) {
      return button(title, { role: 'switch', 'aria-checked': enabled, className: 'dcc-switch',
        disabled, onClick }, h('span'))
    }

    function Preferences({ store, view, back, native, locked, palette, theme }) {
      const status = view.status
      const goal = status?.threadGoal
      const completed = goal?.status === 'complete'
      const editable = completed ? null : goal
      const enabled = !!status?.enabled
      const [mode, setMode] = useState(status?.mode || 'untimed')
      const [minutes, setMinutes] = useState(String(status?.minutes ?? 30))
      const [objective, setObjective] = useState(editable?.objective ?? '')
      const [budget, setBudget] = useState(completed ? '' : String(status?.tokenBudget ?? ''))
      const [details, setDetails] = useState(false)
      const [confirm, setConfirm] = useState(false)
      const timed = mode === 'timed'
      const valid = !timed || (Number.isInteger(+minutes) && +minutes >= 1 && +minutes <= 10080)
      const validBudget = !budget || (Number.isSafeInteger(+budget) && +budget > 0)
      const disabled = locked || !status?.available || !!view.offline
      const invalid = !valid || !validBudget || (!!editable && !objective.trim())
      const expired = status?.limited === 'time'
      const description = status?.waiting ? '已待命，发送下一条消息后开始'
        : status?.active ? (status.deadline ? h(Clock, { deadline: status.deadline }) : '正在持续，完成后自动结束')
        : expired ? '已到时，目标已暂停'
        : status?.limited === 'budget' ? '已达预算，调整后可继续'
        : status?.limited === 'time' ? '已超时，目标已暂停，可继续或重新计时'
        : completed ? '上次目标已完成'
        : editable ? (editable.status === 'blocked' ? '目标受阻，可修正目标后继续' : '已暂停，可继续原目标')
        : status?.running ? '开启后接着当前任务做' : '开启后从下一条消息开始'
      const stateLabel = status?.waiting ? '待命'
        : status?.active ? '进行中'
        : completed ? '已完成'
        : editable?.status === 'blocked' ? '已受阻'
        : status?.limited === 'budget' ? '预算暂停'
        : status?.limited === 'time' ? '超时暂停'
        : '已暂停'
      async function save() {
        const payload = { op: enabled ? 'configure' : 'enable', mode,
          minutes: timed ? Number(minutes) : undefined, tokenBudget: budget ? Number(budget) : null }
        if (objective.trim() && objective.trim() !== editable?.objective) payload.objective = objective.trim()
        if (expired && timed) payload.resetTime = true
        if (await store.commit(enabled ? null : PERSISTENT, payload)) back()
      }
      async function disable() {
        const ok = await store.commit(null, { op: 'disable' })
        if (ok) back()
      }
      return h('div', { className: 'dcc-pref' },
        h('div', { className: 'dcc-line dcc-pref-head' },
          button('返回档位', { className: 'dcc-icon', onClick: back }, icon('back')),
          h('strong', null, '持续模式'),
          toggle(enabled ? '关闭持续模式' : '开启持续模式', enabled, disabled || (!enabled && invalid),
            enabled ? disable : save)),
        h('div', { className: 'dcc-note dcc-state', role: 'status' },
          h('strong', null, stateLabel), ' · ', description),
        h('div', { className: 'dcc-segment', role: 'group', 'aria-label': '持续时长' },
          ...[['untimed', '不定时'], ['timed', '定时']].map(([id, name]) => button(name,
            { key: id, 'aria-pressed': mode === id, onClick: () => setMode(id) }, name))),
        timed ? h('label', { className: 'dcc-line dcc-minutes' },
          h('input', { type: 'number', step: 1, min: 1, max: 10080, value: minutes, 'aria-label': '定时分钟数',
            'aria-invalid': !valid, onChange: e => setMinutes(e.target.value) }),
          h('span', null, valid ? '分钟后自动暂停' : '请输入 1–10080 的整数'))
          : h('div', { className: 'dcc-hint' }, '持续推进，直到模型确认完成或遇到阻碍。'),
        button('目标与用量', { className: 'dcc-link', 'aria-expanded': details,
          onClick: () => { setDetails(!details); setConfirm(false) } },
          h('span', null, '目标与用量'), icon('next', 12)),
        details && h('div', { className: 'dcc-detail' },
          h('textarea', { 'aria-label': '目标内容', value: objective, maxLength: 4000, rows: 2,
            placeholder: status?.running ? '留空使用当前任务' : '留空等待下一条消息，填写后立即开始',
            onChange: e => setObjective(e.target.value) }),
          h('label', { className: 'dcc-line' }, 'Token 预算',
            h('input', { 'aria-label': 'Token 预算', value: budget, placeholder: '不限', inputMode: 'numeric',
              'aria-invalid': !validBudget, onChange: e => setBudget(e.target.value.replace(/\D/g, '')) })),
          !validBudget && h('div', { className: 'dcc-error' }, '请输入正整数或留空'),
          goal && h('div', { className: 'dcc-note' },
            (completed ? '上次 ' : '') + goal.tokensUsed.toLocaleString() + ' tokens · ' + duration(goal.timeUsedSeconds * 1000)),
          editable && h('div', { className: 'dcc-line' },
            button(confirm ? '确认清除' : '清除目标', { className: 'dcc-danger', disabled,
              onClick: async () => {
                if (!confirm) return setConfirm(true)
                if (await store.commit(null, { op: 'clear' })) back()
              } }, confirm ? '确认清除' : '清除目标'),
            confirm && button('取消', { onClick: () => setConfirm(false) }, '取消'))),
        h('div', { className: 'dcc-line dcc-colors', role: 'group', 'aria-label': '滑轨配色' },
          h('span', null, '滑轨配色'),
          h('div', { className: 'dcc-segment' }, ...THEMES.map(([id, name]) =>
            button(name, { key: id, 'aria-pressed': theme === id, onClick: () => palette.select(id) },
              h('span', { className: 'dcc-swatch', 'data-dcc-theme': id, 'aria-hidden': true },
                theme === id ? icon('check', 11) : null), name)))),
        native && button('DSH 原生选项', { className: 'dcc-link', onClick: native },
          h('span', null, 'DSH 原生选项'), icon('next', 12)),
        button(enabled ? '保存设置' : editable ? '继续原目标' : '开启持续', {
          className: 'dcc-save', disabled: disabled || invalid, onClick: save },
          enabled ? '保存设置' : editable ? '继续原目标' : '开启持续'),
      )
    }

    // Unified controls rendered inside ModelGlance's popup. The rail and the
    // persistent-mode form talk directly to the original Continuity store.
    function UnifiedContinuityBar({ store, palette, locked, onSettings }) {
      const theme = useSyncExternalStore(palette.subscribe, palette.snapshot)
      const view = useSyncExternalStore(store.subscribe, store.snapshot)
      const { info } = view
      if (!info) return null
      const disabled = !!(view.busy || locked || info.pending)
      const level = currentLevel(view)
      return h('div', { className: 'dcc-picker mg-continuity-bar', 'data-dcc-embedded': '',
        'data-dcc-theme': theme, 'aria-busy': view.busy },
        h('div', { className: 'dcc-main' },
          h('div', { className: 'dcc-top' },
            button('档位与持续设置', { className: 'dcc-level', 'data-tone': tone(level), disabled,
              title: '滑轨配色 · 持续模式 · 定时与用量', onClick: onSettings }, level.label),
            button('恢复默认档位', { className: 'dcc-icon dcc-reset', disabled,
              title: '恢复默认档位并关闭持续模式', onClick: () => store.commit(info.standard) }, icon('reset'))),
          h(Rail, { key: info.key, view, store, disabled, settings: onSettings })),
        (view.error || view.offline) && h('div', { className: 'dcc-error', role: 'alert' }, view.error || view.offline))
    }

    function UnifiedContinuitySettings({ store, palette, locked, onBack }) {
      const theme = useSyncExternalStore(palette.subscribe, palette.snapshot)
      const view = useSyncExternalStore(store.subscribe, store.snapshot)
      const disabled = !!(view.busy || locked || view.info?.pending)
      return h('div', { className: 'dcc-picker', 'data-dcc-embedded': '', 'data-dcc-theme': theme,
        role: 'group', 'aria-label': '持续模式与配色', 'aria-busy': view.busy },
        h(Preferences, { view, store, back: onBack, native: null, locked: disabled, palette, theme }))
    }

    function Menu({ store, locked, palette }) {
      const theme = useSyncExternalStore(palette.subscribe, palette.snapshot)
      const view = useSyncExternalStore(store.subscribe, store.snapshot)
      const { info } = view
      const [page, setPage] = useState(view.openSettings ? 'settings' : 'main')
      const [embedded, setEmbedded] = useState(false)
      const root = useRef(null)
      const nativeMenu = useRef(null)
      const disabled = !!(view.busy || locked || info?.pending)
      const active = !!info && page !== 'native'
      const settings = () => setPage('settings')
      const back = () => { store.set({ error: '' }); setPage('main') }
      useEffect(() => {
        store.refresh()
        return () => store.set({ error: '', openSettings: false })
      }, [store])
      useEffect(() => {
        if (view.openSettings) {
          settings()
          store.set({ openSettings: false })
        }
      }, [store, view.openSettings])
      useLayoutEffect(() => {
        if (!active || !root.current) return
        const menu = root.current.closest('[data-model-menu]')
        // Themes may portal the options slot into their own menu. Keep the
        // surrounding model list, focus management and menu sizing intact.
        setEmbedded(!menu)
        if (!menu) return watchThemeMenu(root.current, () => {
          setPage('main')
          store.set({ openSettings: false, error: '', preview: null })
        })
        const row = menu.querySelector(':scope > button[role="menuitem"]')
        if (!row?.querySelector('[data-model-id]')) return
        nativeMenu.current = menu
        menu.setAttribute('data-dcc-view', page)
        // Wait for ModelSelect's portal ref. Focusing during child layout
        // makes the host treat the first focus change as an outside blur.
        const frame = requestAnimationFrame(() => {
          const focus = root.current?.querySelector(page === 'main' ? '[role="slider"]' : 'button')
          if (menu.isConnected && !menu.contains(document.activeElement)) focus?.focus({ preventScroll: true })
        })
        return () => {
          cancelAnimationFrame(frame)
          menu.removeAttribute('data-dcc-view')
          nativeMenu.current = null
        }
      }, [active, page, info?.key, store])
      function openModels() {
        nativeMenu.current?.querySelector(':scope > button[role="menuitem"]')?.click()
      }
      function keys(e) {
        if (e.key === 'Escape') {
          if (page !== 'main') { e.stopPropagation(); e.preventDefault(); back() }
          return
        }
        if (e.key === 'Tab' && embedded) return
        if (e.key === 'Tab') {
          const focusable = Array.from(root.current.querySelectorAll('button:not(:disabled),input,textarea,[role="slider"]'))
          if (focusable.length) {
            const idx = focusable.indexOf(document.activeElement)
            e.preventDefault()
            focusable[(idx + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length].focus()
          }
        }
        e.stopPropagation()
      }
      if (!info) return null
      if (page === 'native') return button('返回滑轨', { className: 'dcc-native-back', onClick: back }, '返回滑轨')
      const level = currentLevel(view)
      return h('div', { ref: root, className: 'dcc-picker', 'data-dcc-theme': theme, role: 'group', 'aria-label': '模型与持续模式',
        'data-dcc-embedded': embedded || undefined, 'aria-busy': view.busy, onKeyDown: keys },
        page === 'main' ? h('div', { className: 'dcc-main' },
          h('div', { className: 'dcc-top' },
            button('档位与持续设置', { className: 'dcc-level', 'data-tone': tone(level), onClick: settings,
              title: '滑轨配色 · 持续模式 · 定时与用量' }, level.label),
            button('恢复默认档位', { className: 'dcc-icon dcc-reset', disabled, title: '恢复默认档位并关闭持续模式',
              onClick: () => store.commit(info.standard) }, icon('reset'))),
          embedded
            ? button('持续模式设置', { className: 'dcc-model', onClick: settings }, '持续设置', icon('next', 10))
            : button('切换模型', { className: 'dcc-model', onClick: openModels, disabled, title: info.model.name + ' · 切换模型' },
                h('span', null, info.model.name), icon('next', 10)),
          h(Rail, { key: info.key, view, store, disabled, settings }),
        ) : h(Preferences, {
          key: view.status?.goal?.id ?? (view.status?.waiting ? 'waiting' : 'empty'),
          view, store, back, palette, theme, locked: disabled, native: embedded ? null : () => setPage('native'),
        }),
        (view.error || view.offline) && h('div', { className: 'dcc-error', role: 'alert' }, view.error || view.offline),
      )
    }

    const CSS = `
/* Style only the host instance containing our registered slot. Closing the
   panel or drilling into the native list restores all original menu rows. */
button[aria-haspopup="menu"]:has(> [data-dcc-badge]),[data-model-menu][data-dcc-view],.dcc-picker[data-dcc-embedded]{
  --dcc-focus:var(--dsw-alias-state-business-primary,#4176e6);
  --dcc-muted:var(--dsw-alias-label-secondary,#6b6c74);
  --dcc-faint:var(--dsw-alias-label-tertiary,#898b92);
  --dcc-ink:var(--dsw-alias-label-primary,#16161b);
  --dcc-hover:var(--dsw-alias-interactive-bg-hover,rgba(120,120,130,.09));
  --dcc-tray:light-dark(#efeff1,#39393e);
  --dcc-line:var(--dsw-alias-border-l2,rgba(120,120,130,.2));
  --dcc-paper:var(--dsw-alias-bg-layer-1,Canvas);
}
[data-dcc-theme="blue"]{
  --dcc-accent:light-dark(#2056bd,#95bdff);
  --dcc-regular:linear-gradient(103deg,var(--dsw-static-deepseek-500,#4176e6),#439bff 76%,#67bfff);
  --dcc-strong:linear-gradient(103deg,#2049b9,#3964fe 36%,#398efe 72%,#60bbff);
  --dcc-infinite:linear-gradient(103deg,#112d81,#214fc7 23%,#3964fe 43%,#2478ef 64%,#398efe 80%,#6dccff);
  --dcc-halo:#29e5ffd9;--dcc-light:#8feaff;--dcc-crest:#d5fbff;--dcc-shade:#2833b9ab;
  --dcc-symbol:#265bdb;
  --dcc-on:light-dark(#2e64d7,#3969e0);
  --dcc-hover-on:light-dark(#2253bc,#315fc7);
}
[data-dcc-theme="purple"]{
  --dcc-accent:light-dark(#5925aa,#c8a0ff);
  --dcc-regular:linear-gradient(103deg,#6952c8,#9665dc 76%,#ac80ee);
  --dcc-strong:linear-gradient(103deg,#3455b8,#7060cc 56%,#8860c2);
  --dcc-infinite:linear-gradient(103deg,#2c166e,#614290 22%,#764fac 43%,#563887 65%,#6a4b93);
  --dcc-halo:#d67bffdb;--dcc-light:#aab8ff;--dcc-crest:#ffe0ff;--dcc-shade:#402494c9;
  --dcc-symbol:#5623a7;
  --dcc-on:light-dark(#6433b7,#7951c6);
  --dcc-hover-on:light-dark(#5723a8,#6742ae);
}
button[aria-haspopup="menu"]:has(> [data-dcc-badge]),[data-model-menu][data-dcc-view],
[data-model-menu][data-dcc-view] .dcc-picker *,.dcc-picker[data-dcc-embedded] *{corner-shape:round!important}
button[aria-haspopup="menu"]:has(> [data-dcc-badge]){
  border-radius:999px!important;gap:4px!important;padding-inline:10px!important;
  box-shadow:none!important;font-size:12.5px;color:var(--dcc-ink);height:28px;
}
button[aria-haspopup="menu"]:has(> [data-dcc-badge]):is(:hover,[aria-expanded="true"]){
  background:var(--dcc-hover)!important;
}
button[aria-haspopup="menu"]:has(> [data-dcc-badge]):focus-visible{outline:2px solid var(--dcc-focus)}
button[aria-haspopup="menu"]:has(> [data-dcc-badge]) > :is(svg[data-icon*="chevron"],span:not([data-dcc-badge]):not(:has([data-model-id]))){
  display:none!important;
}
button > [data-dcc-badge]{color:var(--dcc-muted);display:var(--dsh-composer-model-text-display,block);white-space:nowrap;flex-shrink:0;font-weight:500;line-height:20px}
button > [data-dcc-badge]:not([data-dcc-badge="quiet"]),.dcc-picker .dcc-level:not([data-tone="quiet"]){color:var(--dcc-accent)}

[data-model-menu][data-dcc-view]{
  width:min(256px,100vw - 24px)!important;min-width:0!important;
  max-height:min(470px,100dvh - 80px)!important;overflow:auto!important;
  border-radius:16px!important;padding:0!important;isolation:isolate;
  color:var(--dcc-ink);background:var(--dcc-paper);
  box-shadow:0 0 0 1px light-dark(#00000016,#ffffff24),0 7px 19px -5px #0002,0 2px 5px #00000008!important;
  scrollbar-width:thin;overscroll-behavior:contain;
}
[data-model-menu][data-dcc-view="settings"]{width:min(282px,100vw - 24px)!important}
[data-model-menu][data-dcc-view] > button[role="menuitem"],
[data-model-menu][data-dcc-view] > [data-slot="conversation.input.model.options"] > [data-slot-item]:not([data-plugin="dsh-codex-continuity"]){
  display:none!important;
}
.dcc-picker{display:none;flex:none;min-width:0;isolation:isolate;font-size:12px;line-height:18px;user-select:none;-webkit-user-select:none}
[data-model-menu][data-dcc-view] .dcc-picker,.dcc-picker[data-dcc-embedded]{display:block}
[data-dcc-active]{display:inline-flex;color:var(--dcc-accent);margin-inline-start:4px;vertical-align:middle}
.dcc-picker[data-dcc-embedded]{width:100%;max-height:min(420px,55dvh);overflow:auto;scrollbar-width:thin;overscroll-behavior:contain;box-sizing:border-box}
.dcc-picker[data-dcc-embedded] .dcc-pref{padding:6px 5px 8px}
.dcc-picker[data-dcc-embedded] .dcc-colors button{padding-inline:6px}
.dcc-picker[data-dcc-embedded] .dcc-rail{left:8px;right:8px}
.dcc-picker *,.dcc-picker *:before,.dcc-picker *:after{box-sizing:border-box}
.dcc-picker button,.dcc-native-back{
  appearance:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:2px;
  font:inherit;line-height:inherit;border:none;color:inherit;padding:0;background:transparent;
  border-radius:7px;text-align:inherit;transition:background-color .14s ease,color .14s ease;
}
.dcc-picker button:hover:not(:disabled),.dcc-native-back:hover{background-color:var(--dcc-hover,rgba(128,128,128,.09))}
.dcc-picker button:focus-visible,.dcc-picker input:focus-visible,.dcc-picker textarea:focus-visible,.dcc-native-back:focus-visible{outline:2px solid var(--dcc-accent,#5186e7);outline-offset:1px}
.dcc-picker button:disabled{cursor:default;opacity:.45}
.dcc-picker svg{display:block;flex:none;overflow:visible}
.dcc-native-back{display:flex;width:100%;height:28px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dcc-main{position:relative;height:96px;padding:8px 6px 0;display:flex;align-items:center;flex-direction:column}
.dcc-top{display:grid;grid-template-columns:28px minmax(0,1fr) 28px;align-items:center;justify-items:center;width:100%;height:23px}
.dcc-picker .dcc-icon{height:26px;width:26px;color:var(--dcc-faint);border-radius:50%;flex:none}
.dcc-picker .dcc-reset{grid-column:3}
.dcc-picker .dcc-level{grid-column:2;max-width:100%;height:23px;padding:0 7px;font-size:14px;font-weight:600;letter-spacing:-.2px;white-space:nowrap;overflow:hidden}
.dcc-picker .dcc-model{flex:none;max-width:calc(100% - 40px);height:18px;gap:1px;padding:0 4px 0 15px;font-size:12px;line-height:17px;color:var(--dcc-muted);transform:translateY(-1px)}
.dcc-model span{white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}
.dcc-model svg{color:var(--dcc-faint)}
.dcc-rail{
  --dcc-center:calc(14px + var(--dcc-p) * (100% - 28px));
  position:absolute;left:13px;right:13px;height:36px;bottom:6px;outline:none;cursor:pointer;
  touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;
}
.dcc-rail[aria-disabled="true"]{cursor:wait}
.dcc-track{position:absolute;top:6px;inset-inline:0;height:24px;background:var(--dcc-tray);border-radius:999px;overflow:hidden;pointer-events:none;container-type:inline-size}
:root:not([data-input-modality="pointer"]) .dcc-rail:focus-visible .dcc-track{outline:2px solid var(--dcc-accent);outline-offset:3px}
.dcc-fill{
  position:absolute;inset:0 auto 0 0;border-radius:inherit;width:var(--dcc-center);overflow:hidden;
  background:var(--dcc-regular);transition:width .2s cubic-bezier(.18,.84,.28,1);
}
.dcc-rail[data-tone="quiet"] .dcc-fill{background:light-dark(#aab3c1,#888f9e)}
.dcc-rail[data-tone="strong"] .dcc-fill{background:var(--dcc-strong)}
.dcc-rail[data-tone="infinite"] .dcc-fill{background:var(--dcc-infinite)}
/* The sky spans the track, not the clipped fill. Dragging reveals more of
   the scene without squashing the waves or changing their travel speed. */
.dcc-sky{position:absolute;left:0;top:0;height:100%;width:230px;width:100cqw;pointer-events:none}
.dcc-sky .dcc-stream,.dcc-aurora{
  position:absolute;inset:0 auto auto 0;width:200%;max-width:none;height:100%;overflow:hidden;
  animation:dcc-current 7s linear infinite;
}
.dcc-aurora{
  background:
    radial-gradient(ellipse 27% 135% at 33% 24%,var(--dcc-halo),transparent 100%),
    radial-gradient(ellipse 17% 115% at 78% 78%,var(--dcc-light),transparent 100%),
    radial-gradient(ellipse 17% 95% at 58% 95%,var(--dcc-shade),transparent 100%);
  background-size:50% 100%;animation-duration:10.5s;animation-delay:-2.1s;
}
.dcc-sky .dcc-far{color:var(--dcc-light);animation-duration:21s;animation-delay:-6.9s;opacity:.78}
.dcc-sky .dcc-near{color:var(--dcc-crest);animation-delay:-1.3s}
.dcc-rail[data-tone="normal"] .dcc-sky{opacity:.45}
.dcc-rail[data-tone="strong"] .dcc-sky{opacity:.78}
.dsh-claude-model-popover:not([data-open="true"]) .dcc-sky > *{animation-play-state:paused}
@keyframes dcc-current{
  from{transform:translate3d(-50%,0,0)}
  to{transform:translate3d(0,0,0)}
}
.dcc-tick{position:absolute;width:3px;height:3px;top:50%;left:calc(14px + var(--dcc-t) * (100% - 28px));transform:translate(-50%,-50%);border-radius:50%;background:light-dark(#a9abb2,#9899a4)}
.dcc-tick[data-lit="true"]{background:#ffffffab}
.dcc-rail[data-tone="infinite"] .dcc-tick{display:none}
.dcc-end{position:absolute;top:50%;right:14px;transform:translate(50%,-50%);color:var(--dcc-accent);opacity:.85}
.dcc-knob{
  width:28px;height:28px;border-radius:50%;position:absolute;left:var(--dcc-center);top:50%;
  display:grid;place-items:center;background:#fff;color:var(--dcc-symbol);pointer-events:none;
  transform:translate(-50%,-50%);box-shadow:0 0 0 1px #0000000d,0 1px 4px #0002,0 1px 2px #0001;
  transition:left .2s cubic-bezier(.18,.84,.28,1),scale .12s;
}
.dcc-rail[data-drag="true"] :is(.dcc-knob,.dcc-fill){transition:none}
.dcc-rail[data-drag="true"]{cursor:grabbing}
.dcc-picker .dcc-switch:hover:not(:disabled){background:light-dark(#9e9fa6,#76767d)}
.dcc-picker .dcc-switch[aria-checked="true"]:hover:not(:disabled){background:var(--dcc-hover-on)}
@media (prefers-reduced-motion:reduce){
  .dcc-picker *{animation:none!important;transition:none!important}
}
.dcc-pref{padding:10px 13px 13px}
.dcc-line{display:flex;align-items:center;justify-content:space-between;gap:8px}
.dcc-pref-head{height:28px;gap:4px}
.dcc-pref-head strong{font-size:14px;flex:1;font-weight:600}
.dcc-pref .dcc-switch{width:32px;height:19px;padding:2px;display:block;border-radius:15px;background:light-dark(#bbbcc4,#63656c)}
.dcc-pref .dcc-switch[aria-checked="true"]{background:var(--dcc-on)}
.dcc-switch span{display:block;width:15px;height:15px;background:#fff;border-radius:50%;box-shadow:0 1px 3px #0002;transition:transform .16s}
.dcc-switch[aria-checked="true"] span{transform:translateX(13px)}
.dcc-note,.dcc-hint{font-size:11.5px;color:var(--dcc-muted);line-height:18px;margin:4px 0 8px}
.dcc-note{font-variant-numeric:tabular-nums}
.dcc-segment{display:grid;grid-template-columns:1fr 1fr;gap:2px;background:var(--dcc-tray);padding:3px;border-radius:10px}
.dcc-segment button{height:25px;color:var(--dcc-muted);font-size:12px}
.dcc-segment button[aria-pressed="true"]{color:var(--dcc-accent);font-weight:600;background:var(--dcc-paper);box-shadow:0 1px 3px #0002}
.dcc-colors{padding:4px;flex-wrap:wrap}
.dcc-colors button{gap:5px;padding:0 9px;white-space:nowrap}
.dcc-swatch{display:grid;place-items:center;width:14px;height:14px;flex:none;border-radius:50%;color:white;background:var(--dcc-strong)}
.dcc-swatch path{stroke-width:3}
.dcc-minutes,.dcc-hint{margin:6px 0;min-height:28px;display:flex;align-items:center;justify-content:start}
.dcc-pref input,.dcc-pref textarea{
  box-sizing:border-box;margin:0;padding:5px 7px;border:1px solid var(--dcc-line);border-radius:8px;
  color:var(--dcc-ink);background:var(--dcc-paper);font:inherit;font-size:12px;user-select:text;
}
.dcc-pref input{width:98px;height:28px}
.dcc-pref .dcc-minutes input{width:78px}
.dcc-pref textarea{width:100%;resize:vertical;min-height:56px;max-height:104px;display:block;margin:4px 0 8px}
.dcc-pref input[aria-invalid="true"]{border-color:#d85952}
.dcc-pref .dcc-link{display:flex;justify-content:space-between;width:100%;padding:6px 4px}
.dcc-link svg{color:var(--dcc-faint)}
.dcc-link[aria-expanded="true"] svg{transform:rotate(90deg)}
.dcc-pref .dcc-save{width:100%;height:30px;margin-top:8px;background:var(--dcc-on);color:white;font-weight:500;border-radius:9px}
.dcc-pref .dcc-save:hover:not(:disabled){background:var(--dcc-hover-on)}
.dcc-error,.dcc-pref .dcc-danger{font-size:12px;color:var(--dsw-alias-state-error-primary,#c23939)}
.dcc-error{padding:2px 12px 10px;overflow-wrap:anywhere}
.dcc-detail{margin:0 0 5px;padding:0 4px}
.dcc-detail .dcc-line{min-height:22px}
.dcc-detail .dcc-error{padding:0}
/* Unified model + continuity popup: one package, one dialog, one state owner. */
.mg-continuity-bar.dcc-picker[data-dcc-embedded]{display:block;flex:none;width:100%;max-height:none;overflow:visible;border-bottom:1px solid var(--mg-hair-soft);background:color-mix(in srgb,var(--dsw-alias-label-primary) 2.5%,transparent)}
.mg-continuity-bar .dcc-error{padding-bottom:6px}
.mg-continuity-settings .dcc-picker[data-dcc-embedded]{width:100%;max-height:none;flex:1 1 auto;min-height:0;overflow:auto}
.mg-continuity-open{color:var(--dsw-alias-label-secondary)}
.mg-trigger-effort[data-continuity-state="persistent"]{color:light-dark(#2056bd,#bad0ff);background:color-mix(in srgb,#3964fe 11%,transparent)}
`

    function apply(ctx) {
      const stores = new Map()
      const palette = createPalette()
      function renderModel(props) {
        const id = props.sessionId
        if (!id) return null
        if (!stores.has(id)) stores.set(id, createStore(ctx, id, () => stores.delete(id)))
        return h(Glance.ModelGlance, {
          ...props, key: id, continuityStore: stores.get(id), continuityPalette: palette,
        })
      }
      if (ctx.locale && typeof ctx.locale.register === 'function') {
        ctx.effect(() => ctx.locale.register(Glance.NS, { zh: Glance.zh, en: Glance.en }), 'continuity-model: dictionaries')
      }
      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.id = 'dcc-style'
        tag.textContent = CSS
        document.head.append(tag)
        window.addEventListener('storage', palette.onStorage)
        return () => {
          window.removeEventListener('storage', palette.onStorage)
          tag.remove()
        }
      })
      const MODE = 'conversation.input.model'
      ctx.slots.inject(MODE, () => ctx.slots.register({
        name: MODE,
        locale: Glance.NS,
        priority: -1,
        inject: sessionId => {
          const directory = ctx.modelDirectories.directoryFor(sessionId)
          const available = ctx.sessions.subagentAddress(sessionId) === undefined
          return {
            sessionId,
            available,
            directory: directory.store,
            load: () => { if (available) directory.load().catch(() => {}) },
            resolveText: text => ctx.locale.resolveText ? ctx.locale.resolveText(text) : text,
            select: selection => available ? directory.select(selection) : Promise.resolve(undefined),
          }
        },
      }, renderModel))
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'modelDirectories', 'remote', 'remote.session'], apply,
    }
  },
})
