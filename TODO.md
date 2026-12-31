# TODO

## Take the update toast, as `@rific/updater/toast` (Jay, 2026-12-30: yes)

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. Its two halves are in packages that aren't about updates: `UpdateToast` in `@tastic/hud`, which apps that aren't games depend on for it, and `useUpdateErrorToast` in `@rific/toaster`.

- **A new `./toast` entry** with both, and their tests. `@rific/toaster` and `@rific/auto-paper` become optional peers, needed only by that entry; the main one stays free of them. No loop: neither depends on this package.
- **Then the old ones go:** hud's in the round its TODO.md describes, toaster's after hud and the shell have moved.
- **Users:** `UpdateToast` in Ember-Vein, FreeRide, HexFleet, HowBig, ShiftingBorders and the shell; `useUpdateErrorToast` in DistantCousins, PickTastic, Sol13, Utility, Rific-Starter and the shell.
- README: the new entry, in the same change.

## Code review of the apps (2026-12-24)

From the 2026-12-24 review of the eleven released apps: this is the share of it that lands in this package. Each app's TODO.md has its own half under "Code review (2026-12-24)". Found by reading the apps' code and checked against this repo's `src` the same day. Nothing was run on a device.

- **`getUpdateConfirmation` isn't exported, and two apps carry their own.** Crumby and SlingScan each pass a near-identical `getUpdateConfirmation` as `onConfirm`. Compare them with `src/getUpdateConfirmation.ts` here: if they match the default they can go, and if they differ by one option, that option belongs here.
- **One updater instance per app.** `useUpdater` is the only way in (`src/index.ts`), so every caller makes its own instance, and the apps wire it several ways. Crumby and SlingScan each run two: a bare `useUpdater()` at the root, plus an `autoCheck: false` one for the Settings button (`src/hooks/useUpdate.ts` in each). Lumber shares one through a context (`src/context/UpdateContext.tsx:6-13` there records why two were wrong). Swirlio calls it inside a sheet (`src/components/ControlGroupTopSheetContent.tsx:55`). HexFleet and HowBig use `@tastic/hud`'s `UpdateDialog`, which owns one. An `<UpdaterProvider>` with a hook that reads it would give every app one instance.
- **`updateReady` never turns true on a manual-only instance.** `setUpdateReady(true)` runs only in the automatic check (`src/useUpdater.ts:114`), so a caller that passes `autoCheck: false` never sees it. Crumby's Settings reads `updateReady` from exactly that kind of instance (`src/hooks/useUpdate.ts:8` and `src/components/Settings.tsx:145` there), so its "Update Ready" label can't show. One shared instance fixes that too.
