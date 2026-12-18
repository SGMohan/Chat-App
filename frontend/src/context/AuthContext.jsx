import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import { io } from "socket.io-client";
import api, {
  BACKEND_URL,
  UPLOAD_TIMEOUT_MS,
  dedupedGet,
  getFriendlyErrorMessage,
  isNetworkError,
  setAuthToken,
  withRetry,
} from "../lib/api";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [authUser, setAuthUser] = useState(null);
  const [onlineUser, setOnlineUser] = useState([]);
  const [socket, setSocket] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(() =>
    Boolean(localStorage.getItem("token"))
  );
  const [authError, setAuthError] = useState(null);

  const socketRef = useRef(null);

  const connectSocket = useCallback((userData) => {
    if (!userData?._id) return;
    if (socketRef.current?.connected) return;

    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    const newSocket = io(BACKEND_URL, {
      query: { userId: userData._id },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
      timeout: 10000,
      transports: ["websocket", "polling"],
    });

    newSocket.on("getOnlineUsers", (userIds) => {
      setOnlineUser(userIds);
    });

    socketRef.current = newSocket;
    setSocket(newSocket);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem("token");
    setAuthToken(null);
    setToken(null);
    setAuthUser(null);
    setOnlineUser([]);
    setAuthError(null);
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setSocket(null);
  }, []);

  // Check if user is authenticated and if so, set the user data and connect the socket
  const checkAuth = useCallback(async () => {
    const activeToken = localStorage.getItem("token");
    if (!activeToken) {
      setIsCheckingAuth(false);
      setAuthError(null);
      return;
    }

    setAuthToken(activeToken);
    setIsCheckingAuth(true);
    setAuthError(null);

    try {
      const { data } = await withRetry(() => dedupedGet("/api/auth/check-auth"), {
        retries: 1,
        delayMs: 600,
      });
      if (data.success) {
        setAuthUser(data.data);
        connectSocket(data.data);
      } else {
        clearSession();
      }
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 || status === 403 || status === 404) {
        clearSession();
      } else {
        // Preserve token on transient/offline failures so user can retry without re-logging in
        setAuthError(
          getFriendlyErrorMessage(error, "Could not verify your session.")
        );
      }
    } finally {
      setIsCheckingAuth(false);
    }
  }, [connectSocket, clearSession]);

  // Login or Signup
  const login = useCallback(
    async (state, credentials) => {
      try {
        const { data } = await api.post(`/api/auth/${state}`, credentials);
        if (data.success) {
          setAuthToken(data.token);
          localStorage.setItem("token", data.token);
          setToken(data.token);
          setAuthUser(data.data);
          setAuthError(null);
          connectSocket(data.data);
          toast.success(data.message);
          return { success: true };
        }
        const message = data.message || "Authentication failed";
        toast.error(message);
        return { success: false, error: message };
      } catch (error) {
        const message =
          error.response?.status === 409
            ? "Email already registered. Please login."
            : getFriendlyErrorMessage(error, "Authentication failed. Please try again.");
        toast.error(message);
        return { success: false, error: message };
      }
    },
    [connectSocket]
  );

  // Logout
  const logout = useCallback(() => {
    clearSession();
    toast.success("Logged out successfully");
  }, [clearSession]);

  // Update profile
  const updateProfile = useCallback(async (body) => {
    try {
      const { data } = await api.put("/api/auth/update-profile", body, {
        timeout: body?.profilePic ? UPLOAD_TIMEOUT_MS : undefined,
      });
      if (data.success) {
        setAuthUser(data.data);
        toast.success("Profile updated successfully");
        return { success: true };
      }
      const message = data.message || "Could not update profile";
      toast.error(message);
      return { success: false, error: message };
    } catch (error) {
      const message = getFriendlyErrorMessage(
        error,
        isNetworkError(error)
          ? "Network error while saving profile. Please retry."
          : "Could not update profile."
      );
      toast.error(message);
      return { success: false, error: message };
    }
  }, []);

  // Run initial auth verification once per token change
  useEffect(() => {
    if (token) {
      setAuthToken(token);
      if (!authUser) {
        checkAuth();
      } else {
        setIsCheckingAuth(false);
      }
    } else {
      setIsCheckingAuth(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Automatically recover session check when connection returns
  useEffect(() => {
    const handleOnline = () => {
      if (token && !authUser) {
        checkAuth();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [token, authUser, checkAuth]);

  // Disconnect socket cleanly on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  const value = useMemo(
    () => ({
      axios: api,
      authUser,
      onlineUser,
      socket,
      isCheckingAuth,
      authError,
      retryCheckAuth: checkAuth,
      login,
      logout,
      updateProfile,
    }),
    [
      authUser,
      onlineUser,
      socket,
      isCheckingAuth,
      authError,
      checkAuth,
      login,
      logout,
      updateProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};