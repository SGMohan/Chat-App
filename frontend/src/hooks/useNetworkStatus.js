import { useEffect, useState } from "react";
import { subscribeSlowNetwork } from "../lib/api";

function readConnectionInfo() {
  const conn =
    typeof navigator !== "undefined"
      ? navigator.connection || navigator.mozConnection || navigator.webkitConnection
      : null;

  if (!conn) {
    return { effectiveType: null, saveData: false, isSlowConnection: false };
  }

  const effectiveType = conn.effectiveType || null;
  const isSlowConnection =
    Boolean(conn.saveData) ||
    effectiveType === "slow-2g" ||
    effectiveType === "2g" ||
    (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 0.7);

  return {
    effectiveType,
    saveData: Boolean(conn.saveData),
    isSlowConnection,
  };
}

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [wasOffline, setWasOffline] = useState(false);
  const [connInfo, setConnInfo] = useState(readConnectionInfo);
  const [hasSlowRequest, setHasSlowRequest] = useState(false);

  useEffect(() => {
    let recoverTimer;

    const handleOnline = () => {
      setIsOnline(true);
      setWasOffline(true);
      setConnInfo(readConnectionInfo());
      clearTimeout(recoverTimer);
      recoverTimer = setTimeout(() => setWasOffline(false), 3000);
    };

    const handleOffline = () => {
      clearTimeout(recoverTimer);
      setIsOnline(false);
      setWasOffline(false);
    };

    const handleConnectionChange = () => {
      setConnInfo(readConnectionInfo());
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const conn =
      navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    conn?.addEventListener?.("change", handleConnectionChange);

    const unsubscribeSlow = subscribeSlowNetwork(setHasSlowRequest);

    return () => {
      clearTimeout(recoverTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      conn?.removeEventListener?.("change", handleConnectionChange);
      unsubscribeSlow();
    };
  }, []);

  return {
    isOnline,
    wasOffline,
    isSlow: connInfo.isSlowConnection || hasSlowRequest,
    effectiveType: connInfo.effectiveType,
    hasSlowRequest,
  };
}
