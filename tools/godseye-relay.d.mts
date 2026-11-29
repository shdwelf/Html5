import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

export type GodseyeFeed = 'satellites' | 'aircraft' | 'military' | 'quakes' | 'vessels';
export interface GodseyeAisSource {
  snapshot(session: string | string[] | undefined): unknown;
  release(session: string | string[] | undefined): void;
  close(): void;
}
export interface GodseyeRelayOptions {
  cacheDir?: string;
  fetchImpl?: typeof globalThis.fetch;
  clock?: () => number;
  ais?: GodseyeAisSource;
  timeout?: number;
}
export interface GodseyeRelay {
  handle(req: IncomingMessage, res: ServerResponse, next?: () => unknown): Promise<void>;
  close(): Promise<void>;
}
export function sameSite(req: IncomingMessage): boolean;
export function relayRequest(raw: string): {
  kind: GodseyeFeed;
  url: string;
  key: string;
  format: 'json' | 'text';
  query: { group?: string; lat?: number; lon?: number; radiusNm?: number };
};
export function createGodseyeRelay(options?: GodseyeRelayOptions): GodseyeRelay;
export function godseyeRelayPlugin(options?: GodseyeRelayOptions): Plugin;
