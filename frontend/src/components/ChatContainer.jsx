import {
  memo,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import assets from "../assets/assets";
import { formatMessageTime } from "../lib/utils";
import { compressImageToDataUrl } from "../lib/imageUtils";
import { AuthContext } from "../context/AuthContext";
import { ChatContext } from "../context/ChatContext";
import { useDelayedLoading } from "../hooks/useDelayedLoading";
import {
  ErrorBanner,
  MessageSkeleton,
  SmartImage,
  Spinner,
} from "./LoadingUI";
import toast from "react-hot-toast";

const ChatContainer = () => {
  const {
    messages,
    selectedUser,
    setSelectedUser,
    sendMessage,
    getMessages,
    loadMoreMessages,
    hasMoreMessages,
    isLoadingMore,
    isLoadingMessages,
    messagesError,
    isSendingMessage,
    typingUsers,
    sendTypingStatus,
  } = useContext(ChatContext);

  const { authUser, onlineUser } = useContext(AuthContext);

  const scrollAreaRef = useRef(null);
  const scrollEnd = useRef(null);
  const prevMessagesLength = useRef(0);
  const prevUserIdRef = useRef(null);
  const skipAutoScrollRef = useRef(false);

  const [input, setInput] = useState("");
  const [isPreparingImage, setIsPreparingImage] = useState(false);

  const selectedUserId = selectedUser?._id;
  const { showLoader: showMessagesSkeleton, isSlow: isSlowMessages } =
    useDelayedLoading(isLoadingMessages && messages.length === 0, {
      delayMs: 180,
      slowMs: 4000,
    });

  // Throttled typing status logic
  useEffect(() => {
    if (!selectedUserId) return;
    if (!input.trim()) {
      sendTypingStatus(false);
      return;
    }

    sendTypingStatus(true);
    const timeout = setTimeout(() => {
      sendTypingStatus(false);
    }, 2000);

    return () => clearTimeout(timeout);
  }, [input, selectedUserId, sendTypingStatus]);

  // Clear draft error / reset scroll tracking when switching users
  useEffect(() => {
    if (selectedUserId) {
      prevMessagesLength.current = 0;
      prevUserIdRef.current = selectedUserId;
      getMessages(selectedUserId);
    }
  }, [selectedUserId, getMessages]);

  // Auto-retry messages load if connection comes back after an error
  useEffect(() => {
    const handleOnline = () => {
      if (selectedUserId && messagesError) {
        getMessages(selectedUserId);
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [selectedUserId, messagesError, getMessages]);

  const scrollToBottom = useCallback((behavior = "smooth") => {
    if (scrollEnd.current) {
      scrollEnd.current.scrollIntoView({ behavior, block: "end" });
    }
  }, []);

  useEffect(() => {
    if (skipAutoScrollRef.current) {
      skipAutoScrollRef.current = false;
      prevMessagesLength.current = messages.length;
      return;
    }

    const behavior =
      messages.length === 0 || prevMessagesLength.current === 0
        ? "auto"
        : "smooth";

    const timer = setTimeout(() => {
      scrollToBottom(behavior);
    }, 40);

    prevMessagesLength.current = messages.length;
    return () => clearTimeout(timer);
  }, [messages.length, typingUsers, scrollToBottom]);

  // Load older messages while preserving scroll position
  const handleLoadMore = useCallback(async () => {
    const container = scrollAreaRef.current;
    const prevScrollHeight = container?.scrollHeight || 0;
    const prevScrollTop = container?.scrollTop || 0;

    skipAutoScrollRef.current = true;
    const loadedCount = await loadMoreMessages();

    if (loadedCount > 0 && container) {
      requestAnimationFrame(() => {
        const newScrollHeight = container.scrollHeight;
        container.scrollTop = prevScrollTop + (newScrollHeight - prevScrollHeight);
      });
    } else {
      skipAutoScrollRef.current = false;
    }
  }, [loadMoreMessages]);

  // Handle sending a text message (preserves draft if sending fails)
  const handleSendMessage = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSendingMessage) return;

    sendTypingStatus(false);
    const ok = await sendMessage({ text: trimmed });
    if (ok) {
      setInput("");
    }
  };

  // Handle compressing & sending an image
  const handleSendImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      e.target.value = "";
      return;
    }
    if (isSendingMessage || isPreparingImage) {
      e.target.value = "";
      return;
    }

    setIsPreparingImage(true);
    try {
      const compressedDataUrl = await compressImageToDataUrl(file);
      await sendMessage({ image: compressedDataUrl });
    } catch {
      toast.error("Could not process image. Please try another file.");
    } finally {
      setIsPreparingImage(false);
      e.target.value = "";
    }
  };

  const handleRetryMessages = useCallback(() => {
    if (selectedUserId) {
      getMessages(selectedUserId);
    }
  }, [selectedUserId, getMessages]);

  const isBusySending = isSendingMessage || isPreparingImage;

  return selectedUser ? (
    <div className="h-full overflow-hidden relative backdrop-blur-lg flex flex-col">
      {/* ------ header ------ */}
      <div className="flex items-center gap-3 mx-4 py-3 border-b border-stone-500 shrink-0">
        <SmartImage
          src={selectedUser.profilePic || assets.avatar_icon}
          alt={selectedUser.fullName}
          optimizeWidth={96}
          wrapperClassName="w-8 h-8 rounded-full shrink-0"
          className="w-8 h-8 object-cover rounded-full"
        />
        <p className="flex-1 text-lg text-white flex items-center gap-2">
          {selectedUser.fullName}
          {onlineUser.includes(selectedUser._id) && (
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
          )}
        </p>
        <img
          onClick={() => setSelectedUser(null)}
          src={assets.arrow_icon}
          alt="back"
          className="md:hidden max-w-7 cursor-pointer"
        />
        <img src={assets.help_icon} alt="info" className="max-md:hidden max-w-5" />
      </div>

      {/* ------ chat area ------ */}
      <div
        ref={scrollAreaRef}
        className="flex flex-col flex-1 overflow-y-scroll p-3 pb-20 scroll-smooth"
      >
        {messagesError && (
          <div className="mb-3">
            <ErrorBanner
              message={messagesError}
              onRetry={handleRetryMessages}
              compact
            />
          </div>
        )}

        {hasMoreMessages && !showMessagesSkeleton && (
          <div className="flex justify-center mb-4">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={isLoadingMore}
              className="px-4 py-1.5 rounded-full text-xs bg-[#282142]/80 border border-gray-600 text-gray-200 hover:bg-[#282142] cursor-pointer disabled:opacity-60 flex items-center gap-2"
            >
              {isLoadingMore && <Spinner size="w-3 h-3" />}
              <span>{isLoadingMore ? "Loading..." : "Load earlier messages"}</span>
            </button>
          </div>
        )}

        {showMessagesSkeleton ? (
          <div>
            <MessageSkeleton />
            {isSlowMessages && (
              <p className="text-[11px] text-violet-300/85 text-center mt-2">
                Slow connection — still loading conversation...
              </p>
            )}
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMine = msg.senderId === authUser._id;
            return (
              <div
                key={msg._id || index}
                className={`flex items-end gap-2 justify-end ${
                  !isMine ? "flex-row-reverse" : ""
                }`}
              >
                {msg.image ? (
                  <SmartImage
                    src={msg.image}
                    alt="message pic"
                    optimizeWidth={600}
                    onLoad={() => {
                      if (index >= messages.length - 2) {
                        scrollToBottom("auto");
                      }
                    }}
                    wrapperClassName="max-w-[230px] min-w-[120px] min-h-[100px] rounded-lg border border-gray-700 mb-8 bg-white/5"
                    className="max-w-[230px] rounded-lg block object-cover"
                  />
                ) : (
                  <p
                    className={`p-2 max-w-[200px] md:text-sm font-light rounded-lg mb-8 break-words
                      bg-violet-500/30 text-white ${
                        isMine ? "rounded-br-none" : "rounded-bl-none"
                      }`}
                  >
                    {msg.text}
                  </p>
                )}
                <div className="text-center text-xs shrink-0">
                  <SmartImage
                    src={
                      isMine
                        ? authUser?.profilePic || assets.avatar_icon
                        : selectedUser?.profilePic || assets.avatar_icon
                    }
                    alt=""
                    optimizeWidth={64}
                    wrapperClassName="w-7 h-7 rounded-lg"
                    className="w-7 h-7 object-cover rounded-lg"
                  />
                  <p className="text-gray-500">
                    {formatMessageTime(msg.createdAt)}
                  </p>
                </div>
              </div>
            );
          })
        )}

        {!isLoadingMessages && !messagesError && messages.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-xs text-gray-400">
            No messages yet. Say hi to {selectedUser.fullName}!
          </div>
        )}

        {typingUsers.includes(selectedUser._id) && (
          <div className="flex items-center gap-2 mb-4">
            <div className="flex gap-1 items-center">
              <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce"></span>
              <span className="w-1.5 h-1.5 bg-violet-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-1.5 h-1.5 bg-violet-600 rounded-full animate-bounce [animation-delay:0.4s]"></span>
            </div>
            <span className="text-xs text-stone-400 italic font-light">
              {selectedUser.fullName} is typing...
            </span>
          </div>
        )}
        <div ref={scrollEnd}></div>
      </div>

      {/* ------ bottom area ------ */}
      <div className="absolute bottom-0 left-0 right-0 flex items-center gap-3 p-3">
        <div className="flex flex-1 items-center bg-gray-100/12 px-3 rounded-full">
          <input
            onChange={(e) => setInput(e.target.value)}
            value={input}
            onKeyDown={(e) => (e.key === "Enter" ? handleSendMessage(e) : null)}
            type="text"
            placeholder="Send a message"
            className="flex-1 text-sm p-3 border-none rounded-lg outline-none text-white placeholder-gray-400 bg-transparent"
          />
          <input
            onChange={handleSendImage}
            type="file"
            id="image"
            accept="image/png, image/jpeg, image/jpg, image/webp"
            hidden
          />
          <label
            htmlFor="image"
            className={isBusySending ? "opacity-50 pointer-events-none" : ""}
          >
            <img
              src={assets.gallery_icon}
              alt="upload"
              className="w-5 mr-2 cursor-pointer"
            />
          </label>
        </div>
        {isBusySending ? (
          <div className="w-7 h-7 flex items-center justify-center shrink-0">
            <Spinner size="w-5 h-5" />
          </div>
        ) : (
          <img
            onClick={handleSendMessage}
            src={assets.send_button}
            alt="send"
            className="w-7 cursor-pointer shrink-0"
          />
        )}
      </div>
    </div>
  ) : (
    <div
      className="flex flex-col items-center justify-center gap-2 text-gray-500
      bg-white/10 max-md:hidden"
    >
      <img src={assets.logo_icon} className="max-w-16" alt="" />
      <p className="text-lg font-medium text-white">Chat anytime, anywhere. </p>
    </div>
  );
};

export default memo(ChatContainer);
