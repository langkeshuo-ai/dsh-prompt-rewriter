# Unified Continuity — bundled notice

This local package is a fork of `dsh-codex-continuity` by guishen101 (MIT; see `LICENSE`).

Its `lib/client.js` incorporates the user interface implementation of `dsh-model-glance` by DavidLiu12-code (MIT; see `LICENSE-MODELGLANCE`), adapted to render as the unified model selector inside Continuity. The two original projects remain under their own licenses and repositories. ModelGlance's original DSH slot registration is not loaded as a separate plugin in this package.

Local modifications: one `conversation.input.model` occupant, a combined model-and-persistence popup, direct in-popup persistence settings, and compatibility with the existing Continuity Host API and persisted state.
