# The app for a phone

Notes with a quick action under the icon and with links. Both go through `deed.run`, so they obey the same rules as the buttons.

**Nobody has run it on a phone or in a simulator yet.** `pnpm check` runs its tests with the renderer of React Native, bundles it with Metro, and lets Hermes compile it.

```sh
pnpm install
pnpm build
pnpm --filter deed-example-expo android
pnpm --filter deed-example-expo ios
```

Expo makes the `android/` and `ios/` projects by itself, and Git ignores them.

## What to try

1. Hold the icon of the app. "New note" adds one, and "Open: The trip" opens the newest one, also when the app was closed.
2. Open a link. It opens the note at once, because that changes nothing.

   ```sh
   npx uri-scheme open "deednotes://run/notes.open?note=2" --ios
   ```

3. Open `deednotes://run/notes.add?title=Bread`. The app asks first, and says that a link wants it. Anybody can send you a link.
4. Close the app, and open `deednotes://run/notes.remove?note=1`. It has to start, and then ask.

## What is where

| File                      | Has                                                            |
| ------------------------- | -------------------------------------------------------------- |
| `src/deed.ts`             | Everything the app can do                                      |
| `src/useOutside.ts`       | Links and quick actions, also the one that started the app     |
| `src/readLink.ts`         | `deednotes://run/notes.open?note=2` as an action and its input |
| `src/showQuickActions.ts` | What stands under the icon, with titles from `look()`          |
| `src/App.tsx`             | The sheet that asks, before everything that may need an answer |
