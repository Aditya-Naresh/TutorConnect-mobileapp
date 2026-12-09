import axios, { AxiosError, type AxiosRequestConfig } from "axios";
import { useAuth } from "@/store/auth";
import { API_URL } from "./env";
import type { ApiErrorBody } from "./types";

export const http = axios.create({ baseURL: API_URL, timeout: 30_000 });


http.interceptors.request.use((config) => {
  const token = useAuth.getState().access;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---------------------------------------------------------------- token refresh
// Access tokens are short-lived. On a 401 we refresh once (sharing one in-flight
// request between concurrent callers) and replay the original request.

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const { refresh, setTokens, clear } = useAuth.getState();
  if (!refresh) return null;
  try {
    const { data } = await axios.post<{ access: string; refresh: string }>(`${API_URL}/accounts/token/refresh/`, { refresh });
    setTokens(data);
    return data.access;
  } catch {
    clear();
    return null;
  }
}

export function getFreshAccessToken() {
  refreshing ??= refreshAccessToken().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isAuthCall = original?.url?.includes("/accounts/login") || original?.url?.includes("/token/refresh");
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      const token = await getFreshAccessToken();
      if (token) {
        original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
        return http(original);
      }
    }
    return Promise.reject(error);
  },
);

// ---------------------------------------------------------------- errors

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(message: string, status: number, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as Partial<ApiErrorBody> | undefined;
    if (!error.response) return new ApiError("Can't reach the server. Check your connection.", 0);
    return new ApiError(
      body?.detail || `Request failed (${error.response.status})`,
      error.response.status,
      body?.errors ?? {},
    );
  }
  return new ApiError(error instanceof Error ? error.message : "Something went wrong", 0);
}

export function errorMessage(error: unknown) {
  return toApiError(error).message;
}

// ---------------------------------------------------------------- helpers

type Params = Record<string, string | number | boolean | null | undefined>;

function cleanParams(params?: Params) {
  if (!params) return undefined;
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
}

async function call<T>(promise: Promise<{ data: T }>): Promise<T> {
  try {
    return (await promise).data;
  } catch (error) {
    throw toApiError(error);
  }
}

export const api = {
  get: <T>(url: string, params?: Params) => call<T>(http.get(url, { params: cleanParams(params) })),
  post: <T>(url: string, body?: unknown) => call<T>(http.post(url, body)),
  patch: <T>(url: string, body?: unknown) => call<T>(http.patch(url, body)),
  delete: (url: string) => call<void>(http.delete(url)),
};

/** A file picked on the device (document or image picker), ready for multipart upload. */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType?: string | null;
}

export const isPickedFile = (v: unknown): v is PickedFile =>
  typeof v === "object" && v !== null && "uri" in v && "name" in v;

/** Build multipart form data, skipping undefined/null and expanding arrays. */
export function toFormData(values: Record<string, unknown>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) value.forEach((v) => form.append(key, String(v)));
    else if (isPickedFile(value))
      // React Native's FormData accepts { uri, name, type } objects for files.
      form.append(key, { uri: value.uri, name: value.name, type: value.mimeType || "application/octet-stream" } as unknown as Blob);
    else form.append(key, String(value));
  }
  return form;
}
