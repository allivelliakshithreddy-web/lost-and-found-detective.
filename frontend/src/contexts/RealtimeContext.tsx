import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export type RealtimeEventType =
  | 'agent_execution'
  | 'item_reported'
  | 'match_updated'
  | 'recovery_updated'
  | 'stats_updated'
  | 'handover_message';

export interface RealtimeEventPayload {
  type: RealtimeEventType;
  timestamp: string;
  data: Record<string, unknown>;
}

type Listener = (payload: RealtimeEventPayload) => void;

interface RealtimeContextValue {
  connected: boolean;
  liveFeed: RealtimeEventPayload[];
  subscribe: (events: RealtimeEventType[], cb: Listener) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

const TRACKED_EVENTS: RealtimeEventType[] = [
  'agent_execution',
  'item_reported',
  'match_updated',
  'recovery_updated',
  'stats_updated',
  'handover_message',
];

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [liveFeed, setLiveFeed] = useState<RealtimeEventPayload[]>([]);
  const listenersRef = useRef<Map<RealtimeEventType, Set<Listener>>>(new Map());

  const subscribe = useCallback((events: RealtimeEventType[], cb: Listener) => {
    for (const ev of events) {
      if (!listenersRef.current.has(ev)) {
        listenersRef.current.set(ev, new Set());
      }
      listenersRef.current.get(ev)!.add(cb);
    }
    return () => {
      for (const ev of events) {
        listenersRef.current.get(ev)?.delete(cb);
      }
    };
  }, []);

  useEffect(() => {
    const es = new EventSource('/api/realtime/stream');

    es.addEventListener('connected', () => {
      setConnected(true);
    });

    const handleEvent = (evType: RealtimeEventType) => (event: Event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as RealtimeEventPayload;
        const payload: RealtimeEventPayload = parsed.type
          ? parsed
          : { type: evType, timestamp: new Date().toISOString(), data: parsed as unknown as Record<string, unknown> };

        if (evType !== 'stats_updated') {
          setLiveFeed((prev) => [payload, ...prev].slice(0, 25));
        }

        const cbs = listenersRef.current.get(evType);
        if (cbs) {
          for (const cb of cbs) cb(payload);
        }
      } catch {
        // ignore malformed payload
      }
    };

    for (const evType of TRACKED_EVENTS) {
      es.addEventListener(evType, handleEvent(evType));
    }

    es.onerror = () => {
      setConnected(false);
    };

    return () => {
      es.close();
    };
  }, []);

  return (
    <RealtimeContext.Provider value={{ connected, liveFeed, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider');
  return ctx;
}
