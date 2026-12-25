// The few parts of Node that the tests use. With them the type check covers the tests too, and still nothing has to be installed.
declare module 'node:test' { export function test(name: string, run: () => void | Promise<void>): void }
declare module 'node:assert/strict' {
  interface Assert {
    ok(value: unknown, message?: string): asserts value
    equal(actual: unknown, expected: unknown, message?: string): void
    notEqual(actual: unknown, expected: unknown, message?: string): void
    deepEqual(actual: unknown, expected: unknown, message?: string): void
    match(text: string, form: RegExp, message?: string): void
    doesNotMatch(text: string, form: RegExp, message?: string): void
    throws(run: () => unknown, error?: unknown): void
    rejects(run: Promise<unknown>, error?: unknown): Promise<void>
    fail(message?: string): never
  }
  const assert: Assert
  export default assert
}
declare module 'node:fs' {
  export function readFileSync(file: URL, encoding: 'utf8'): string
  export function readFileSync(file: URL): Uint8Array
  export function writeFileSync(file: URL, text: string): void
  export function readdirSync(folder: URL): string[]
  export function existsSync(path: URL): boolean
}
declare module 'node:zlib' { export function inflateSync(data: Uint8Array): Uint8Array }
interface Buffer extends Uint8Array {
  toString(encoding?: 'latin1'): string
  indexOf(part: string | number, from?: number): number
  readUInt32BE(at: number): number
}
declare const Buffer: { from(data: Uint8Array | ArrayBuffer | string, encoding?: 'latin1'): Buffer }
declare const process: { env: Record<string, string | undefined> }
