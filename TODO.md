# TODO

## React Native 0.88 strict types

**Fixed 2026-12-27, not released yet.** The source type-checks under both the strict and the legacy types. Release it, then delete this section. What it was:

Deferred 2026-10-16 so the focus games could ship on Expo SDK 58 the same day: `@infinitetoken/tsconfig` 0.6 resolves React Native 0.88's legacy (pre-strict) types, and React Native removes those after 0.88. Apps type-check this package's source, and under the strict types it fails in 1 place (measured from an SDK 58 app with `customConditions: ["react-native"]` only): `src/useUpdater.ts:92` (TS2345). Mostly ref and event types moving to the strict instance types. Fix and release before the fleet moves past SDK 58 (see TSConfig's TODO.md).
