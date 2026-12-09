/**
 * Runtime configuration. EXPO_PUBLIC_* variables are inlined at build time
 * (from .env locally, or the CI workflow's env for release builds).
 */
const DEFAULT_SERVER = "https://tutorconnect-backend-p8dk.onrender.com";

const stripTrailingSlash = (url: string) => url.replace(/\/+$/, "");

/** Backend origin, e.g. http://192.168.1.10:8000 (use your LAN IP, not localhost, on a phone). */
export const SERVER = stripTrailingSlash(process.env.EXPO_PUBLIC_SERVER_URL || DEFAULT_SERVER);

/** REST API base */
export const API_URL = `${SERVER}/api`;

/** WebSocket base: derived from SERVER unless set explicitly (http -> ws, https -> wss, + /ws). */
export const WS_URL = stripTrailingSlash(process.env.EXPO_PUBLIC_WEBSOCKET_URL || `${SERVER.replace(/^http/, "ws")}/ws`);

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/** STUN/TURN servers for the live session room. Same JSON format as the web app's VITE_ICE_SERVERS. */
export const ICE_SERVERS: IceServer[] = (() => {
  try {
    const parsed = JSON.parse(process.env.EXPO_PUBLIC_ICE_SERVERS || "null") as IceServer[] | null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch {
    /* fall through */
  }
  return [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
})();

/**
 * TEMPORARY demo switch (mirrors the web app): lets the tutor and student open the
 * room for any scheduled session without the tutor pressing "Start" first.
 */
export const DEMO_OPEN_ROOMS = process.env.EXPO_PUBLIC_DEMO_OPEN_ROOMS === "true";
