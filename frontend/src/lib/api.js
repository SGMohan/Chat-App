import axios from "axios";

export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

export const DEFAULT_TIMEOUT_MS = 15000;
export const UPLOAD_TIMEOUT_MS = 35000;
export const SLOW_REQUEST_THRESHOLD_MS = 3000;

const api = axios.create({
  baseURL: BACKEND_URL,
  timeout: DEFAULT_TIMEOUT_MS,
  headers: {
    "Content-Type": "application/json",
  },
});

// Track active slow-request listeners so UI can show subtle slow-network indicators
let activeSlowRequests = 0;
const slowListeners = new Set();

function notifySlowListeners() {
  const isSlow = activeSlowRequests > 0;
  slowListeners.forEach((cb) => cb(isSlow));
}

export function subscribeSlowNetwork(listener) {
  slowListeners.add(listener);
  listener(activeSlowRequests > 0);
  return () => slowListeners.delete(listener);
}

api.interceptors.request.use((config) => {
  const timer = setTimeout(() => {
    config._markedSlow = true;
    activeSlowRequests += 1;
    notifySlowListeners();
  }, SLOW_REQUEST_THRESHOLD_MS);

  config._slowTimer = timer;
  return config;
});

function clearSlowTimer(config) {
  if (!config) return;
  if (config._slowTimer) {
    clearTimeout(config._slowTimer);
    config._slowTimer = null;
  }
  if (config._markedSlow) {
    config._markedSlow = false;
    activeSlowRequests = Math.max(0, activeSlowRequests - 1);
    notifySlowListeners();
  }
}

api.interceptors.response.use(
  (response) => {
    clearSlowTimer(response.config);
    return response;
  },
  (error) => {
    clearSlowTimer(error?.config);
    return Promise.reject(error);
  }
);

// In-flight GET request deduplication map
const inflightGets = new Map();

function buildGetKey(url, config) {
  const paramsKey = config?.params ? JSON.stringify(config.params) : "";
  return `${url}?${paramsKey}`;
}

export function dedupedGet(url, config = {}) {
  const key = buildGetKey(url, config);
  if (inflightGets.has(key)) {
    return inflightGets.get(key);
  }

  const request = api.get(url, config).finally(() => {
    inflightGets.delete(key);
  });

  inflightGets.set(key, request);
  return request;
}

export function isNetworkError(error) {
  if (!error) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (axios.isCancel(error)) return false;
  return !error.response || error.code === "ECONNABORTED" || error.code === "ERR_NETWORK";
}

export function isRetryableError(error) {
  if (!error || axios.isCancel(error)) return false;
  if (isNetworkError(error)) return true;
  const status = error.response?.status;
  return status === 502 || status === 503 || status === 504 || status === 429;
}

export async function withRetry(fn, { retries = 2, delayMs = 700 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === retries || !isRetryableError(error)) {
        throw error;
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw error;
      }
      const wait = delayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  throw lastError;
}

export function getFriendlyErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "You appear to be offline. Check your internet connection.";
  }
  if (error?.code === "ECONNABORTED") {
    return "Request timed out due to a slow connection. Please retry.";
  }
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.code === "ERR_NETWORK" || !error?.response) {
    return "Unable to reach the server. Please check your connection and retry.";
  }
  return error?.message || fallback;
}

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
  }
}

export default api;
