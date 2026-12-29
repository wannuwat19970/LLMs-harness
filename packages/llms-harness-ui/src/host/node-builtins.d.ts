/**
 * Minimal ambient TypeScript declarations for Node built-in modules used by the host bundle
 * and Node test runner (keeps workspace 100% offline with zero added dependencies).
 */

interface NodeBuffer extends Uint8Array {
  toString(encoding?: string, start?: number, end?: number): string
  copy(target: Uint8Array, targetStart?: number, sourceStart?: number, sourceEnd?: number): number
  readUInt8(offset?: number): number
  readInt8(offset?: number): number
  readUInt16LE(offset?: number): number
  readInt16LE(offset?: number): number
  readUInt32LE(offset?: number): number
  readInt32LE(offset?: number): number
  readFloatLE(offset?: number): number
  readDoubleLE(offset?: number): number
  readBigUInt64LE(offset?: number): bigint
  readBigInt64LE(offset?: number): bigint
  writeUInt8(value: number, offset?: number): number
  writeInt8(value: number, offset?: number): number
  writeUInt16LE(value: number, offset?: number): number
  writeInt16LE(value: number, offset?: number): number
  writeUInt32LE(value: number, offset?: number): number
  writeInt32LE(value: number, offset?: number): number
  writeFloatLE(value: number, offset?: number): number
  writeDoubleLE(value: number, offset?: number): number
  writeBigUInt64LE(value: bigint, offset?: number): number
  writeBigInt64LE(value: bigint, offset?: number): number
}

declare var Buffer: {
  alloc(size: number, fill?: string | Uint8Array | number, encoding?: string): NodeBuffer
  allocUnsafe(size: number): NodeBuffer
  from(input: string, encoding?: string): NodeBuffer
  from(input: Uint8Array | ArrayBuffer | number[]): NodeBuffer
  concat(list: readonly Uint8Array[], totalLength?: number): NodeBuffer
  byteLength(input: string | Uint8Array, encoding?: string): number
  isBuffer(obj: unknown): obj is NodeBuffer
}

interface NodeProcess {
  pid: number
  execPath: string
  argv: string[]
  env: Record<string, string | undefined>
  platform: string
  cwd(): string
  kill(pid: number, signal?: string | number): boolean
  exit(code?: number): never
  on(event: string, listener: (...args: any[]) => void): this
  off(event: string, listener: (...args: any[]) => void): this
  removeListener(event: string, listener: (...args: any[]) => void): this
}

declare var process: NodeProcess

declare module 'node:fs' {
  export interface Stats {
    size: number
    mtimeMs: number
    mode: number
    isFile(): boolean
    isDirectory(): boolean
    isSymbolicLink(): boolean
  }
  export interface Dirent {
    name: string
    isFile(): boolean
    isDirectory(): boolean
    isSymbolicLink(): boolean
  }
  export interface FSWatcher {
    close(): void
    on(event: string, listener: (...args: any[]) => void): this
  }
  export function existsSync(path: string): boolean
  export function mkdirSync(path: string, options?: { recursive?: boolean; mode?: number }): void
  export function mkdtempSync(prefix: string): string
  export function readdirSync(path: string): string[]
  export function readdirSync(path: string, options: { withFileTypes: true }): Dirent[]
  export function readFileSync(path: string, encoding: 'utf8'): string
  export function readFileSync(path: string): NodeBuffer
  export function writeFileSync(
    path: string,
    data: string | Uint8Array,
    options?: string | { encoding?: string; mode?: number },
  ): void
  export function appendFileSync(path: string, data: string | Uint8Array, encoding?: string): void
  export function renameSync(oldPath: string, newPath: string): void
  export function unlinkSync(path: string): void
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void
  export function statSync(path: string): Stats
  export function lstatSync(path: string): Stats
  export function realpathSync(path: string): string
  export function symlinkSync(target: string, path: string): void
  export function chmodSync(path: string, mode: number): void
  export function copyFileSync(src: string, dest: string): void
  export interface WriteStream {
    write(chunk: string | Uint8Array): boolean
    end(cb?: () => void): void
    on(event: string, listener: (...args: any[]) => void): this
  }
  export function openSync(path: string, flags: string, mode?: number): number
  export function readSync(
    fd: number,
    buffer: Uint8Array,
    offset: number,
    length: number,
    position: number | null,
  ): number
  export function createWriteStream(path: string, options?: { flags?: string; encoding?: string }): WriteStream
  export function fsyncSync(fd: number): void
  export function closeSync(fd: number): void
  export function watch(
    filename: string,
    options: { recursive?: boolean },
    listener: (eventType: string, filename: string | null) => void,
  ): FSWatcher
}

declare module 'node:os' {
  export function homedir(): string
  export function tmpdir(): string
}

declare module 'node:path' {
  export const sep: string
  export function join(...paths: string[]): string
  export function resolve(...paths: string[]): string
  export function dirname(path: string): string
  export function basename(path: string, suffix?: string): string
  export function extname(path: string): string
  export function relative(from: string, to: string): string
  export const posix: {
    join(...paths: string[]): string
    normalize(path: string): string
  }
}

declare module 'node:crypto' {
  export interface Hash {
    update(data: string | Uint8Array): this
    digest(encoding: 'hex'): string
  }
  export function randomUUID(): string
  export function createHash(algorithm: string): Hash
}

declare module 'node:zlib' {
  export function zstdDecompressSync(buffer: Uint8Array): NodeBuffer
}

declare module 'node:url' {
  export function fileURLToPath(url: string): string
}

declare module 'node:sqlite' {
  export type SQLInputValue = null | number | bigint | string | Uint8Array
  export interface StatementResultingChanges {
    changes: number | bigint
    lastInsertRowid: number | bigint
  }
  export interface StatementSync {
    run(...params: SQLInputValue[]): StatementResultingChanges
    get(...params: SQLInputValue[]): Record<string, any> | undefined
    all(...params: SQLInputValue[]): Array<Record<string, any>>
  }
  export class DatabaseSync {
    constructor(location: string, options?: { open?: boolean; readOnly?: boolean })
    exec(sql: string): void
    prepare(sql: string): StatementSync
    close(): void
    isOpen: boolean
  }
}

declare module 'node:events' {
  export class EventEmitter {
    on(event: string, listener: (...args: any[]) => void): this
    once(event: string, listener: (...args: any[]) => void): this
    off(event: string, listener: (...args: any[]) => void): this
    emit(event: string, ...args: any[]): boolean
    removeAllListeners(event?: string): this
  }
}

declare module 'node:net' {
  export interface Socket {
    setNoDelay(noDelay?: boolean): this
    destroyed: boolean
    destroy(error?: Error): this
    on(event: string, listener: (...args: any[]) => void): this
  }
  export interface AddressInfo {
    address: string
    family: string
    port: number
  }
  export function createConnection(options: { host: string; port: number }): Socket
}

declare module 'node:http' {
  import type { EventEmitter } from 'node:events'
  import type { AddressInfo, Socket } from 'node:net'

  export interface IncomingHttpHeaders {
    [header: string]: string | string[] | undefined
  }
  export interface IncomingMessage extends EventEmitter {
    method?: string
    url?: string
    headers: IncomingHttpHeaders
    statusCode?: number
    statusMessage?: string
    socket: Socket
    destroyed: boolean
    destroy(error?: Error): this
    resume(): this
    pipe<T>(dest: T): T
    [Symbol.asyncIterator](): AsyncIterableIterator<NodeBuffer | string>
  }
  export interface ServerResponse extends EventEmitter {
    statusCode: number
    headersSent: boolean
    writableEnded: boolean
    destroyed: boolean
    socket: Socket | null
    setHeader(name: string, value: string | number | readonly string[]): this
    getHeader(name: string): string | number | string[] | undefined
    removeHeader(name: string): void
    writeHead(statusCode: number, headers?: Record<string, string | number | string[]>): this
    write(chunk: string | Uint8Array): boolean
    end(chunk?: string | Uint8Array): this
    flushHeaders(): void
  }
  export interface ClientRequest extends EventEmitter {
    write(chunk: string | Uint8Array): boolean
    end(chunk?: string | Uint8Array): this
    destroy(error?: Error): this
    setTimeout(msecs: number, callback?: () => void): this
  }
  export interface Server extends EventEmitter {
    listening: boolean
    listen(port: number, host?: string, cb?: () => void): this
    close(cb?: (err?: Error) => void): this
    address(): AddressInfo | string | null
  }
  export interface RequestOptions {
    hostname?: string
    host?: string
    port?: number | string
    path?: string
    method?: string
    headers?: Record<string, string | string[] | number | undefined>
    signal?: AbortSignal
  }
  export function createServer(
    listener?: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>,
  ): Server
  export function request(
    options: RequestOptions | string,
    callback?: (res: IncomingMessage) => void,
  ): ClientRequest
}

declare module 'node:child_process' {
  import type { EventEmitter } from 'node:events'
  export interface ReadableLike extends EventEmitter {
    on(event: 'data', listener: (chunk: NodeBuffer | string) => void): this
    on(event: string, listener: (...args: any[]) => void): this
  }
  export interface ChildProcess extends EventEmitter {
    pid?: number
    killed: boolean
    exitCode: number | null
    stdout: ReadableLike | null
    stderr: ReadableLike | null
    kill(signal?: string | number): boolean
    unref(): void
  }
  export interface SpawnOptions {
    cwd?: string
    env?: Record<string, string | undefined>
    stdio?: unknown
    detached?: boolean
  }
  export function spawn(command: string, args?: readonly string[], options?: SpawnOptions): ChildProcess
  export function execFile(
    file: string,
    args: readonly string[],
    options: {
      cwd?: string
      env?: Record<string, string | undefined>
      timeout?: number
      maxBuffer?: number
    },
    callback: (error: Error | null, stdout: string, stderr: string) => void,
  ): ChildProcess
}

declare module 'node:test' {
  export function describe(name: string, fn: () => void | Promise<void>): void
  export function it(name: string, fn: () => void | Promise<void>): void
  export function test(name: string, fn: () => void | Promise<void>): void
  export function before(fn: () => void | Promise<void>): void
  export function after(fn: () => void | Promise<void>): void
}

declare module 'node:assert/strict' {
  const assertStrict: {
    ok(value: unknown, message?: string): asserts value
    equal<T>(actual: unknown, expected: T, message?: string): asserts actual is T
    notEqual(actual: unknown, expected: unknown, message?: string): void
    deepEqual<T>(actual: unknown, expected: T, message?: string): asserts actual is T
    match(string: string, regexp: RegExp, message?: string): void
    doesNotMatch(string: string, regexp: RegExp, message?: string): void
    throws(fn: () => unknown, error?: RegExp | Error, message?: string): void
    rejects(fn: Promise<unknown> | (() => Promise<unknown>), error?: RegExp | Error, message?: string): Promise<void>
  }
  export default assertStrict
}
