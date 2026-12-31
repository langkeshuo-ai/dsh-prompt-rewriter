/**
 * GEB preset component (Host-only).
 *
 * Registers the `geb` agent preset with the `agentPresets` registry. It is a
 * normal bundled component: the merged switch layer mounts it in its own child
 * fiber when `enableGebPreset` is on and disposes that fiber when it is turned
 * off, which unregisters the preset for new sessions (agents already running
 * under it keep their generation until they release it, as with any preset).
 *
 * A standalone `@local/dsh-geb-preset` bundle (or another declarer of preset id
 * `geb`) still present in the same profile would make `register()` reject with
 * "Duplicate agent preset: geb"; that error is logged and swallowed so the
 * other bundled components keep running and the existing preset keeps working.
 */
import { gebPreset } from './preset.js'

export const name = 'dsh-geb-preset'

export const inject = ['agentPresets']

export function apply(ctx) {
	ctx.effect(() => {
		let disposed = false
		let unregister
		Promise.resolve()
			.then(() => ctx.agentPresets.register(gebPreset))
			.then((release) => {
				if (disposed) {
					try {
						Promise.resolve(release()).catch(() => {})
					} catch {}
					return
				}
				unregister = release
			})
			.catch((error) => {
				try {
					console.warn('[dsh-prompt-rewriter] GEB preset registration skipped:', error?.message ?? error)
				} catch {}
			})
		return () => {
			disposed = true
			if (typeof unregister !== 'function') return
			const release = unregister
			unregister = undefined
			try {
				return Promise.resolve(release()).catch(() => {})
			} catch {}
		}
	}, 'dsh-geb-preset: register GEB preset')
}
