import { useToast } from '@rific/toaster'
import { act, render } from '@testing-library/react'
import { checkForUpdateAsync, fetchUpdateAsync, reloadAsync } from 'expo-updates'
import { useSyncExternalStore } from 'react'

import { UpdateToast } from '../toast'
import { useUpdater } from '../useUpdater'

jest.mock('../useUpdater', () => ({ useUpdater: jest.fn() }))

type Overrides = { color?: string; duration?: number; icon?: string; onPress?: () => void }
type Up = { id: string; title: string; caption?: string; onPress: (() => void) | null; overrides?: Overrides }

// The toaster as its hook gives it: one list, whoever reads it, that renders them again as toasts come and go
let shown: Up[] = []
const readers = new Set<() => void>()
const setShown = (update: (toasts: Up[]) => Up[]) => {
  shown = update(shown)
  readers.forEach((read) => read())
}
const subscribe = (read: () => void) => {
  readers.add(read)
  return () => void readers.delete(read)
}
const said = jest.fn()
const failed = jest.fn()
let nextId = 0
const toaster = {
  dismiss: (id: string) => setShown((all) => all.filter((toast) => toast.id !== id)),
  error: failed,
  info: (title: string, caption?: string, _image?: string, overrides?: Overrides) => {
    said(title)
    setShown((all) => [...all, { id: String(++nextId), title, caption, onPress: overrides?.onPress ?? null, overrides }])
  }
}
const useStandInToast = () => ({ ...toaster, toasts: useSyncExternalStore(subscribe, () => shown) })

// What the updater reports, and the check a tap runs
let updateReady = false
let check = jest.fn()
const options = () => jest.mocked(useUpdater).mock.lastCall![0]!

beforeEach(() => {
  jest.clearAllMocks()
  shown = []
  updateReady = false
  check = jest.fn()
  jest.mocked(useToast).mockImplementation(useStandInToast as never)
  // A new check every render, as the real one is
  jest.mocked(useUpdater).mockImplementation(() => ({ check: async () => void check(), checking: false, updateReady }))
})

const mount = (hold?: boolean) => {
  const view = render(<UpdateToast hold={hold} />)
  return {
    ...view,
    update: (next: { hold?: boolean; ready?: boolean }) => {
      if (next.ready !== undefined) updateReady = next.ready
      view.rerender(<UpdateToast hold={next.hold} />)
    }
  }
}
// Swiped away, or its time ran out
const goes = () => act(() => setShown(() => []))

describe('UpdateToast', () => {
  it('says nothing until an update is ready, and draws nothing itself', () => {
    const { container, update } = mount()
    expect(said).not.toHaveBeenCalled()
    update({ ready: true })
    expect(container.textContent).toBe('')
    expect(shown).toEqual([expect.objectContaining({ title: 'Update Ready', caption: 'Tap to restart', overrides: expect.objectContaining({ duration: 15_000, icon: 'update' }) })])
  })

  it('never asks in a dialog: the update only downloads', () => {
    mount()
    expect(options().autoPrompt).toBe(false)
    expect(options().autoCheck).not.toBe(false)
  })

  it('restarts on a tap, which is the confirmation', async () => {
    const { update } = mount()
    update({ ready: true })
    expect(check).not.toHaveBeenCalled()
    act(() => shown[0].onPress!())
    expect(check).toHaveBeenCalledTimes(1)
    await expect(options().onConfirm!({} as never)).resolves.toBe(true)
  })

  it('says a failed update in a toast', () => {
    mount()
    options().onError!('Network request failed')
    expect(failed).toHaveBeenCalledWith('Update check failed', 'Network request failed')
  })

  it('says each update once, however often the app renders', () => {
    const { update } = mount()
    update({ ready: true })
    goes()
    update({})
    update({})
    expect(said).toHaveBeenCalledTimes(1)
  })

  it('says the next one too', () => {
    const { update } = mount()
    update({ ready: true })
    goes()
    update({ ready: false })
    update({ ready: true })
    expect(said).toHaveBeenCalledTimes(2)
  })

  it('waits for a match to be over', () => {
    const { update } = mount(true)
    update({ hold: true, ready: true })
    expect(said).not.toHaveBeenCalled()
    update({ hold: false })
    expect(shown).toHaveLength(1)
  })

  it('comes down when a match starts, and is said again afterwards', () => {
    const { update } = mount()
    update({ ready: true })
    expect(shown).toHaveLength(1)
    update({ hold: true })
    expect(shown).toHaveLength(0)
    update({ hold: false })
    expect(shown).toHaveLength(1)
    expect(said).toHaveBeenCalledTimes(2)
  })

  it("isn't said again after a match when it was already seen", () => {
    const { update } = mount()
    update({ ready: true })
    goes()
    update({ hold: true })
    update({ hold: false })
    expect(said).toHaveBeenCalledTimes(1)
  })

  it('leaves every other toast alone when a match starts', () => {
    const { update } = mount()
    update({ ready: true })
    act(() => setShown((all) => [...all, { id: 'unlock', title: 'First Win', onPress: null }]))
    update({ hold: true })
    expect(shown.map(({ id }) => id)).toEqual(['unlock'])
  })

  it('downloads an update at launch and restarts into it on the tap, with no dialog', async () => {
    jest.mocked(useUpdater).mockImplementation(jest.requireActual<typeof import('../useUpdater')>('../useUpdater').useUpdater)
    ;(global as unknown as { __DEV__: boolean }).__DEV__ = false
    ;(checkForUpdateAsync as jest.Mock).mockResolvedValue({ isAvailable: true })
    ;(fetchUpdateAsync as jest.Mock).mockResolvedValue({ manifest: { createdAt: '2026-01-15T12:00:00.000Z' } })

    render(<UpdateToast />)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(shown.map(({ title }) => title)).toEqual(['Update Ready'])
    expect(reloadAsync).not.toHaveBeenCalled()

    await act(async () => {
      shown[0].onPress!()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(reloadAsync).toHaveBeenCalledTimes(1)
  })
})
