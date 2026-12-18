import { useEffect, useState } from "react";

/**
 * Prevents loader flickering for fast requests (< delayMs)
 * and surfaces a slow-loading hint if loading exceeds slowMs.
 */
export function useDelayedLoading(isLoading, { delayMs = 180, slowMs = 4000 } = {}) {
  const [activeState, setActiveState] = useState({ token: 0, phase: "idle" });
  const [token] = useState(() => Math.random());

  useEffect(() => {
    if (!isLoading) return;

    const loaderTimer = setTimeout(() => {
      setActiveState({ token, phase: "loading" });
    }, delayMs);

    const slowTimer = setTimeout(() => {
      setActiveState({ token, phase: "slow" });
    }, slowMs);

    return () => {
      clearTimeout(loaderTimer);
      clearTimeout(slowTimer);
    };
  }, [isLoading, delayMs, slowMs, token]);

  const isCurrent = isLoading && activeState.token === token;
  return {
    showLoader: isCurrent && (activeState.phase === "loading" || activeState.phase === "slow"),
    isSlow: isCurrent && activeState.phase === "slow",
  };
}
