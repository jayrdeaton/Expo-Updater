// `@rific/updater/toast`: the updater said in toasts. Its own entry since it needs @rific/toaster and @rific/auto-paper, which the main one
// mustn't (src/__tests__/entries.test.ts holds the main entry to that).
export { UpdateToast, type UpdateToastProps } from './UpdateToast'
export { useUpdateErrorToast } from './useUpdateErrorToast'
