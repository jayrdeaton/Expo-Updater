import { useToast } from '@rific/toaster'
import { useCallback } from 'react'

/** An `onError` for `useUpdater` that says a failed check or restart in an error toast. Needs `@rific/toaster`'s ToastProvider above it. */
export function useUpdateErrorToast(title = 'Update check failed'): (message: string) => void {
  const { error } = useToast()
  return useCallback((message: string) => void error(title, message), [error, title])
}
