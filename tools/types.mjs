// Checks the types. Node runs TypeScript by itself, but it only removes the types and never checks them.
// The compiler comes from node_modules, or from the path in TYPESCRIPT (VS Code brings one along).
import { fileURLToPath } from 'node:url'

const given = process.env.TYPESCRIPT
const { default: ts } = await import(given ?? 'typescript').catch(() => {
  console.error('TypeScript was not found. Install it, or set TYPESCRIPT=/path/to/typescript.js')
  process.exit(2)
})
const root = fileURLToPath(new URL('..', import.meta.url))
const file = ts.readConfigFile(root + 'tsconfig.json', ts.sys.readFile)
const { options, fileNames } = ts.parseJsonConfigFileContent(file.config, ts.sys, root)
const problems = ts.getPreEmitDiagnostics(ts.createProgram(fileNames, options))
console.log(ts.formatDiagnostics(problems, { getCanonicalFileName: f => f, getCurrentDirectory: () => root, getNewLine: () => '\n' }))
console.log(`TypeScript ${ts.version}: ${fileNames.length} files, ${problems.length} problems`)
process.exit(problems.length ? 1 : 0)
