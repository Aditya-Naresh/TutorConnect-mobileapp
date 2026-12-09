import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import type { Me } from "@/lib/types";

// Tokens live in the OS keychain/keystore; the (non-secret, larger) user profile in AsyncStorage.
const ACCESS = "tc_access";
const REFRESH = "tc_refresh";
const USER = "tc_user";

interface AuthState {
  hydrated: boolean;
  access: string | null;
  refresh: string | null;
  user: Me | null;
  hydrate: () => Promise<void>;
  setSession: (session: { access: string; refresh: string; user: Me }) => void;
  setTokens: (tokens: { access: string; refresh: string }) => void;
  setUser: (user: Me) => void;
  clear: () => void;
}

const saveTokens = (access: string | null, refresh: string | null) => {
  if (access) SecureStore.setItemAsync(ACCESS, access);
  else SecureStore.deleteItemAsync(ACCESS);
  if (refresh) SecureStore.setItemAsync(REFRESH, refresh);
  else SecureStore.deleteItemAsync(REFRESH);
};

export const useAuth = create<AuthState>()((set) => ({
  hydrated: false,
  access: null,
  refresh: null,
  user: null,
  hydrate: async () => {
    try {
      const [access, refresh, user] = await Promise.all([
        SecureStore.getItemAsync(ACCESS),
        SecureStore.getItemAsync(REFRESH),
        AsyncStorage.getItem(USER),
      ]);
      set({ access, refresh, user: user ? (JSON.parse(user) as Me) : null, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
  setSession: ({ access, refresh, user }) => {
    saveTokens(access, refresh);
    AsyncStorage.setItem(USER, JSON.stringify(user));
    set({ access, refresh, user });
  },
  setTokens: ({ access, refresh }) => {
    saveTokens(access, refresh);
    set({ access, refresh });
  },
  setUser: (user) => {
    AsyncStorage.setItem(USER, JSON.stringify(user));
    set({ user });
  },
  clear: () => {
    saveTokens(null, null);
    AsyncStorage.removeItem(USER);
    set({ access: null, refresh: null, user: null });
  },
}));

/** The signed-in user. Only call inside the authenticated (app) group. */
export function useMe() {
  const user = useAuth((s) => s.user);
  if (!user) throw new Error("useMe() used outside an authenticated route");
  return user;
}
