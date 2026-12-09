/**
 * Manages Server-Sent Events (SSE) streams for:
 * 1. Per-user real-time notifications
 * 2. Live AI Detective Command Center agent executions
 * 3. Unified campus real-time event bus (matches, items, recoveries, analytics, handover chat)
 */
const userClients = new Map(); // userId -> Set<res>
const agentStreamClients = new Set(); // Set<res>
const globalRealtimeClients = new Set(); // Set<res>

export function registerNotificationClient(userId, res) {
  if (!userClients.has(userId)) {
    userClients.set(userId, new Set());
  }
  userClients.get(userId).add(res);

  res.on('close', () => {
    const set = userClients.get(userId);
    if (set) {
      set.delete(res);
      if (set.size === 0) userClients.delete(userId);
    }
  });
}

export function registerAgentStreamClient(res) {
  agentStreamClients.add(res);
  res.on('close', () => {
    agentStreamClients.delete(res);
  });
}

export function registerGlobalRealtimeClient(res) {
  globalRealtimeClients.add(res);
  res.on('close', () => {
    globalRealtimeClients.delete(res);
  });
}

export function getRealtimeClientCount() {
  return globalRealtimeClients.size + agentStreamClients.size;
}

export function pushNotificationToUser(userId, notification) {
  const clients = userClients.get(userId);
  if (!clients) return;
  const payload = `event: notification\ndata: ${JSON.stringify(notification)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

export function broadcastAgentEvent(eventType, data) {
  const payload = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of agentStreamClients) {
    try {
      res.write(payload);
    } catch {
      agentStreamClients.delete(res);
    }
  }
  broadcastRealtimeEvent(eventType, data);
}

export function broadcastRealtimeEvent(eventType, data) {
  const payload = `event: ${eventType}\ndata: ${JSON.stringify({
    type: eventType,
    timestamp: new Date().toISOString(),
    data,
  })}\n\n`;
  for (const res of globalRealtimeClients) {
    try {
      res.write(payload);
    } catch {
      globalRealtimeClients.delete(res);
    }
  }
}
