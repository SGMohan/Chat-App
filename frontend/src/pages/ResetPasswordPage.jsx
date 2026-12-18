import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import assets from "../assets/assets";
import api, { getFriendlyErrorMessage, isNetworkError } from "../lib/api";
import PasswordEyeIcon from "../components/PasswordEyeIcon";
import { ErrorBanner, Spinner } from "../components/LoadingUI";

const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // "checking" | "valid" | "invalid" | "network-error" | "success"
  const [status, setStatus] = useState("checking");
  const [statusMessage, setStatusMessage] = useState("");
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const verifyToken = useCallback(async () => {
    if (!token || !email) {
      setStatus("invalid");
      setStatusMessage("Missing password reset token or email address.");
      return;
    }

    setStatus("checking");
    setStatusMessage("");

    try {
      const { data } = await api.get(
        `/api/auth/validate-reset-token/${encodeURIComponent(token)}`,
        { params: { email } }
      );
      if (data.valid) {
        setStatus("valid");
      } else {
        setStatus("invalid");
        setStatusMessage(
          data.message || "This password reset link is invalid or has expired."
        );
      }
    } catch (err) {
      if (isNetworkError(err)) {
        setStatus("network-error");
        setStatusMessage(
          getFriendlyErrorMessage(err, "Unable to verify reset link right now.")
        );
      } else {
        setStatus("invalid");
        setStatusMessage(
          err.response?.data?.message ||
            "This password reset link is invalid or has expired."
        );
      }
    }
  }, [token, email]);

  useEffect(() => {
    verifyToken();
  }, [verifyToken]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    setFormError(null);

    if (newPassword.length < 6) {
      setFormError("Password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await api.post("/api/auth/reset-password", {
        email,
        resetToken: token,
        newPassword,
      });

      if (data.success) {
        setStatus("success");
        toast.success(data.message || "Password reset successfully!");
      } else {
        setFormError(data.message || "Could not reset password. Please retry.");
      }
    } catch (err) {
      setFormError(
        getFriendlyErrorMessage(
          err,
          "Could not reset password. Please try again."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-cover bg-center flex items-center
    justify-center gap-8 sm:justify-evenly max-sm:flex-col backdrop-blur-2xl px-4"
    >
      {/* ------ left side ------ */}
      <img src={assets.logo_big} alt="QuickChat" className="w-[min(30vw,250px)]" />

      {/* ------ right side ------ */}
      <div
        className="w-full max-w-sm border-2 bg-white/8 text-white
      border-gray-500 p-6 flex flex-col gap-5 rounded-lg shadow-lg"
      >
        <h2 className="font-medium text-2xl flex justify-between items-center">
          Reset Password
          <Link to="/login" aria-label="Back to login">
            <img src={assets.arrow_icon} alt="Back" className="w-5 cursor-pointer" />
          </Link>
        </h2>

        {status === "checking" && (
          <div className="py-8 flex flex-col items-center gap-3 text-gray-300">
            <Spinner size="w-7 h-7" />
            <p className="text-sm">Verifying reset link...</p>
          </div>
        )}

        {status === "network-error" && (
          <div className="flex flex-col gap-4">
            <ErrorBanner message={statusMessage} onRetry={verifyToken} compact />
            <p className="text-xs text-gray-400 text-center">
              Please check your connection and try again.
            </p>
          </div>
        )}

        {status === "invalid" && (
          <div className="flex flex-col gap-4">
            <div className="bg-red-500/15 border border-red-400/35 rounded-md p-4 text-sm text-red-100 leading-relaxed">
              <p className="font-medium text-white mb-1">Link unavailable</p>
              <p className="text-xs text-red-100/90">{statusMessage}</p>
            </div>
            <Link
              to="/forgot-password"
              className="py-3 bg-linear-to-r from-purple-400 to-violet-600
              text-white rounded-md text-center text-sm font-medium"
            >
              Request New Reset Link
            </Link>
          </div>
        )}

        {status === "success" && (
          <div className="flex flex-col gap-4">
            <div className="bg-emerald-500/15 border border-emerald-400/35 rounded-md p-4 text-sm text-emerald-100 leading-relaxed">
              <p className="font-medium text-white mb-1">Password updated</p>
              <p className="text-xs text-emerald-100/90">
                Your QuickChat password has been reset successfully. You can now
                log in with your new password.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/login", { replace: true })}
              className="py-3 bg-linear-to-r from-purple-400 to-violet-600
              text-white rounded-md cursor-pointer text-sm font-medium"
            >
              Continue to Login
            </button>
          </div>
        )}

        {status === "valid" && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <p className="text-xs text-gray-300 leading-relaxed -mt-1">
              Create a new password for{" "}
              <span className="text-violet-300 font-medium break-all">
                {email}
              </span>
              .
            </p>

            {formError && <ErrorBanner message={formError} compact />}

            <div className="relative">
              <input
                onChange={(e) => setNewPassword(e.target.value)}
                value={newPassword}
                type={showNewPassword ? "text" : "password"}
                placeholder="New Password"
                autoComplete="new-password"
                minLength={6}
                className="w-full p-2 pr-10 border border-gray-500 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-white cursor-pointer"
              >
                <PasswordEyeIcon isOpen={showNewPassword} className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <input
                onChange={(e) => setConfirmPassword(e.target.value)}
                value={confirmPassword}
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm New Password"
                autoComplete="new-password"
                minLength={6}
                className="w-full p-2 pr-10 border border-gray-500 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-white cursor-pointer"
              >
                <PasswordEyeIcon isOpen={showConfirmPassword} className="w-5 h-5" />
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="py-3 bg-linear-to-r from-purple-400 to-violet-600
              text-white rounded-md cursor-pointer disabled:opacity-70 flex items-center justify-center gap-2 mt-1"
            >
              {isSubmitting && <Spinner size="w-4 h-4" />}
              <span>{isSubmitting ? "Resetting..." : "Reset Password"}</span>
            </button>
          </form>
        )}

        {status !== "success" && (
          <p className="text-sm text-gray-400 text-center">
            <Link to="/login" className="font-medium text-violet-400 hover:text-violet-300">
              Back to Login
            </Link>
          </p>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordPage;
