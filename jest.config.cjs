module.exports = require('@infinitetoken/jest-config/react-native')({
  // jest-config 0.5 emits Node16 modules, which keep a dynamic import() a real one, and Jest can't run that without --experimental-vm-modules
  // (updates.ts loads expo-updates that way). Plain CommonJS makes it a require. node10 is deprecated in TypeScript 6, hence
  // ignoreDeprecations; ts-jest only transpiles here, and the real type check is `tsc` in verify.
  tsconfig: { module: 'CommonJS', moduleResolution: 'node10', ignoreDeprecations: '6.0' },
  moduleNameMapper: {
    '^@rific/auto-paper$': '<rootDir>/src/__mocks__/rific-auto-paper.ts',
    '^@rific/toaster$': '<rootDir>/src/__mocks__/rific-toaster.ts',
    '^react-native$': '<rootDir>/src/__mocks__/react-native.ts',
    '^expo-updates$': '<rootDir>/src/__mocks__/expo-updates.ts',
    '^expo-asset$': '<rootDir>/src/__mocks__/expo-asset.ts',
    '^expo-constants$': '<rootDir>/src/__mocks__/expo-constants.ts'
  },
  overrides: {
    // The default leaves out src/index.ts; the ./toast entry is only re-exports too
    collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts', '!src/index.ts', '!src/toast/index.ts']
  }
})
