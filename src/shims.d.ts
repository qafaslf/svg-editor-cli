declare module 'node:readline' {
  export function createInterface(options: { input: unknown; output: unknown; prompt: string }): { prompt(): void; on(event: string, listener: (...args: any[]) => void): any; close(): void };
}
declare module 'node:fs' { export function readFileSync(path: string, encoding: string): string; export function writeFileSync(path: string, data: string): void; }
declare const process: { stdin: unknown; stdout: unknown; exit(code?: number): never; };
