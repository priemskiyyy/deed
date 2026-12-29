---
title: "What Deed is"
description: "One list of everything an app can do, for its menu, its keys, its buttons, its code and AI agents."
---

# What Deed is

**One list of everything your app can do.** You write an action once. The menu, the keys, the buttons, your own code and AI agents all read it from there, with the same rights, the same words and the same undo.

::: warning An early version
Everything here compiles and is tested, in Chrome with its own WebMCP, in Firefox and WebKit, and with the official MCP and AI SDKs. It ran on one iPhone and one Android phone. No real model and no Safari had a part in it. [What was checked](./verification.md) says more.
:::

## Why it exists

"Archive this note" is written five times in most apps, and each time a little differently:

| Where       | What goes wrong                                              |
| ----------- | ------------------------------------------------------------ |
| The button  | It is disabled, and nobody says why                          |
| The menu    | It offers what this person may not do                        |
| The key     | It archives the note that was selected a moment ago          |
| The code    | It throws, and somebody forgets to catch                     |
| An AI agent | It needs a list of its own, with rights and words of its own |

The last one is new, and it is the one that hurts. A second list for agents is out of date after a week, and it does what a person would have been asked about.

## What it does

An action has its words, its input, who may do it, when it makes sense, what it does, and how it is taken back. Everything else asks the list:

| Who asks       | How                                                     |
| -------------- | ------------------------------------------------------- |
| A button       | `useAction(notes.archive, { note })`                    |
| The menu, keys | `useOffers()`                                           |
| Your code      | `await deed.do.notes.archive({ note })`                 |
| A link, Siri   | `deed.run("notes.archive", { note }, { from: "link" })` |
| An agent       | `webmcp(deed)`, `mcp(deed)` or `tools(deed)`            |
| A test         | `attack(createApp)` and `stress(createApp)`             |

## The rules it keeps

1. **Rights are asked each time it runs,** and not only when it is drawn. After a person took a while to answer, again. They may come from [grant](./rights.md), and what nobody knows yet is no no, and never runs.
2. **Pressed twice, it is still one,** for the same thing.
3. **Every run answers and never throws.** All answers have a `status`.
4. **An agent never does more than you said:** `read`, `ask` or `free`. What is final is asked in each of them.
5. **An agent hears why not, and never what broke.**
6. **What can be taken back, can be taken back once.**
7. The core has no dependency, and touches neither `window` nor `document`.

## When you do not need it

An app with ten buttons, no menu and no agents gains little. Deed pays when the same thing is done from three places or more.

It also draws nothing and listens to no key. If you look for a command menu, take one, and give it the rows of `useOffers`.

[Get started](./getting-started.md), or see [what an action can say](./actions.md).
