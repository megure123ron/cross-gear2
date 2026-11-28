declare module 'ws' {
  export class WebSocket {
    constructor(address: string);
    send(data: string): void;
    close(): void;
    on(event: 'message', listener: (data: Buffer | string) => void): this;
    on(event: 'open', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
    on(event: string, listener: (...args: unknown[]) => void): this;
  }
}
