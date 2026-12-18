import { useContext, useEffect, useState } from "react";
import assets from "../assets/assets";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { compressAvatarToDataUrl, optimizeImageUrl } from "../lib/imageUtils";
import { Spinner } from "../components/LoadingUI";
import toast from "react-hot-toast";

const ProfilePage = () => {
  const { authUser, updateProfile } = useContext(AuthContext);

  const [selectedImg, setSelectedImg] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const navigate = useNavigate();
  const [name, setName] = useState(authUser?.fullName || "");
  const [bio, setBio] = useState(
    authUser?.bio || "Hi Everyone, I am Using QuickChat"
  );

  // Create and properly revoke object URL to prevent memory leaks
  useEffect(() => {
    if (!selectedImg) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedImg);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedImg]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    try {
      let result;
      if (!selectedImg) {
        result = await updateProfile({ fullName: name, bio });
      } else {
        const compressedBase64 = await compressAvatarToDataUrl(selectedImg);
        result = await updateProfile({
          profilePic: compressedBase64,
          fullName: name,
          bio,
        });
      }

      if (result?.success) {
        navigate("/");
      }
    } catch {
      toast.error("Could not process image. Please try another file.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }
    setSelectedImg(file);
  };

  const currentAvatar =
    previewUrl ||
    optimizeImageUrl(authUser?.profilePic, 256) ||
    assets.avatar_icon;

  return (
    <div
      className="min-h-screen bg-cover bg-center flex items-center
    justify-center"
    >
      <div className="w-5/6 max-w-2xl backdrop-blur-2xl text-gray-300 border-2 border-gray-600 flex items-center justify-between max-sm:flex-col-reverse rounded-lg">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-10 flex-1">
          <h3 className="text-lg">Profile details</h3>
          <label
            htmlFor="avatar"
            className="flex items-center gap-3 cursor-pointer"
          >
            <input
              onChange={handleFileChange}
              type="file"
              id="avatar"
              accept=".png,.jpg,.jpeg,.webp"
              hidden
            />
            <img
              src={currentAvatar}
              alt="profile preview"
              className="w-12 h-12 object-cover rounded-full"
            />
            upload profile image
          </label>
          <input
            className="p-2 border border-gray-500 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-500"
            type="text"
            placeholder="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <textarea
            className="p-2 border border-gray-500 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-500"
            placeholder="Write profile bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            required
            rows={4}
          />
          <button
            type="submit"
            disabled={isSaving}
            className="bg-linear-to-r from-purple-400 to-violet-600 text-white p-2 rounded-full text-lg cursor-pointer disabled:opacity-70 flex items-center justify-center gap-2"
          >
            {isSaving && <Spinner size="w-4 h-4" />}
            <span>{isSaving ? "Saving..." : "Save"}</span>
          </button>
        </form>
        <img
          className="max-w-44 aspect-square object-cover rounded-full mx-10 max-sm:mt-10"
          src={
            previewUrl ||
            optimizeImageUrl(authUser?.profilePic, 360) ||
            assets.logo_icon
          }
          alt="profile"
        />
      </div>
    </div>
  );
};

export default ProfilePage;