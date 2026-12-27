# TODO

## React Native 0.88 strict types

**Fixed 2026-12-27, not released yet.** The source type-checks under both the strict and the legacy types. Release it, then delete this section. What it was:

Deferred 2026-10-16 so the focus games could ship on Expo SDK 58 the same day: `@infinitetoken/tsconfig` 0.6 resolves React Native 0.88's legacy (pre-strict) types, and React Native removes those after 0.88. Apps type-check this package's source, and under the strict types it fails in 1 place (measured from an SDK 58 app with `customConditions: ["react-native"]` only): `src/useUpdater.ts:92` (TS2345). Mostly ref and event types moving to the strict instance types. Fix and release before the fleet moves past SDK 58 (see TSConfig's TODO.md).

## Code review of the apps (2026-12-24)

From the 2026-12-24 review of the eleven released apps: this is the share of it that lands in this package. Each app's TODO.md has its own half under "Code review (2026-12-24)". Found by reading the apps' code and checked against this repo's `src` the same day. Nothing was run on a device.

- **`getUpdateConfirmation` isn't exported, and two apps carry their own.** Crumby and SlingScan each pass a near-identical `getUpdateConfirmation` as `onConfirm`. Compare them with `src/getUpdateConfirmation.ts` here: if they match the default they can go, and if they differ by one option, that option belongs here.
- **One updater instance per app.** `useUpdater` is the only way in (`src/index.ts`), so every caller makes its own instance, and the apps wire it several ways. Crumby and SlingScan each run two: a bare `useUpdater()` at the root, plus an `autoCheck: false` one for the Settings button (`src/hooks/useUpdate.ts` in each). Lumber shares one through a context (`src/context/UpdateContext.tsx:6-13` there records why two were wrong). Swirlio calls it inside a sheet (`src/components/ControlGroupTopSheetContent.tsx:55`). HexFleet and HowBig use `@tastic/hud`'s `UpdateDialog`, which owns one. An `<UpdaterProvider>` with a hook that reads it would give every app one instance.
- **`updateReady` never turns true on a manual-only instance.** `setUpdateReady(true)` runs only in the automatic check (`src/useUpdater.ts:114`), so a caller that passes `autoCheck: false` never sees it. Crumby's Settings reads `updateReady` from exactly that kind of instance (`src/hooks/useUpdate.ts:8` and `src/components/Settings.tsx:145` there), so its "Update Ready" label can't show. One shared instance fixes that too.
