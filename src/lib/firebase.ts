import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onIdTokenChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import axios, { type InternalAxiosRequestConfig } from 'axios';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = () => signOut(auth);

export const api = axios.create({
  baseURL: '/api',
});

let cachedToken: { uid: string; token: string; expiresAtMs: number } | null = null;
let inflightTokenPromise: Promise<string> | null = null;

function decodeJwtExpiryMs(token: string): number {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return Date.now() + 5 * 60 * 1000;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof json.exp === 'number') {
      return json.exp * 1000;
    }
  } catch {
    // ignore malformed JWT payload
  }
  return Date.now() + 5 * 60 * 1000;
}

onIdTokenChanged(auth, (user) => {
  if (!user) {
    cachedToken = null;
  } else if (cachedToken && cachedToken.uid !== user.uid) {
    cachedToken = null;
  }
});

function isFirebaseNetworkError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code ?? '';
  const msg = (err as { message?: string }).message ?? '';
  return code === 'auth/network-request-failed' || msg.includes('auth/network-request-failed');
}

async function fetchFreshIdToken(user: User, forceRefresh = false): Promise<string> {
  // Reuse non-expiring cached token unless forced
  if (
    !forceRefresh &&
    cachedToken &&
    cachedToken.uid === user.uid &&
    cachedToken.expiresAtMs - Date.now() > 90_000
  ) {
    return cachedToken.token;
  }

  try {
    const token = await user.getIdToken(forceRefresh);
    cachedToken = {
      uid: user.uid,
      token,
      expiresAtMs: decodeJwtExpiryMs(token),
    };
    return token;
  } catch (err) {
    if (!isFirebaseNetworkError(err)) {
      throw err;
    }

    // Retry Firebase SDK once after short backoff for transient client hiccups
    await new Promise((r) => setTimeout(r, 250));
    try {
      const retryToken = await user.getIdToken(forceRefresh);
      cachedToken = {
        uid: user.uid,
        token: retryToken,
        expiresAtMs: decodeJwtExpiryMs(retryToken),
      };
      return retryToken;
    } catch (retryErr) {
      if (!isFirebaseNetworkError(retryErr) || !user.refreshToken) {
        throw retryErr;
      }

      // Proxy refresh via same-origin server if browser cannot reach securetoken.googleapis.com
      try {
        const { data } = await axios.post<{ idToken: string; expiresIn: number }>(
          '/api/auth/refresh',
          { refreshToken: user.refreshToken },
          { timeout: 10_000 },
        );

        if (!data?.idToken) {
          throw retryErr;
        }

        cachedToken = {
          uid: user.uid,
          token: data.idToken,
          expiresAtMs: Date.now() + Math.max(300, Number(data.expiresIn || 3600)) * 1000,
        };
        return data.idToken;
      } catch (proxyErr) {
        const status = (proxyErr as { response?: { status?: number } })?.response?.status;
        if (status === 400 || status === 401 || status === 403) {
          cachedToken = null;
          await signOut(auth).catch(() => {});
        }
        throw retryErr;
      }
    }
  }
}

async function getValidIdToken(user: User, forceRefresh = false): Promise<string> {
  if (!forceRefresh && inflightTokenPromise) {
    return inflightTokenPromise;
  }
  const promise = fetchFreshIdToken(user, forceRefresh).finally(() => {
    if (inflightTokenPromise === promise) {
      inflightTokenPromise = null;
    }
  });
  inflightTokenPromise = promise;
  return promise;
}

api.interceptors.request.use(async (config) => {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await getValidIdToken(user, false);
  config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalConfig = error?.config as
      | (InternalAxiosRequestConfig & { _authRetried?: boolean })
      | undefined;

    if (
      error?.response?.status === 401 &&
      originalConfig &&
      !originalConfig._authRetried &&
      auth.currentUser
    ) {
      originalConfig._authRetried = true;
      cachedToken = null;
      const freshToken = await getValidIdToken(auth.currentUser, true);
      originalConfig.headers.Authorization = `Bearer ${freshToken}`;
      return api.request(originalConfig);
    }
    return Promise.reject(error);
  },
);
