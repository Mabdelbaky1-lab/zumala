// What the tests of the screens and of the tools need of Node, on top of test/lib/node.d.ts.
declare module 'node:child_process' {
  export function spawnSync(program: string, words: string[], options: { cwd?: string | URL; encoding: 'utf8' }): { status: number | null; stdout: string; stderr: string }
}
declare module 'node:fs' {
  export function mkdirSync(path: string | URL, options: { recursive: true }): void
  export function mkdtempSync(start: string): string
  export function rmSync(path: string | URL, options: { recursive: true; force: true }): void
}
declare module 'node:os' { export function tmpdir(): string }
declare module 'node:path' { export function join(...parts: string[]): string }
declare module 'node:process' { export const execPath: string }
declare module 'node:url' { export function pathToFileURL(path: string): URL }
declare module '*/tools/serve.mjs' { export function serve(folder: string | URL, port?: number): Promise<{ address: string; asked: string[]; close(): Promise<void> }> }
