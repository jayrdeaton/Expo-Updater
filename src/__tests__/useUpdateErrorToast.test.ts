import { useToast } from '@rific/toaster'
import { renderHook } from '@testing-library/react'

import { useUpdateErrorToast } from '../toast'

const error = jest.fn()
beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(useToast).mockReturnValue({ error } as never)
})

describe('useUpdateErrorToast', () => {
  it('says the message in an error toast titled "Update check failed"', () => {
    renderHook(() => useUpdateErrorToast()).result.current('Network request failed')
    expect(error).toHaveBeenCalledWith('Update check failed', 'Network request failed')
  })

  it('takes a title of its own', () => {
    renderHook(() => useUpdateErrorToast('Sync failed')).result.current('Timed out')
    expect(error).toHaveBeenCalledWith('Sync failed', 'Timed out')
  })

  it('hands back the same function every render, so it can be an effect dependency', () => {
    const { rerender, result } = renderHook(() => useUpdateErrorToast())
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })
})
