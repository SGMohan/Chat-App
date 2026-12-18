import { memo, useContext, useMemo } from "react";
import assets from "../assets/assets";
import { ChatContext } from "../context/ChatContext";
import { AuthContext } from "../context/AuthContext";
import { SmartImage } from "./LoadingUI";

const RightSideBar = () => {
  const { selectedUser, messages } = useContext(ChatContext);
  const { logout, onlineUser } = useContext(AuthContext);

  // Derived with useMemo instead of useEffect + useState (eliminates redundant re-render)
  const msgImages = useMemo(
    () => messages.filter((msg) => msg.image).map((msg) => msg.image),
    [messages]
  );

  return (
    selectedUser && (
      <div
        className={`bg-[#8185B2]/10 text-white w-full relative overflow-y-scroll 
      ${selectedUser ? "max-md:hidden" : ""}`}
      >
        <div
          className="pt-16 flex flex-col items-center 
        gap-2 text-xs font-light mx-auto"
        >
          <SmartImage
            src={selectedUser?.profilePic || assets.avatar_icon}
            alt={selectedUser.fullName}
            optimizeWidth={160}
            wrapperClassName="w-20 h-20 rounded-full"
            className="w-20 h-20 object-cover rounded-full"
          />
          <h1 className="px-10 text-xl font-medium mx-auto flex items-center gap-2">
            {onlineUser.includes(selectedUser._id) && (
              <p className="w-2 h-2 rounded-full bg-green-500"></p>
            )}
            {selectedUser.fullName}
          </h1>
          <p className="px-10 mx-auto text-center">{selectedUser.bio}</p>
        </div>

        <hr className="border-[#ffffff50] my-4" />

        <div className="px-5 text-xs pb-20">
          <p>Media</p>
          {msgImages.length > 0 ? (
            <div className="mt-2 max-h-[200px] overflow-y-scroll grid grid-cols-2 gap-4 opacity-80">
              {msgImages.map((url, index) => (
                <div
                  key={`${url}-${index}`}
                  onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
                  className="cursor-pointer rounded"
                >
                  <SmartImage
                    src={url}
                    alt="shared media"
                    optimizeWidth={240}
                    wrapperClassName="w-full h-24 rounded-md bg-white/5"
                    className="w-full h-full object-cover rounded-md"
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-gray-400">No media shared yet</p>
          )}
        </div>
        <button
          onClick={logout}
          className="absolute bottom-5 left-1/2 transform -translate-x-1/2 bg-linear-to-r from-purple-400 to-violet-600
        text-white border-none text-sm font-light py-2 px-20 rounded-full
        cursor-pointer"
        >
          Logout
        </button>
      </div>
    )
  );
};

export default memo(RightSideBar);


