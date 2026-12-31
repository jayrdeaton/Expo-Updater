// The real @rific/toaster draws through gesture-handler and reanimated, which don't run under jsdom, and throws without its provider: mocked to
// the one hook ./toast reads. A test that needs the toasts themselves gives useToast a list of its own.
export const useToast = jest.fn(() => ({ dismiss: jest.fn(), error: jest.fn(), info: jest.fn(), toasts: [] as { id: string; onPress: (() => void) | null }[] }))
