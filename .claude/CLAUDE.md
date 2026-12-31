# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# @rific/updater

OTA update hook for Expo apps - silent background fetch on foreground, manual check with a confirmation dialog, and an Update Ready toast in `./toast`.

Part of the `@rific` package ecosystem. Published at https://www.npmjs.com/package/@rific/updater.

## Commands

```bash
npm run lint       # ESLint
npm run fix        # ESLint --fix
npm run build      # tsup, outputs CJS + ESM + types to dist/
npm run build:watch # tsup --watch
npm test           # Jest (88 tests)
npm run test:watch # Jest in watch mode
npm run typecheck  # tsc --noEmit
npm run verify     # lint + test + typecheck + build, in that order
```

Always run `npm run lint` before finishing any task.

## Release

Tag-based, using npm trusted publishing (OIDC, no token required):

```bash
npm run release:patch   # npm version patch && git push --follow-tags (or release:minor / release:major)
```

`preversion` runs `npm run verify` first. `prepublishOnly` runs `npm run build`. The `publish.yml` workflow fires on `v*` tags and delegates to the shared reusable workflow (`infinitetoken/Workflows/.github/workflows/npm-publish.yml@v1`) with `id-token: write` permission for OIDC trusted publishing. `ci.yml` runs the same fleet-shared quality workflow (`infinitetoken/Workflows/.github/workflows/npm-ci.yml@v1`) on PRs and pushes to `main`.

## Architecture

```
src/
  index.ts                 - all public exports
  types.ts                 - UpdateManifest interface: { createdAt: string }
  network.ts               - ExpoNetworkModule/ExpoNetworkState (local mirror of the two expo-network calls) and isUnmetered (Wi-Fi or Ethernet)
  useUpdater.ts             - the hook: auto-check + manual check(), confirm/reload flow
  reloadSplash.ts           - setReloadSplash and reloadScreenOptions: what expo-updates' reload cover shows (the app's splash)
  checkForUpdate.ts         - wraps expo-updates' checkForUpdateAsync/fetchUpdateAsync, returns UpdateManifest | null
  updates.ts                - loadUpdates: expo-updates, imported the first time a check or reload runs (never on web or in development)
  getUpdateConfirmation.ts  - default onConfirm: Alert.alert with Cancel/Restart, resolves a boolean
  toast/                    - `@rific/updater/toast`, an entry of its own (see "The toast entry")
    UpdateToast.tsx         - the app's background updater, said in a toast
    useUpdateErrorToast.ts  - an onError that raises an error toast
  globals.d.ts              - declares the `__DEV__` global (not in the default TS lib)
  __mocks__/
    expo-updates.ts          - jest mocks: checkForUpdateAsync, fetchUpdateAsync, reloadAsync, and a checkAutomatically value with a __setCheckAutomatically helper
    react-native.ts          - jest mock: Alert.alert, Platform, an Appearance stub with __setColorScheme, and an AppState stub with __emit/__setCurrentState/__clearListeners test helpers
    expo-asset.ts            - jest mock: Asset.fromModule, whose downloadAsync gives a file:///cache localUri; __setAsset overrides the next asset
    expo-constants.ts        - jest mock: a default export whose expoConfig tests set through __setExpoConfig
    rific-toaster.ts         - jest mock: useToast (the real one needs gesture-handler, reanimated and its provider)
    rific-auto-paper.ts      - jest mock: useAutoPaperTheme's one color
  __tests__/
    useUpdater.test.ts        - covers the mocks plus a fake injected expo-network
    reloadSplash.test.ts      - the reload cover's options from app.json and setReloadSplash
    network.test.ts           - isUnmetered, and a compile-time check that the real expo-network fits ExpoNetworkModule
    UpdateToast.test.tsx      - over a stand-in toaster, and once over the real hook, from download to restart
    useUpdateErrorToast.test.ts
    entries.test.ts           - the main entry reaches neither @rific/toaster nor @rific/auto-paper
```

## Build and update tooling: removed in 0.7.0

This package used to ship `rific-updater-build`, `rific-updater-update` and `rific-bump-ota` bins (`scripts/`). 0.7.0 (2026-10-15) deleted them: apps' `build`/`update` scripts are plain `eas build`/`eas update`. Their design history (the `prebuild` hook collision, profile-derived local/cloud and `--non-interactive`, capturing the commit message before the OTA bump) is in this repo's git history. Don't add CLI tooling back here: the package is just the OTA update hook its description says it is.

### Update flow

`isUnsupported()` gates on `__DEV__ || Platform.OS === 'web'` - both the mount-time auto-check and manual `check()` are no-ops (well, `check()` still surfaces an `onInfo`/Alert message) in dev and on web, by design.

Auto-check runs once on mount (cold launch) and again on every `inactive|background` → `active` `AppState` transition, guarded by `autoCheckPendingRef` so overlapping `AppState` events can't trigger overlapping fetches. If an auto-check finds an update, the manifest is staged in `stagedManifest.current` and `updateReady` flips true; a subsequent manual `check()` reuses that staged manifest instead of re-fetching. `onConfirm`/`onError` are read through refs inside the `AppState` listener so passing new inline callbacks each render doesn't tear down and resubscribe the listener.

### checkAutomatically and Wi-Fi only (2026-10-23)

expo-updates' `updates.checkAutomatically` (app.json, read at runtime as `Updates.checkAutomatically`) only governs its native launch check, which downloads silently and applies on the next cold launch. The hook's own checks used to ignore it, so a `WIFI_ONLY` app still downloaded over cellular on every foreground. Now the auto-check effect reads it: `NEVER` and `ON_ERROR_RECOVERY` return before any check or listener (as `autoCheck: false`), `ON_LOAD` and `null` (expo-updates disabled) behave as before, and `WIFI_ONLY` gates each fetch on `expoNetwork.getNetworkStateAsync()` (`isUnmetered`: `WIFI` or `ETHERNET`; Android's native check asks whether the network is metered, iOS's whether it's Wi-Fi). `WIFI_ONLY` with no `expoNetwork` makes no auto-checks at all, leaving expo-updates' own launch check. Manual `check()` ignores the setting: the user asked.

- **Wi-Fi coming back:** an `addNetworkStateListener` subscription runs a check when the connection turns unmetered from a known metered one (`onWifi === false`, so a check still reading the network covers the unknown case) while `AppState` is active. It runs with `prompt: false`: it only stages, since it can fire mid-task, unlike a launch or foreground.
- **Prompting a staged update off Wi-Fi:** a check that may not fetch (or whose fetch finds nothing) falls back to `stagedManifest.current`, so the next foreground prompts for what the Wi-Fi check staged without downloading again. Under `ON_LOAD` with `autoPrompt: true` nothing is ever left staged outside a prompt, so this changes nothing there.
- **Why `expoNetwork` is injected:** the @rific `OptionalModule` convention (pass `import * as ExpoNetwork from 'expo-network'`, mirror only the calls used as a local type), like auto-paper's `expoBlur`, so apps that never use `WIFI_ONLY` don't need expo-network. It's an optional peer and a devDependency (the package-json lint rule wants every peer declared locally). It's in the effect's deps, so pass the module itself, not a new object each render.
- **Not in @rific/core:** one consumer today. If `@rific/sync` or another package needs "is this connection cheap", lift `isUnmetered` and the mirror type into core then.

`onInfo` is purely informational - it covers the three plain-Alert paths inside `check()` (dev-mode disabled, web unsupported, already up to date) - distinct from `onConfirm`'s cancel/restart decision, which defaults to `getUpdateConfirmation`'s Alert-based prompt when not supplied.

### The toast entry (2026-12-30)

`@rific/updater/toast` holds the two halves of the update notice, which were in packages that aren't about updates: `UpdateToast` in `@tastic/hud` (apps that aren't games depended on hud for it) and `useUpdateErrorToast` in `@rific/toaster`. From that day's audit of the `@rific` and `@tastic` packages (Jay: yes); both delete theirs in the same round.

- **An update that arrives by itself is a toast, never a dialog** (Jay, 2026-12-29: a dialog is "blocking and annoying if youre in a game"). No opt-in, and no way back to a dialog. A check made by hand keeps one, since there the user asked.
- **A tap is the confirmation:** the updater runs with `autoPrompt: false`, so an update only downloads, and `onConfirm` always says yes. 15 seconds is Lumber's time; other toasts have 4 to 7.
- **`hold`** is whatever mustn't be interrupted, a game's match. An update that lands during it is said when it ends. A toast still up when it starts is taken down and said again afterwards. One that ran out or was swiped away was seen, and isn't.
- **Finding its own toast:** the toaster gives no id back, but keeps `onPress` as it was handed. So `restart` is one function for good, and reads the newest `check` from a ref.
- **Its own entry,** since Metro resolves every import an entry reaches, used or not: in the main one, every app would need the toaster and auto-paper. `entries.test.ts` holds that. On native both entries read `src/`, so they share one `reloadSplash.ts`, whose splash art is module state; `dist` shares it through a chunk in the ESM build only, which is enough, since updates never run on the web or in Jest.
- **DOM types are on** since this entry (the tsconfig override that left them out went): the toaster's source, which the type check reads, uses them.

### Restarting behind the splash (2026-11-15)

Jay saw a white screen after accepting an OTA update in Lumber on Android, and CardTastic's splash giving way to white. `reloadAsync()` with no options makes expo-updates cover the app with its reload screen while the new bundle loads, and that screen defaults to `#ffffff` with a spinner (Android's `ReloadScreenConfiguration.kt`, iOS the same), whatever the app looks like. Every reload in the hook now goes through `reload()`, which passes `reloadScreenOptions()` (`reloadSplash.ts`):

- **Color:** the `expo-splash-screen` plugin's `backgroundColor` from `Constants.expoConfig.plugins` (the public config keeps `plugins`; checked with `npx expo config --type public`), its `dark.backgroundColor` when `Appearance.getColorScheme()` is dark, with the plugin's `ios`/`android` object merged over the top level on its platform the way the plugin's own `getIosSplashConfig`/`getAndroidSplashConfig` do (DuelTastic and PuckTastic draw a 170-wide splash on Android, HexFleet a 320-wide one on iOS). No splash plugin: `undefined`, expo-updates' own screen. A spinner in black or white by luminance (`spinnerColorOn`, plain hex only).
- **Art:** only what the app hands `setReloadSplash({ image, darkImage? })` (module-level, so it reaches every `useUpdater` instance, including `UpdateToast`'s and a Settings page's in another package, with no props through either). The plugin's own image is a native resource JS can't reach. Drawn at the plugin's `imageWidth` (`?? 100`, expo-splash-screen's own default) by the art's aspect, `scale: 1`, centered, spinner off (`enabled: false` keeps the color for expo-updates' fallback spinner if the art fails).
- **Why expo-asset:** the native reload screen only loads `http`, `file` and `data` URLs. An image bundled into an Android build resolves (`Image.resolveAssetSource`, what `reloadAsync` does with a `require()`) to a resource name, so it failed there and showed the spinner. `Asset.fromModule(...).downloadAsync()` copies an Android embedded resource (`file:///android_res/...`) to a cache file; on iOS, and for a bundle launched from an update, it is a file already.
- **Never throws:** a failure in the art leaves the color and spinner, and the whole thing never blocks the reload.
- **Limits, in expo-updates:** Android hides the cover at `RUN_JS_BUNDLE_END` and iOS at the first content (`RCTContentDidAppearNotification`), both before an app's splash gates open (the splash itself already hid in that launch and can't be shown again), so the app's window color shows for a moment. `showReloadScreen`/`hideReloadScreen`, which could hold it, are debug-only on Android. Apps set `android.backgroundColor` to the splash color so that moment isn't white.
- **Peers:** `expo-asset` and `expo-constants` became required peers (>=57), devDependencies here too. Every Expo app has both through `expo`.
- JS only: reaches existing builds in an OTA update. Not seen on a device.

### expo-updates loads only when it's used (2026-11-16)

Nothing imports `expo-updates` at the top of a file any more: `loadUpdates()` (`updates.ts`, a dynamic `import()`) loads it the first time `checkForUpdate`, `reload` or the auto-check needs it, which on web and in development (`isUnsupported`) is never. The auto-check reads `checkAutomatically` once it has loaded (the hook's `policy` state, undefined until then), so it starts a moment after mount rather than in the first effect; a load that fails makes no auto-checks, and a manual `check()` reports it through `onError` as before. `import type` from expo-updates is fine (erased).

- **Why:** expo-updates adds a state listener to its native module as it loads (`UpdatesEmitter.js`) and never removes it. On web that module is one object on `globalThis.expo` (`registerWebModule`), and Expo's dev server keeps that global while it runs the whole server bundle again for every page it renders (web `output: "static"`), so every page load left one more listener holding a complete copy of the app and its parsed source map. Found in HexFleet, whose web dev server ran out of memory after about fifteen page loads: a heap snapshot traced the old copies to `globalThis.expo.modules.ExpoUpdates.listeners`. With this change, evaluating HexFleet's server bundle over and over held flat (465 MB with source maps, where it had grown 160 MB an evaluation).
- **Not the whole story there:** HexFleet's dev server still leaks through a second path, `react-reconciler` (bundled, via Skia) wrapping the React that Expo's dev server shares between evaluations. That's Expo's and the app's, not this package's; see HexFleet's CLAUDE.md, "Web dev server memory".
- **The builds keep it lazy:** tsup leaves `import("expo-updates")` as is in both `dist/index.mjs` and `dist/index.js`, which Metro bundles as an async dependency, evaluated only when called.
- **Tested:** never loaded on web or in development even for a manual `check()`, loaded with `autoCheck: false` only on a manual check, nothing started when unmounted before it loads, and no auto-checks when it fails to load. The AppState listener test now checks after the load.

## Public API

From `src/index.ts`:

- `useUpdater(options?)` - the hook. Returns `{ check, checking, updateReady }`
- `UseUpdaterOptions` (type) - `autoCheck?`, `autoPrompt?`, `expoNetwork?`, `onConfirm?`, `onError?`, `onInfo?`
- `UseUpdaterReturn` (type) - `check`, `checking`, `updateReady`
- `UpdateManifest` (type only) - `{ createdAt: string }`
- `setReloadSplash(splash | null)` - the splash art for expo-updates' reload cover, module-wide; `ReloadSplash` (type) - `{ image: number, darkImage?: number }`
- `ExpoNetworkModule`, `ExpoNetworkState` (types only) - the slice of expo-network `expoNetwork` takes

From `src/toast/index.ts` (`@rific/updater/toast`):

- `UpdateToast`, `UpdateToastProps` (`hold?`)
- `useUpdateErrorToast(title?)`

## Peer Dependencies

- `@rific/toaster` >=0.13.0 (the first with a toast's own `duration`) and `@rific/auto-paper` >=0.16.0 - optional, only for `./toast`
- `expo-network` >=57.0.0 - optional, only for `WIFI_ONLY` apps (injected as `expoNetwork`, never imported)
- `expo-updates` >=57.0.0 - required
- `expo-asset` >=57.0.0 - required (copies the splash art to a file for the reload cover)
- `expo-constants` >=57.0.0 - required (reads the splash plugin's colors from app.json)
- `react` >=19.0.0 - required
- `react-native` >=0.76.0 - required

## Testing

- Framework: Jest (`@infinitetoken/jest-config/react-native`), jsdom environment
- Mocks in `src/__mocks__/` for `react-native`, `expo-updates`, `expo-asset`, `expo-constants`, `@rific/toaster` and `@rific/auto-paper`
- `jest.config.cjs` has ts-jest emit plain CommonJS, so the dynamic `import('expo-updates')` becomes a require Jest can run
- 88 tests in six suites: 59 hook tests (`src/__tests__/useUpdater.test.ts`), 10 for `reloadSplash.ts`, 3 for `network.ts`, 11 for `UpdateToast`, 3 for `useUpdateErrorToast` and 2 for the entries' imports
- `expoNetwork` is a plain fake in `useUpdater.test.ts` (`setNetwork` changes the type and fires its listeners), not a module mock, since the hook never imports expo-network
- Coverage: 99.45% statements / 94.06% branches / 100% functions / 99.33% lines - well above the preset's 70/70/70/70 default, no local threshold override
- When adding new hook behavior, add a corresponding test case

## Code Style

Enforced by ESLint + Prettier, run `npm run lint` before finishing any task.

**Prettier config:**
- Single quotes, JSX single quotes
- No semicolons
- No trailing commas
- Print width: 1000 (effectively disabled)

**ESLint rules (warnings unless noted):**
- `simple-import-sort` - imports and exports must be sorted
- `react-native/no-inline-styles` - no inline style objects
- `react-native/no-unused-styles` - no unused StyleSheet entries
- `no-console` - no console statements
- `@typescript-eslint/no-unused-vars` - `_`-prefixed vars/args/caught-errors are exempt (centralized in the shared preset)
- `react-hooks/rules-of-hooks` - error, not a warning
- `react-hooks/exhaustive-deps`, `react-hooks/refs`, `react-hooks/immutability`, `react-hooks/preserve-manual-memoization`, `react-hooks/set-state-in-effect`

No local ESLint or tsconfig overrides: a bare `require('@infinitetoken/eslint-config/react-native')`, and a tsconfig that only extends the preset.
