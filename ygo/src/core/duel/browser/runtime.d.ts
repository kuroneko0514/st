/** Typed boundary for the maintained session and pinned core/protocol runtime. */
declare module '*session.mjs' {
  export function loadAssets(): Promise<any>;
  export class LiveDuel {
    assets: any;
    constructor(assets: any, seed: number);
    host: any; bot: any; duel: number; coreSeed: number; session: string; seed: number;
    decks: Array<{main: number[]; extra: number[]; side: number[]}>;
    messages: Array<{index: number; opcode: number; raw: string; [key: string]: any}>;
    responses: Array<{messageCount: number; actor: string; [key: string]: any}>;
    chunks: unknown[]; operations: unknown[];
    aiTrace: Array<{afterMessage: number; replies: string[]; packetSha256: string; queriesSha256: string}>;
    aiDecisions: number; prompt: any; fault: string | null; disposed: boolean;
    winner: any;
    query(player: number, location: number, flags: number): Uint8Array;
    pump(): Promise<void>; exchange(messages: Uint8Array[]): Promise<unknown>;
    advanceAI(): Promise<void>; record(message: any): void;
    send(raw: Uint8Array, actor: 'player'|'pilot'|'windbot'|'automatic', answer?: any): void;
    state(): any; export(): any; dispose(): void;
  }
}
declare module '*core-host.mjs' {
  export class CoreHost { static create(data: any): Promise<any>; }
  export function loadCoreData(): Promise<any>;
  export function sha256(bytes: Uint8Array): Promise<string>;
}
declare module '*protocol.mjs' {
  export type Prompt = { opcode: number; kind: string; choices: any[]; player: number; [key: string]: any };
  export class Reader { constructor(data: Uint8Array); data: Uint8Array; at: number; u32(): number; take(length: number): Uint8Array; }
  export function hex(bytes: Uint8Array): string;
  export function unhex(text: string): Uint8Array;
  export function intBytes(value: number): Uint8Array;
  export function splitMessages(bytes: Uint8Array): any[];
  export function privateMessage(bytes: Uint8Array): Uint8Array | null;
  export function privateQuery(bytes: Uint8Array, player: number, location: number): Uint8Array;
  export function responseBytes(prompt: any, answer: any): Uint8Array;
}
declare module '*random.mjs' {
  export class HostRandom { constructor(seed: number); next(): number; shuffle(values: number[]): void; }
}
