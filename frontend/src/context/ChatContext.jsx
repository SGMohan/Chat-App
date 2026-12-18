import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import { AuthContext } from "./AuthContext";
import api, {
  UPLOAD_TIMEOUT_MS,
  dedupedGet,
  getFriendlyErrorMessage,
  withRetry,
} from "../lib/api";

// eslint-disable-next-line react-refresh/only-export-components
export const ChatContext = createContext();

const MESSAGES_PAGE_SIZE = 50;
const MAX_CACHED_CONVERSATIONS = 20;

export const ChatProvider = ({ children }) => {
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [unseenMessages, setUnseenMessages] = useState({});
  const [typingUsers, setTypingUsers] = useState([]);

  // Section-level loading & error states
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState(null);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [messagesError, setMessagesError] = useState(null);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);

  const { socket, authUser } = useContext(AuthContext);

  const selectedUserRef = useRef(selectedUser);
  selectedUserRef.current = selectedUser;

  // Bounded LRU-like in-memory conversation cache: userId -> { messages, hasMore, nextCursor }
  const conversationCacheRef = useRef(new Map());
  const nextCursorRef = useRef(null);
  const lastTypingEmitRef = useRef(false);

  const saveConversationToCache = useCallback((userId, entry) => {
    if (!userId) return;
    const cache = conversationCacheRef.current;
    if (cache.has(userId)) {
      cache.delete(userId);
    } else if (cache.size >= MAX_CACHED_CONVERSATIONS) {
      const oldestKey = cache.keys().next().value;
      cache.delete(oldestKey);
    }
    cache.set(userId, entry);
  }, []);

  // Reorder sidebar user list so the latest sent or received conversation jumps to the top
  const bumpUserToTop = useCallback((userId, timestamp) => {
    if (!userId) return;
    const numericTime = timestamp ? new Date(timestamp).getTime() : Date.now();
    setUsers((prev) => {
      const idx = prev.findIndex((u) => u._id === userId);
      if (idx === -1) return prev;
      const updatedUser = { ...prev[idx], lastMessageAt: numericTime };
      if (idx === 0) {
        return [updatedUser, ...prev.slice(1)];
      }
      return [updatedUser, ...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  }, []);

  // Reset chat state cleanly when user logs out
  useEffect(() => {
    if (!authUser) {
      setMessages([]);
      setUsers([]);
      setSelectedUser(null);
      setUnseenMessages({});
      setTypingUsers([]);
      setUsersError(null);
      setMessagesError(null);
      setHasMoreMessages(false);
      nextCursorRef.current = null;
      conversationCacheRef.current.clear();
    }
  }, [authUser]);

  // Fetch all users for sidebar (deduplicated + retried on transient failure)
  const getUsers = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoadingUsers(true);
    }
    setUsersError(null);
    try {
      const { data } = await withRetry(() => dedupedGet("/api/messages/users"), {
        retries: 1,
        delayMs: 600,
      });
      if (data.success) {
        setUsers(data.users);
        setUnseenMessages(data.unseenMessageCounts || {});
      } else {
        setUsersError(data.message || "Could not load contacts.");
      }
    } catch (error) {
      // Preserve previously loaded users on refresh failure
      setUsersError(getFriendlyErrorMessage(error, "Could not load contacts."));
    } finally {
      if (!silent) {
        setIsLoadingUsers(false);
      }
    }
  }, []);

  // Fetch latest page of messages for selected user (instant cache hydration + background sync)
  const getMessages = useCallback(
    async (userId) => {
      if (!userId) return;
      setMessagesError(null);

      const cached = conversationCacheRef.current.get(userId);
      if (cached) {
        setMessages(cached.messages);
        setHasMoreMessages(cached.hasMore);
        nextCursorRef.current = cached.nextCursor;
        setIsLoadingMessages(false);
      } else {
        setMessages([]);
        setHasMoreMessages(false);
        nextCursorRef.current = null;
        setIsLoadingMessages(true);
      }

      try {
        const { data } = await withRetry(
          () =>
            dedupedGet(`/api/messages/${userId}`, {
              params: { limit: MESSAGES_PAGE_SIZE },
            }),
          { retries: 1, delayMs: 600 }
        );
        if (data.success) {
          const entry = {
            messages: data.messages,
            hasMore: Boolean(data.hasMore),
            nextCursor: data.nextCursor || null,
          };
          saveConversationToCache(userId, entry);

          // Avoid overwriting UI if user switched chats while request was in flight
          if (selectedUserRef.current?._id === userId) {
            setMessages(entry.messages);
            setHasMoreMessages(entry.hasMore);
            nextCursorRef.current = entry.nextCursor;
          }
        }
      } catch (error) {
        if (selectedUserRef.current?._id === userId) {
          setMessagesError(
            getFriendlyErrorMessage(error, "Could not load messages.")
          );
        }
      } finally {
        if (selectedUserRef.current?._id === userId) {
          setIsLoadingMessages(false);
        }
      }
    },
    [saveConversationToCache]
  );

  // Load older messages (cursor-based pagination)
  const loadMoreMessages = useCallback(async () => {
    const activeUser = selectedUserRef.current;
    const cursor = nextCursorRef.current;
    if (!activeUser?._id || !cursor || isLoadingMore) return 0;

    setIsLoadingMore(true);
    try {
      const { data } = await dedupedGet(`/api/messages/${activeUser._id}`, {
        params: { limit: MESSAGES_PAGE_SIZE, before: cursor },
      });
      if (data.success && selectedUserRef.current?._id === activeUser._id) {
        const olderMessages = data.messages || [];
        let merged = olderMessages;
        setMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m._id));
          const uniqueOlder = olderMessages.filter((m) => !existingIds.has(m._id));
          merged = [...uniqueOlder, ...prev];
          return merged;
        });

        const hasMore = Boolean(data.hasMore);
        const nextCursor = data.nextCursor || null;
        setHasMoreMessages(hasMore);
        nextCursorRef.current = nextCursor;

        saveConversationToCache(activeUser._id, {
          messages: merged,
          hasMore,
          nextCursor,
        });
        return olderMessages.length;
      }
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, "Could not load earlier messages."));
    } finally {
      setIsLoadingMore(false);
    }
    return 0;
  }, [isLoadingMore, saveConversationToCache]);

  // Send message to selected user
  const sendMessage = useCallback(
    async (message) => {
      const activeUser = selectedUserRef.current;
      if (!activeUser?._id) return false;

      setIsSendingMessage(true);
      try {
        const { data } = await api.post(
          `/api/messages/send/${activeUser._id}`,
          message,
          {
            timeout: message?.image ? UPLOAD_TIMEOUT_MS : undefined,
          }
        );
        if (data.success) {
          setMessages((prev) => {
            const next = [...prev, data.newMessage];
            const cached = conversationCacheRef.current.get(activeUser._id);
            saveConversationToCache(activeUser._id, {
              messages: next,
              hasMore: cached?.hasMore || false,
              nextCursor: cached?.nextCursor || null,
            });
            return next;
          });
          bumpUserToTop(activeUser._id, data.newMessage?.createdAt);
          return true;
        }
        toast.error(data.message || "Failed to send message");
        return false;
      } catch (error) {
        toast.error(
          getFriendlyErrorMessage(error, "Failed to send message. Please retry.")
        );
        return false;
      } finally {
        setIsSendingMessage(false);
      }
    },
    [saveConversationToCache, bumpUserToTop]
  );

  // Throttled typing indicator emitter (avoids flooding socket on every keystroke)
  const sendTypingStatus = useCallback(
    (isTyping) => {
      const activeUser = selectedUserRef.current;
      if (!socket || !activeUser?._id) return;
      if (lastTypingEmitRef.current === isTyping) return;
      lastTypingEmitRef.current = isTyping;
      socket.emit(isTyping ? "typing" : "stopTyping", {
        receiverId: activeUser._id,
      });
    },
    [socket]
  );

  // Reset typing emit state whenever selected user changes
  useEffect(() => {
    lastTypingEmitRef.current = false;
  }, [selectedUser?._id]);

  // Subscribe once per socket instance (uses selectedUserRef to avoid re-subscribing on chat switch)
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (newMessage) => {
      const activeUser = selectedUserRef.current;
      bumpUserToTop(newMessage.senderId, newMessage.createdAt);
      if (activeUser && newMessage.senderId === activeUser._id) {
        newMessage.seen = true;
        setMessages((prev) => {
          const next = [...prev, newMessage];
          const cached = conversationCacheRef.current.get(activeUser._id);
          saveConversationToCache(activeUser._id, {
            messages: next,
            hasMore: cached?.hasMore || false,
            nextCursor: cached?.nextCursor || null,
          });
          return next;
        });
        api.put(`/api/messages/mark/${newMessage._id}`).catch(() => {
          // Non-fatal: message will be marked seen on next fetch
        });
      } else {
        setUnseenMessages((prev) => ({
          ...prev,
          [newMessage.senderId]: (prev[newMessage.senderId] || 0) + 1,
        }));
        // Keep cached conversation in sync if already cached
        const cached = conversationCacheRef.current.get(newMessage.senderId);
        if (cached) {
          saveConversationToCache(newMessage.senderId, {
            ...cached,
            messages: [...cached.messages, newMessage],
          });
        }
      }
    };

    const handleUserTyping = ({ senderId }) => {
      setTypingUsers((prev) =>
        prev.includes(senderId) ? prev : [...prev, senderId]
      );
    };

    const handleUserStopTyping = ({ senderId }) => {
      setTypingUsers((prev) => prev.filter((id) => id !== senderId));
    };

    const handleReconnect = () => {
      if (authUser) {
        getUsers({ silent: true });
        if (selectedUserRef.current?._id) {
          getMessages(selectedUserRef.current._id);
        }
      }
    };

    socket.on("newMessage", handleNewMessage);
    socket.on("userTyping", handleUserTyping);
    socket.on("userStopTyping", handleUserStopTyping);
    socket.io?.on?.("reconnect", handleReconnect);

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("userTyping", handleUserTyping);
      socket.off("userStopTyping", handleUserStopTyping);
      socket.io?.off?.("reconnect", handleReconnect);
    };
  }, [socket, authUser, getUsers, getMessages, saveConversationToCache, bumpUserToTop]);

  const value = useMemo(
    () => ({
      messages,
      users,
      selectedUser,
      getUsers,
      getMessages,
      loadMoreMessages,
      hasMoreMessages,
      isLoadingMore,
      isLoadingUsers,
      usersError,
      isLoadingMessages,
      messagesError,
      isSendingMessage,
      sendMessage,
      setSelectedUser,
      unseenMessages,
      setUnseenMessages,
      typingUsers,
      sendTypingStatus,
    }),
    [
      messages,
      users,
      selectedUser,
      getUsers,
      getMessages,
      loadMoreMessages,
      hasMoreMessages,
      isLoadingMore,
      isLoadingUsers,
      usersError,
      isLoadingMessages,
      messagesError,
      isSendingMessage,
      sendMessage,
      unseenMessages,
      typingUsers,
      sendTypingStatus,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};