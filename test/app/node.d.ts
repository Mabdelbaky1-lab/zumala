// What the tests of the screens and of the tools need of Node, on top of test/lib/node.d.ts.
declare module 'node:child_process' {
  export function spawnSync(
    program: string, words: string[], options: { cwd?: string | URL; env?: Record<string, string | undefined>; encoding: 'utf8' },
  ): { status: number | null; stdout: string; stderr: string }
}
declare module 'node:fs' {
  export function cpSync(from: string | URL, to: string | URL, options: { recursive: true }): void
  export function mkdirSync(path: string | URL, options: { recursive: true }): void
  export function mkdtempSync(start: string): string
  export function readdirSync(folder: URL, options: { recursive: true }): string[]
  export function writeFileSync(file: URL, text: string, options: { mode: number }): void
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
declare module 'node:zlib' {
  export function gzipSync(data: Uint8Array): Uint8Array
  export function deflateSync(data: Uint8Array): Uint8Array
}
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
declare module '*/tools/gif.mjs' { export function gif(frames: { png: Buffer; ms: number }[], width: number): Buffer }
declare module '*/tools/drivers.mjs' {
  export type Driven = {
    name: string; version: string; system: string
    open(address: string): Promise<void>
    run(code: string): Promise<unknown>
    click(css: string): Promise<void>
    type(css: string, text: string): Promise<void>
    key(name: string): Promise<void>
    size(w: number, h: number): Promise<void>
    shot(): Promise<Buffer>
    close(): Promise<void>
  }
  export function drive(browser: 'chrome' | 'edge' | 'firefox' | 'safari', options?: { driver?: string }): Promise<Driven>
}
declare module '*/tools/report.mjs' {
  export type Result = {
    what: string; version?: string; system?: string; date?: string; result: 'passed' | 'failed' | 'not tested here'
  }
  export function tableOf(results: Result[], lang: 'ar' | 'en', page?: string): string
  export function withTable(page: string, table: string): string
}
