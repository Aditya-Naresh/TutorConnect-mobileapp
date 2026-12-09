import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/store/auth";
import { getFreshAccessToken } from "./api";
import { WS_URL } from "./env";

type Status = "connecting" | "open" | "closed";

interface Options<T> {
  enabled?: boolean;
  onMessage?: (data: T) => void;
  onOpen?: (socket: WebSocket) => void;
}

/**
 * Authenticated websocket with automatic reconnect (exponential backoff).
 * If the server rejects the token (close code 4401) it refreshes it first.
 */
export function useSocket<T = unknown>(path: string | null, { enabled = true, onMessage, onOpen }: Options<T> = {}) {
  const [status, setStatus] = useState<Status>("closed");
  const socketRef = useRef<WebSocket | null>(null);
  const handlers = useRef({ onMessage, onOpen });

  useEffect(() => {
    handlers.current = { onMessage, onOpen };
  });

  useEffect(() => {
    if (!path || !enabled) return;
    let stopped = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = (token: string | null) => {
      if (stopped || !token) return;
      setStatus("connecting");
      const ws = new WebSocket(`${WS_URL}${path}?token=${encodeURIComponent(token)}`);
      socketRef.current = ws;
      ws.onopen = () => {
        attempt = 0;
        setStatus("open");
        handlers.current.onOpen?.(ws);
      };
      ws.onmessage = (event) => {
        try {
          handlers.current.onMessage?.(JSON.parse(event.data) as T);
        } catch {
          /* ignore malformed frames */
        }
      };
      ws.onclose = (event) => {
        setStatus("closed");
        if (stopped || event.code === 4403 || event.code === 4400) return; // forbidden: don't retry
        attempt += 1;
        const delay = Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5));
        timer = setTimeout(async () => {
          const next = event.code === 4401 ? await getFreshAccessToken() : useAuth.getState().access;
          connect(next);
        }, delay);
      };
    };

    connect(useAuth.getState().access);
    return () => {
      stopped = true;
      clearTimeout(timer);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [path, enabled]);

  const send = (data: unknown) => {
    const ws = socketRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
      return true;
    }
    return false;
  };

  return { status, send, socket: socketRef };
}
