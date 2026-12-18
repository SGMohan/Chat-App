import React, { Component, memo, useState } from "react";
import assets from "../assets/assets";
import { optimizeImageUrl } from "../lib/imageUtils";

export const Spinner = memo(({ size = "w-5 h-5", className = "" }) => (
  <span
    role="status"
    aria-label="Loading"
    className={`inline-block ${size} rounded-full border-2 border-white/25 border-t-violet-400 animate-spin ${className}`}
  />
));

export const AppLoader = memo(({ message = "Loading QuickChat...", isSlow = false, error = null, onRetry = null }) => (
  <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 px-6 text-white backdrop-blur-2xl">
    <img src={assets.logo_icon} alt="QuickChat" className="w-14 h-14 opacity-95" />
    {error ? (
      <div className="max-w-sm w-full bg-[#282142]/80 border border-gray-600 rounded-xl p-5 text-center flex flex-col items-center gap-3">
        <p className="text-sm text-gray-200">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-6 py-2 rounded-full text-sm bg-linear-to-r from-purple-400 to-violet-600 text-white cursor-pointer hover:opacity-90 transition-opacity"
          >
            Retry
          </button>
        )}
      </div>
    ) : (
      <div className="flex flex-col items-center gap-2.5">
        <Spinner size="w-7 h-7" />
        <p className="text-sm text-gray-300 font-light">{message}</p>
        {isSlow && (
          <p className="text-xs text-violet-300/90 text-center max-w-xs">
            Connection seems slow — still working on it...
          </p>
        )}
      </div>
    )}
  </div>
));

export const SidebarSkeleton = memo(({ count = 6 }) => (
  <div className="flex flex-col gap-2 py-1" aria-busy="true" aria-label="Loading users">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="flex items-center gap-3 p-2 pl-4 rounded">
        <div className="w-[35px] h-[35px] rounded-full skeleton-shimmer shrink-0" />
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="h-3.5 w-2/3 rounded skeleton-shimmer" />
          <div className="h-2.5 w-1/3 rounded skeleton-shimmer" />
        </div>
      </div>
    ))}
  </div>
));

export const MessageSkeleton = memo(() => (
  <div className="flex flex-col gap-5 py-2" aria-busy="true" aria-label="Loading messages">
    {[
      { mine: false, width: "w-44" },
      { mine: true, width: "w-36" },
      { mine: false, width: "w-52" },
      { mine: true, width: "w-28" },
      { mine: false, width: "w-40" },
    ].map((item, idx) => (
      <div
        key={idx}
        className={`flex items-end gap-2 ${item.mine ? "justify-end" : "justify-start"}`}
      >
        {!item.mine && <div className="w-7 h-7 rounded-lg skeleton-shimmer shrink-0" />}
        <div
          className={`h-10 ${item.width} rounded-lg skeleton-shimmer ${
            item.mine ? "rounded-br-none" : "rounded-bl-none"
          }`}
        />
        {item.mine && <div className="w-7 h-7 rounded-lg skeleton-shimmer shrink-0" />}
      </div>
    ))}
  </div>
));

export const ErrorBanner = memo(({ message, onRetry, compact = false }) => (
  <div
    role="alert"
    className={`flex items-center justify-between gap-2 bg-red-500/15 border border-red-400/30 text-red-100 rounded-lg ${
      compact ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm"
    }`}
  >
    <span className="flex-1 leading-snug">{message}</span>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 px-3 py-1 rounded-full bg-violet-500/60 hover:bg-violet-500/80 text-white text-xs font-medium cursor-pointer transition-colors"
      >
        Retry
      </button>
    )}
  </div>
));

export const NetworkStatusBanner = memo(({ isOnline, wasOffline, isSlow }) => {
  if (isOnline && !wasOffline && !isSlow) return null;

  let toneClass = "bg-amber-500/90 text-white";
  let text = "Slow connection detected — requests may take longer than usual.";

  if (!isOnline) {
    toneClass = "bg-red-600/90 text-white";
    text = "You're offline. Showing cached content until connection returns.";
  } else if (wasOffline) {
    toneClass = "bg-emerald-600/90 text-white";
    text = "Back online. Syncing latest updates...";
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-2 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full text-xs font-medium shadow-lg backdrop-blur-md flex items-center gap-2 transition-all ${toneClass}`}
    >
      {isOnline && isSlow && !wasOffline && <Spinner size="w-3 h-3" />}
      <span>{text}</span>
    </div>
  );
});

export const SmartImage = memo(
  ({
    src,
    alt = "",
    className = "",
    fallbackSrc = assets.avatar_icon,
    optimizeWidth,
    onLoad,
    wrapperClassName = "",
  }) => {
    const finalSrc = optimizeImageUrl(src, optimizeWidth) || fallbackSrc;
    const [loadedSrc, setLoadedSrc] = useState(null);
    const [errorSrc, setErrorSrc] = useState(null);

    const isLoaded = loadedSrc === finalSrc;
    const hasError = errorSrc === finalSrc;
    const displaySrc = hasError ? fallbackSrc : finalSrc;

    return (
      <span className={`relative inline-block overflow-hidden ${wrapperClassName}`}>
        {!isLoaded && !hasError && (
          <span
            aria-hidden="true"
            className="absolute inset-0 skeleton-shimmer rounded-[inherit]"
          />
        )}
        <img
          src={displaySrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            setLoadedSrc(finalSrc);
            onLoad?.(e);
          }}
          onError={() => {
            setErrorSrc(finalSrc);
            setLoadedSrc(finalSrc);
          }}
          className={`${className} transition-opacity duration-200 ${
            isLoaded || hasError ? "opacity-100" : "opacity-0"
          }`}
        />
      </span>
    );
  }
);

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("Application error boundary caught:", error);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 px-6 text-white bg-[#0f0c1d]">
          <img src={assets.logo_icon} alt="QuickChat" className="w-14 h-14" />
          <div className="max-w-sm w-full bg-[#282142]/80 border border-gray-600 rounded-xl p-6 text-center flex flex-col items-center gap-3">
            <h2 className="text-lg font-medium">Something went wrong</h2>
            <p className="text-xs text-gray-300">
              An unexpected error occurred while displaying this screen.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-6 py-2 rounded-full text-sm bg-linear-to-r from-purple-400 to-violet-600 text-white cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
