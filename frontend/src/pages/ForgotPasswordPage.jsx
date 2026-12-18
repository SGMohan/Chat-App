import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import assets from "../assets/assets";
import api, { getFriendlyErrorMessage } from "../lib/api";
import { ErrorBanner, Spinner } from "../components/LoadingUI";

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [sentToEmail, setSentToEmail] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const { data } = await api.post("/api/auth/forgot-password", {
        email: trimmedEmail,
      });

      if (data.success) {
        setSentToEmail(trimmedEmail);
        toast.success(data.message || "Reset link sent!");
      } else {
        setError(data.message || "Could not send reset link. Please try again.");
      }
    } catch (err) {
      setError(
        getFriendlyErrorMessage(
          err,
          "Could not send reset email. Please try again."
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
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm border-2 bg-white/8 text-white
      border-gray-500 p-6 flex flex-col gap-5 rounded-lg shadow-lg"
      >
        <h2 className="font-medium text-2xl flex justify-between items-center">
          Forgot Password
          <Link to="/login" aria-label="Back to login">
            <img src={assets.arrow_icon} alt="Back" className="w-5 cursor-pointer" />
          </Link>
        </h2>

        {sentToEmail ? (
          <div className="flex flex-col gap-4">
            <div className="bg-violet-500/15 border border-violet-400/35 rounded-md p-4 text-sm text-gray-200 leading-relaxed">
              <p className="font-medium text-white mb-1">Check your inbox</p>
              <p className="text-xs text-gray-300">
                If an account exists for{" "}
                <span className="text-violet-300 font-medium break-all">
                  {sentToEmail}
                </span>
                , we&rsquo;ve sent a password reset link. It expires in 15 minutes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSentToEmail("");
                setError(null);
              }}
              className="py-2.5 border border-gray-500 text-gray-200 hover:text-white hover:border-violet-400 rounded-md text-sm cursor-pointer transition-colors"
            >
              Send another link
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-300 leading-relaxed -mt-1">
              Enter your registered email address and we&rsquo;ll send you a link to
              reset your password.
            </p>

            {error && <ErrorBanner message={error} compact />}

            <input
              onChange={(e) => setEmail(e.target.value)}
              value={email}
              type="email"
              placeholder="Email Address"
              autoComplete="email"
              className="p-2 border border-gray-500 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="py-3 bg-linear-to-r from-purple-400 to-violet-600
            text-white rounded-md cursor-pointer disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {isSubmitting && <Spinner size="w-4 h-4" />}
              <span>{isSubmitting ? "Sending Link..." : "Send Reset Link"}</span>
            </button>
          </>
        )}

        <p className="text-sm text-gray-400 text-center">
          Remember your password?{" "}
          <Link to="/login" className="font-medium text-violet-400 hover:text-violet-300">
            Back to Login
          </Link>
        </p>
      </form>
    </div>
  );
};

export default ForgotPasswordPage;
