import { Suspense, lazy, useContext } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthContext } from "./context/AuthContext";
import {
  AppLoader,
  ErrorBoundary,
  NetworkStatusBanner,
} from "./components/LoadingUI";
import { useNetworkStatus } from "./hooks/useNetworkStatus";
import { useDelayedLoading } from "./hooks/useDelayedLoading";

// Route-level code splitting for faster initial load
const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));

const App = () => {
  const { authUser, isCheckingAuth, authError, retryCheckAuth } =
    useContext(AuthContext);
  const { isOnline, wasOffline, isSlow } = useNetworkStatus();
  const { isSlow: isSlowAuth } = useDelayedLoading(isCheckingAuth, {
    delayMs: 0,
    slowMs: 4000,
  });

  return (
    <ErrorBoundary>
      <div className="bg-[url('/src/assets/bgImage.svg')] bg-contain min-h-screen">
        <Toaster
          toastOptions={{
            duration: 3500,
            style: {
              background: "#282142",
              color: "#fff",
              border: "1px solid rgba(156, 163, 175, 0.35)",
              fontSize: "13px",
            },
          }}
        />
        <NetworkStatusBanner
          isOnline={isOnline}
          wasOffline={wasOffline}
          isSlow={isSlow}
        />

        {isCheckingAuth || (authError && !authUser) ? (
          <AppLoader
            message="Connecting to QuickChat..."
            isSlow={isSlowAuth}
            error={authError}
            onRetry={retryCheckAuth}
          />
        ) : (
          <Suspense fallback={<AppLoader message="Loading screen..." />}>
            <Routes>
              <Route
                path="/"
                element={authUser ? <HomePage /> : <Navigate to="/login" replace />}
              />
              <Route
                path="/login"
                element={!authUser ? <LoginPage /> : <Navigate to="/" replace />}
              />
              <Route
                path="/forgot-password"
                element={!authUser ? <ForgotPasswordPage /> : <Navigate to="/" replace />}
              />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route
                path="/profile"
                element={authUser ? <ProfilePage /> : <Navigate to="/login" replace />}
              />
              <Route
                path="*"
                element={<Navigate to={authUser ? "/" : "/login"} replace />}
              />
            </Routes>
          </Suspense>
        )}
      </div>
    </ErrorBoundary>
  );
};

export default App;