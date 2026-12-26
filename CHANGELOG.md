# Changelog

Every package has the same version. [What was checked, and what nobody has seen yet](docs/verification.md).

## @priemskiyyy/deed 0.1.0 - Unreleased

The first version.

- `new Deed({ actions })` and `action()`: one list of everything an app can do, with the words, the keys, the rights, the input and the undo of each action.
- `deed.do` for code, `deed.run` for a link or a quick action, and one answer that never throws. An answer that nobody handles does not compile.
- `/agents`: `webmcp`, `mcp` and `tools`. An agent does no more than `trust` allows, a person says yes to whatever is final, and it hears only what `output` names. With Zod, Valibot, ArkType, and anything else that has Standard Schema and Standard JSON Schema.
- `/testing`: `attack` holds each action to its words, `stress` lives random lives and gives the shortest story that breaks, and `outline` with `compareOutlines` shows what changed for agents.
- A skill for coding agents, `add-a-feature`.

## @priemskiyyy/deed-react 0.1.0 - Unreleased

The first version.

- `DeedProvider`, `useDeed`, `useAction`, `useOffers`, `useSelect`, `useOn`, `useQuestion` and `useUndo`, for the web and for React Native. They draw nothing, and need React 19.

## @priemskiyyy/deed-cli 0.1.0 - Unreleased

The first version.

- `deed list`, `lock`, `attack`, `stress` and `mcp`, and `config` for the types of `deed.config.ts`.
- `deed lock --check` fails in a CI when agents may do more than before.
