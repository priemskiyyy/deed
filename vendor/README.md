# Packed siblings

`@priemskiyyy/grant` 0.1.0 is on npm since 29 December 2026, and this workspace installs nothing that is younger than a day. Until then this folder holds it as `pnpm pack` writes it. Only the tests, the type contracts and the samples of the documentation use it, and no package ships it.

It comes from the tag `grant-v0.1.0` of [grant](https://github.com/priemskiyyy/grant), commit `da598cf`.

From 09:10 UTC on 30 December: write `"@priemskiyyy/grant": "0.1.0"` in the `package.json` of the workspace, run `pnpm install`, and delete this folder, with its line in `.gitignore` and in `scripts/verify-words.mjs`.
