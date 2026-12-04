import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MAX_PIPES, type Delivery, type Pipe, type PipeDraft } from "./types";

// Payloads may contain mnemonics/private data. Inbox AND pending deliveries are
// session-memory only. Never restore, overwrite or delete historical browser
// backups (bhw.pipes.v1 / bhw.pipeQueue.v1). Reload/provider unmount discards
// this session; explicit Clear discards both the inbox and pending deliveries.
// IDs are non-secret, monotonic within this runtime, with no random fallback.
let sequence = 0;
function newId(): string {
  return `pipe-${++sequence}`;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

interface PipeContextValue {
  pipes: Pipe[];
  /** Park data in the session-only inbox. Returns the in-memory pipe. */
  pushPipe: (draft: PipeDraft) => Pipe;
  /** Read a pipe's content without removing it. `null` only when absent. */
  peekPipe: (id: string) => string | null;
  removePipe: (id: string) => void;
  clearPipes: () => void;

  /** Send data straight at a tool (and focus it). Also parks a copy. */
  sendToTool: (toolId: string, draft: PipeDraft) => void;
  /** Deliveries still awaiting pickup, oldest first. */
  queue: Delivery[];
  /** Mark a delivery as handled. Idempotent. */
  ackDelivery: (id: string) => void;

  activeTab: string;
  setActiveTab: (id: string) => void;
}

const PipeContext = createContext<PipeContextValue | null>(null);

export function PipeProvider({
  children,
  initialTab,
}: {
  children: ReactNode;
  initialTab: string;
}) {
  const [pipes, setPipes] = useState<Pipe[]>([]);
  const [queue, setQueue] = useState<Delivery[]>([]);
  const [activeTab, setActiveTab] = useState(initialTab);

  const pushPipe = useCallback((draft: PipeDraft): Pipe => {
    const pipe: Pipe = { ...draft, id: newId(), createdAt: Date.now() };
    // Newest first, evict oldest beyond the cap.
    setPipes((prev) => [pipe, ...prev].slice(0, MAX_PIPES));
    return pipe;
  }, []);

  const peekPipe = useCallback(
    (id: string) => {
      const hit = pipes.find((p) => p.id === id);
      // `??` not `||`: an empty string is legitimate content, not a miss.
      return hit?.content ?? null;
    },
    [pipes],
  );

  const removePipe = useCallback((id: string) => {
    setPipes((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const clearPipes = useCallback(() => {
    setPipes([]);
    setQueue([]);
  }, []);

  const sendToTool = useCallback(
    (toolId: string, draft: PipeDraft) => {
      const delivery: Delivery = {
        id: newId(),
        toolId,
        content: draft.content,
        contentType: draft.contentType,
        sourceName: draft.sourceName,
        createdAt: Date.now(),
      };
      // Queue, never overwrite: two sends in a row must both arrive.
      setQueue((prev) => [...prev, delivery]);
      // Keep a copy in the inbox so the payload is recoverable if the user
      // navigates away before the target tool picks it up, within this mounted session only.
      pushPipe(draft);
      setActiveTab(toolId);
    },
    [pushPipe],
  );

  const ackDelivery = useCallback((id: string) => {
    setQueue((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const value = useMemo<PipeContextValue>(
    () => ({
      pipes,
      pushPipe,
      peekPipe,
      removePipe,
      clearPipes,
      sendToTool,
      queue,
      ackDelivery,
      activeTab,
      setActiveTab,
    }),
    [
      pipes,
      pushPipe,
      peekPipe,
      removePipe,
      clearPipes,
      sendToTool,
      queue,
      ackDelivery,
      activeTab,
    ],
  );

  return <PipeContext.Provider value={value}>{children}</PipeContext.Provider>;
}

export function usePipe(): PipeContextValue {
  const ctx = useContext(PipeContext);
  if (!ctx) throw new Error("usePipe must be used within a PipeProvider");
  return ctx;
}

/**
 * Subscribe a tool to its deliveries.
 *
 * Safe under React StrictMode double-invocation: each delivery id is recorded
 * in a ref the moment it is handled, so a repeated effect run cannot apply the
 * same payload twice. The handler is held in a ref so callers may pass an
 * inline arrow without causing the effect to resubscribe every render.
 */
export function usePipeReceiver(
  toolId: string,
  onReceive: (delivery: Delivery) => void,
) {
  const { queue, ackDelivery } = usePipe();
  const handler = useRef(onReceive);
  handler.current = onReceive;
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const delivery of queue) {
      if (delivery.toolId !== toolId) continue;
      if (seen.current.has(delivery.id)) continue;
      seen.current.add(delivery.id);
      handler.current(delivery);
      ackDelivery(delivery.id);
    }
  }, [queue, toolId, ackDelivery]);
}
