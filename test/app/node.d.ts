// What the tests of the screens and of the tools need of Node, on top of test/lib/node.d.ts.
declare module 'node:child_process' {
  export function spawnSync(
    program: string, words: string[], options: { cwd?: string | URL; encoding: 'utf8' },
  ): { status: number | null; stdout: string; stderr: string }
}
declare module 'node:fs' {
  export function cpSync(from: string | URL, to: string | URL, options: { recursive: true }): void
  export function mkdirSync(path: string | URL, options: { recursive: true }): void
  export function mkdtempSync(start: string): string
  export function readdirSync(folder: URL, options: { recursive: true }): string[]
  export function rmSync(path: string | URL, options: { recursive: true; force: true }): void
}
declare module 'node:os' { export function tmpdir(): string }
declare module 'node:path' { export function join(...parts: string[]): string }
declare module 'node:process' { export const execPath: string }
declare module 'node:test' {
  /** A clock that moves only when a test says so. */
  export const mock: {
    timers: { enable(options: { apis: ['Date']; now: number }): void; setTime(to: number): void; tick(ms: number): void }
  }
}
declare module 'node:url' {
  export function fileURLToPath(address: URL): string
  export function pathToFileURL(path: string): URL
}
declare module 'node:zlib' { export function gzipSync(data: Uint8Array): Uint8Array }
interface Buffer { toString(encoding: 'base64'): string }
declare module '*/tools/serve.mjs' {
  export function serve(folder: string | URL, port?: number): Promise<{ address: string; asked: string[]; close(): Promise<void> }>
}
declare module 'node:vm' {
  export class Script { constructor(code: string) }
  export function runInNewContext(code: string, globals: Record<string, unknown>): unknown
}
declare module '*/tools/build.mjs' {
  export type Files = Map<string, Buffer>
  export function build(options?: { root?: URL; test?: boolean; site?: string }): Promise<Files>
  export function missingIn(files: Files): string[]
}
