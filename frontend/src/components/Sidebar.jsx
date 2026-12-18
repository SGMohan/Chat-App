import { useNavigate } from "react-router-dom";
import assets from "../assets/assets";
import { memo, useContext, useState, useEffect, useMemo, useCallback } from "react";
import { AuthContext } from "../context/AuthContext";
import { ChatContext } from "../context/ChatContext";
import { useDelayedLoading } from "../hooks/useDelayedLoading";
import { ErrorBanner, SidebarSkeleton, SmartImage } from "./LoadingUI";

const Sidebar = () => {
  const {
    getUsers,
    users,
    selectedUser,
    setSelectedUser,
    unseenMessages,
    setUnseenMessages,
    isLoadingUsers,
    usersError,
  } = useContext(ChatContext);

  const { authUser, logout, onlineUser } = useContext(AuthContext);

  const [input, setInput] = useState("");
  const navigate = useNavigate();

  // Only show skeleton if loading takes longer than 180ms (prevents flickering)
  const { showLoader: showUsersSkeleton, isSlow: isSlowUsers } =
    useDelayedLoading(isLoadingUsers && users.length === 0, {
      delayMs: 180,
      slowMs: 4000,
    });

  // Fetch user list once on login instead of refetching on every onlineUser socket broadcast
  useEffect(() => {
    if (authUser?._id) {
      getUsers();
    }
  }, [authUser?._id, getUsers]);

  // Automatically recover failed user list fetch when network returns
  useEffect(() => {
    const handleOnline = () => {
      if (authUser?._id && usersError) {
        getUsers({ silent: users.length > 0 });
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [authUser?._id, usersError, users.length, getUsers]);

  const filteredUsers = useMemo(() => {
    const query = input.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) =>
      user.fullName.toLowerCase().includes(query)
    );
  }, [users, input]);

  const handleSelectUser = useCallback(
    (user) => {
      setSelectedUser(user);
      setUnseenMessages((prev) => {
        if (!prev[user._id]) return prev;
        return {
          ...prev,
          [user._id]: 0,
        };
      });
    },
    [setSelectedUser, setUnseenMessages]
  );

  const handleRetryUsers = useCallback(() => {
    getUsers({ silent: false });
  }, [getUsers]);

  return (
    <div
      className={`bg-[#8185B2]/10 h-full p-5 rounded-r-xl 
    overflow-y-scroll text-white
     ${selectedUser ? "max-md:hidden" : ""}`}
    >
      <div className="pb-5 ">
        <div className="flex justify-between items-center">
          <img src={assets.logo} alt="logo" className="max-w-40" />
          <div className="relative py-2 group">
            <img
              src={assets.menu_icon}
              alt="menu"
              className="max-h-5 cursor-pointer"
            />
            <div
              className="absolute top-full right-0 z-20 w-32 p-5 rounded-md
            bg-[#282142] border border-gray-600 text-gray-100
            hidden group-hover:block"
            >
              <p
                onClick={() => navigate("/profile")}
                className="cursor-pointer text-sm"
              >
                Edit Profile
              </p>
              <hr className="my-2 border-t border-gray-500" />
              <p onClick={logout} className="cursor-pointer text-sm">
                Logout
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#282142] rounded-full flex items-center gap-2 py-3 px-4 mt-5">
          <img src={assets.search_icon} alt="Search" className="w-3" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            type="text"
            placeholder="Search User..."
            className="bg-transparent flex-1
          outline-none border-none placeholder-[#c8c8c8] text-white text-xs"
          />
          {input && (
            <button
              type="button"
              onClick={() => setInput("")}
              aria-label="Clear search"
              className="text-gray-400 hover:text-white text-xs leading-none cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {usersError && (
        <div className="mb-3">
          <ErrorBanner
            message={usersError}
            onRetry={handleRetryUsers}
            compact
          />
        </div>
      )}

      {showUsersSkeleton ? (
        <div>
          <SidebarSkeleton count={6} />
          {isSlowUsers && (
            <p className="text-[11px] text-violet-300/85 text-center mt-2">
              Slow connection — still loading contacts...
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col">
          {filteredUsers.map((user) => (
            <div
              onClick={() => handleSelectUser(user)}
              key={user._id}
              className={`relative flex items-center gap-2 p-2 pl-4 rounded
                cursor-pointer max-sm:text-sm 
              ${selectedUser?._id === user._id ? "bg-[#282142]/50" : ""}`}
            >
              <SmartImage
                src={user?.profilePic || assets.avatar_icon}
                alt={user.fullName}
                optimizeWidth={96}
                wrapperClassName="w-[35px] h-[35px] rounded-full shrink-0"
                className="w-[35px] h-[35px] object-cover rounded-full"
              />
              <div className="flex flex-col leading-5">
                <p className="text-sm font-medium">{user.fullName}</p>
                {onlineUser.includes(user._id) ? (
                  <span className="text-green-400 text-xs">Online</span>
                ) : (
                  <span className="text-neutral-400 text-xs">Offline</span>
                )}
              </div>
              {unseenMessages[user._id] > 0 && (
                <p
                  className="absolute top-4 right-4 text-xs h-5 w-5
                flex justify-center items-center rounded-full bg-violet-500/50"
                >
                  {unseenMessages[user._id]}
                </p>
              )}
            </div>
          ))}

          {!isLoadingUsers && !usersError && filteredUsers.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-6">
              {input.trim() ? "No matching users found" : "No users available yet"}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default memo(Sidebar);
