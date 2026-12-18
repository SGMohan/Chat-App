import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import assets from "../assets/assets";
import { AuthContext } from "../context/AuthContext";
import PasswordEyeIcon from "../components/PasswordEyeIcon";
import { Spinner } from "../components/LoadingUI";

const LoginPage = () => {
  const [currentState, setCurrentState] = useState("Sign up");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [bio, setBio] = useState("");
  const [isDataSubmitted, setIsDataSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useContext(AuthContext);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (currentState === "Sign up" && !isDataSubmitted) {
      setIsDataSubmitted(true);
      return;
    }

    setIsSubmitting(true);
    try {
      await login(currentState === "Sign up" ? "signup" : "login", {
        fullName,
        email,
        password,
        bio,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-cover bg-center flex items-center
    justify-center gap-8 sm:justify-evenly max-sm:flex-col backdrop-blur-2xl"
    >
      {/* ------ left side ------ */}
      <img src={assets.logo_big} alt="QuickChat" className="w-[min(30vw,250px)]" />
      {/* ------ right side ------ */}

      <form
        onSubmit={onSubmitHandler}
        className="border-2 bg-white/8 text-white 
      border-gray-500 p-6 flex flex-col gap-6 rounded-lg shadow-lg"
      >
        <h2 className="font-medium text-2xl flex justify-between items-center">
          {currentState}
          {isDataSubmitted && (
            <img
              onClick={() => setIsDataSubmitted(false)}
              src={assets.arrow_icon}
              alt="Back"
              className="w-5 cursor-pointer"
            />
          )}
        </h2>

        {currentState === "Sign up" && !isDataSubmitted && (
          <input
            onChange={(e) => setFullName(e.target.value)}
            value={fullName}
            type="text"
            placeholder="Full Name"
            autoComplete="name"
            className="p-2 border border-gray-500 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />
        )}

        {!isDataSubmitted && (
          <>
            <input
              onChange={(e) => setEmail(e.target.value)}
              value={email}
              type="email"
              placeholder="Email Address"
              autoComplete="email"
              className="p-2 border border-gray-500 rounded-md focus:outline-none
            focus:ring-2 focus:ring-indigo-500"
              required
            />
            <div className="relative">
              <input
                onChange={(e) => setPassword(e.target.value)}
                value={password}
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                autoComplete={
                  currentState === "Sign up" ? "new-password" : "current-password"
                }
                className="w-full p-2 pr-10 border border-gray-500 rounded-md focus:outline-none
              focus:ring-2 focus:ring-indigo-500"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-white cursor-pointer"
              >
                <PasswordEyeIcon isOpen={showPassword} className="w-5 h-5" />
              </button>
            </div>
            {currentState === "Login" && (
              <div className="flex justify-end -mt-4">
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-violet-400 hover:text-violet-300"
                >
                  Forgot password?
                </Link>
              </div>
            )}
          </>
        )}
        {currentState === "Sign up" && isDataSubmitted && (
          <textarea
            rows={4}
            onChange={(e) => setBio(e.target.value)}
            value={bio}
            placeholder="provide a short bio..."
            className="p-2 border border-gray-500 rounded-md focus:outline-none
            focus:ring-2 focus:ring-indigo-500"
            required
          ></textarea>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="py-3 bg-linear-to-r from-purple-400 to-violet-600 
        text-white rounded-md cursor-pointer disabled:opacity-70 flex items-center justify-center gap-2"
        >
          {isSubmitting && <Spinner size="w-4 h-4" />}
          <span>
            {isSubmitting
              ? currentState === "Sign up"
                ? "Creating Account..."
                : "Logging in..."
              : currentState === "Sign up"
                ? "Create Account"
                : "Login Now"}
          </span>
        </button>

        <div className="flex items-center gap-2 text-sm text-gray-500">
          <input type="checkbox" />
          <p>Agree to the terms of use & privacy policy</p>
        </div>

        <div className="flex flex-col gap-2">
          {currentState === "Sign up" ? (
            <p className="text-sm text-gray-600">
              Already have an account?{" "}
              <span
                onClick={() => {
                  setCurrentState("Login");
                  setIsDataSubmitted(false);
                  setShowPassword(false);
                }}
                className="font-medium text-violet-500 cursor-pointer"
              >
                Login here
              </span>
            </p>
          ) : (
            <p className="text-sm text-gray-600">
              Create an account?{" "}
              <span
                onClick={() => {
                  setCurrentState("Sign up");
                  setIsDataSubmitted(false);
                  setShowPassword(false);
                }}
                className="font-medium text-violet-500 cursor-pointer"
              >
                Click here
              </span>
            </p>
          )}
        </div>
      </form>
    </div>
  );
};

export default LoginPage;
