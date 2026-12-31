# Changelog

Every package has the same version. [What was checked, and what nobody has seen yet](docs/verification.md).

## @priemskiyyy/deed 0.2.1 - 2026-12-31

- **Fixed: what is in an input may come from another JavaScript realm.** A test in Jest runs in a realm of its own, so what `await response.json()` and `structuredClone()` give there comes from another one. Deed took such an object, Date, Map or Set for something that is only the same as itself. It mattered where a schema hands on what came, such as `z.unknown()` or ArkType. A finished app is hardly affected, because it has one realm.
  - The same input twice at once ran twice, and `isRunning` was `false` for it.
  - When such an object was changed while a person was asked, their yes still counted, and the action ran with what they had not seen. Now it is `unfit`, as for any other input.

## @priemskiyyy/deed-react 0.2.1 - 2026-12-31

- `useAction` keeps its `run` for an input of another realm that is written in a component. It was a new function on every render.

## @priemskiyyy/deed-cli 0.2.1 - 2026-12-31

- Nothing new here. Every package has the same version.

## @priemskiyyy/deed 0.2.0 - 2026-12-30

- **Breaking: there is a new answer, `unclear`.** Nobody knows yet, because a rule answered `unknown`. Nothing runs, nobody is asked, and an agent that calls it hears `unclear`. An exhaustive `match` over an outcome, a `state` or what an agent hears does not compile until it knows `unclear`. Without `explain` you never get one, so put it beside `denied` and `unfit`, which have a `why` too.
- **Breaking: `confirm`, `onEvent` and `keys` have to take everything that comes.** A `confirm` that was written for the question of one action compiled, and got the questions of all the others too. Now it does not compile. Write the function right into the Deed, and it knows all of them. One that stands elsewhere takes its type from there, such as `const confirm: Options<typeof actions>["confirm"] = …`. A class of your own over `Deed` needs the type of the list, too: `class Loud<All extends Actions> extends Deed<All>`.
- **`can` and `when` may answer with a decision** of [`@priemskiyyy/grant`](https://github.com/priemskiyyy/grant): `when: ({ ticket }, { rights }) => rights.ticket.close(find(ticket))`. Anything with a `status` of `yes`, `no` or `unknown` fits, and Deed still depends on nothing.
- **`explain` has the words for it.** A Deed whose rules decide does not compile without it, and it has to know every reason of every rule. A Deed whose rules only answer `true` or words needs none.
- **`can` decides whether an agent sees a tool, and `when` whether a call goes through.** A tool is hidden when `can` says no or does not know yet. `when` never hides one, and for the list it is not asked any more, also not by `deed.lookAs`.
- **`Action` has two more types at its end,** for what `can` and `when` answer. They have a default.
- **What is no answer is told.** When code without types lets `can` or `when` answer `false` or nothing at all, `why` was `false` or `undefined`. Now it has words, and `onError` hears of it. It was a no before and is one now.
- **Fixed: `who` may give `User | null`,** or one of two kinds of person. Before, a `can: (user: User | null) => …` let no `who` at all compile. Every `can` has to take whatever `who` gives.
- [The rights](docs/rights.md) shows the whole way, from the rule to the button to the server.

## @priemskiyyy/deed-react 0.2.0 - 2026-12-30

- **Breaking:** `state` of `useAction` and `useOffers` can be `unclear`, while nobody knows yet whether it may be done. An exhaustive `match` has to know it.
- Requires `@priemskiyyy/deed` 0.2.

## @priemskiyyy/deed-cli 0.2.0 - 2026-12-30

- An agent that calls a tool of `deed mcp` hears `unclear` while nobody knows whether it may. A tool whose `can` does not know yet is not in the list.
- Requires `@priemskiyyy/deed` 0.2.

## @priemskiyyy/deed 0.1.0 - 2026-12-28

The first version.

- `new Deed({ actions })` and `action()`: one list of everything an app can do, with the words, the keys, the rights, the input and the undo of each action.
- `deed.do` for code, `deed.run` for a link or a quick action, and one answer that never throws. An answer that nobody handles does not compile.
- `/agents`: `webmcp`, `mcp` and `tools`. An agent does no more than `trust` allows, a person says yes to whatever is final, and it hears only what `output` names. With Zod, Valibot, ArkType, and anything else that has Standard Schema and Standard JSON Schema.
- `/testing`: `attack` holds each action to its words, `stress` lives random lives and gives the shortest story that breaks, and `outline` with `compareOutlines` shows what changed for agents.
- A skill for coding agents, `add-a-feature`.

## @priemskiyyy/deed-react 0.1.0 - 2026-12-28

The first version.

- `DeedProvider`, `useDeed`, `useAction`, `useOffers`, `useSelect`, `useOn`, `useQuestion` and `useUndo`, for the web and for React Native. They draw nothing, and need React 19.

## @priemskiyyy/deed-cli 0.1.0 - 2026-12-28

The first version.

- `deed list`, `lock`, `attack`, `stress` and `mcp`, and `config` for the types of `deed.config.ts`.
- `deed lock --check` fails in a CI when agents may do more than before.
