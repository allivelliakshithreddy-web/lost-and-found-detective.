import { useEffect } from 'react';
import { RealtimeEventType, useRealtime } from '../contexts/RealtimeContext';

/**
 * Reusable hook that re-runs a data loader whenever any specified
 * real-time SSE event arrives from the backend.
 */
export function useRealtimeRefresh(events: RealtimeEventType[], onRefresh: () => void) {
  const { subscribe } = useRealtime();

  useEffect(() => {
    return subscribe(events, () => {
      onRefresh();
    });
  }, [subscribe, events, onRefresh]);
}
