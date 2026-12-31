import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'

// The main entry must load in an app without @rific/toaster or @rific/auto-paper (optional peers, for ./toast alone): Metro resolves every
// import it reaches, used or not. So what it reaches is read from the source.
const SRC = join(__dirname, '..')

function packagesFrom(entry: string): string[] {
  const packages = new Set<string>()
  const seen = new Set<string>()
  const queue = [join(SRC, entry)]
  while (queue.length > 0) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    // Comments go first: they name packages too
    const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    for (const [, statement, dynamic] of source.matchAll(/^(?:import|export)\b[^'\n]*?from '([^']+)'|\bimport\('([^']+)'\)/gm)) {
      const specifier = statement ?? dynamic
      if (!specifier.startsWith('.')) packages.add(specifier)
      else queue.push(['.ts', '.tsx'].map((extension) => join(dirname(file), specifier) + extension).find(existsSync)!)
    }
  }
  return [...packages].sort()
}

describe('entries', () => {
  it('keeps the toast packages out of the main one', () => {
    expect(packagesFrom('index.ts')).toEqual(['expo-asset', 'expo-constants', 'expo-updates', 'react', 'react-native'])
  })

  it('needs them in ./toast', () => {
    expect(packagesFrom('toast/index.ts')).toEqual(expect.arrayContaining(['@rific/auto-paper', '@rific/toaster']))
  })
})
