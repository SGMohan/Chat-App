const MessageModel = require("../model/message.model");
const UserModel = require("../model/user.model");
const cloudinary = require("cloudinary").v2;
const { getIO } = require("../service/socket");

const DEFAULT_MESSAGE_LIMIT = 50;
const MAX_MESSAGE_LIMIT = 100;
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const isValidObjectId = (id) =>
  typeof id === "string" && OBJECT_ID_REGEX.test(id);

// Get all users except the logged in user, sorted by latest sent/received message (online or offline)
const getUsersForSidebar = async (req, res) => {
  try {
    const userId = req.user._id;
    // req.user._id from UserModel.findById().lean() is already an ObjectId
    const userObjectId = userId;

    const usersPromise = UserModel.find({ _id: { $ne: userId } })
      .select("_id fullName email profilePic bio")
      .sort({ fullName: 1 })
      .lean();

    // Single aggregation computes both lastMessageAt (sent OR received) and unseenCount per partner
    const statsAggPromise = MessageModel.aggregate([
      {
        $match: {
          $or: [{ senderId: userObjectId }, { receiverId: userObjectId }],
        },
      },
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ["$senderId", userObjectId] },
              "$receiverId",
              "$senderId",
            ],
          },
          lastMessageAt: { $max: "$createdAt" },
          unseenCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$receiverId", userObjectId] },
                    { $eq: ["$seen", false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const [users, statsRows] = await Promise.all([
      usersPromise,
      statsAggPromise,
    ]);

    const lastMessageMap = new Map();
    const unseenMessageCounts = {};

    for (const row of statsRows) {
      const partnerId = row._id.toString();
      if (row.lastMessageAt) {
        lastMessageMap.set(partnerId, new Date(row.lastMessageAt).getTime());
      }
      if (row.unseenCount > 0) {
        unseenMessageCounts[partnerId] = row.unseenCount;
      }
    }

    // Sort users by latest message descending; users with no messages stay below sorted alphabetically
    const sortedUsers = users
      .map((user) => ({
        ...user,
        lastMessageAt: lastMessageMap.get(user._id.toString()) || null,
      }))
      .sort((a, b) => {
        const timeA = a.lastMessageAt || 0;
        const timeB = b.lastMessageAt || 0;
        if (timeA !== timeB) return timeB - timeA;
        return a.fullName.localeCompare(b.fullName);
      });

    res.set("Cache-Control", "private, max-age=5");

    return res.status(200).json({
      success: true,
      users: sortedUsers,
      unseenMessageCounts,
    });
  } catch (error) {
    console.error("getUsersForSidebar error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get paginated messages for selected user (newest page by default, cursor-based for older messages)
const getMessages = async (req, res) => {
  try {
    const { id: selectedUserId } = req.params;
    const myId = req.user._id;

    if (!isValidObjectId(selectedUserId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const rawLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), MAX_MESSAGE_LIMIT)
      : DEFAULT_MESSAGE_LIMIT;

    const query = {
      $or: [
        { senderId: myId, receiverId: selectedUserId },
        { senderId: selectedUserId, receiverId: myId },
      ],
    };

    const beforeCursor = req.query.before;
    if (beforeCursor) {
      const beforeDate = new Date(beforeCursor);
      if (!Number.isNaN(beforeDate.getTime())) {
        query.createdAt = { $lt: beforeDate };
      }
    }

    // Fetch limit + 1 to determine if older messages exist without a separate countDocuments call
    const messagesPromise = MessageModel.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .select("-__v")
      .lean();

    // Only mark unseen messages when loading the latest page
    const markSeenPromise = beforeCursor
      ? Promise.resolve()
      : MessageModel.updateMany(
          { senderId: selectedUserId, receiverId: myId, seen: false },
          { seen: true }
        );

    const [fetchedMessages] = await Promise.all([
      messagesPromise,
      markSeenPromise,
    ]);

    const hasMore = fetchedMessages.length > limit;
    const pageMessages = hasMore
      ? fetchedMessages.slice(0, limit)
      : fetchedMessages;

    // Reverse to chronological order (oldest -> newest) for display
    pageMessages.reverse();

    const nextCursor =
      hasMore && pageMessages.length > 0 ? pageMessages[0].createdAt : null;

    return res.status(200).json({
      success: true,
      messages: pageMessages,
      hasMore,
      nextCursor,
    });
  } catch (error) {
    console.error("getMessages error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// API to mark a message as seen using message id
const markMessageAsSeen = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    await MessageModel.findOneAndUpdate(
      { _id: id, receiverId: req.user._id },
      { seen: true }
    );
    return res.status(200).json({
      success: true,
    });
  } catch (error) {
    console.error("markMessageAsSeen error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Send message to selected user
const sendMessage = async (req, res) => {
  try {
    const { text, image } = req.body;
    const receiverId = req.params.id;
    const senderId = req.user._id;

    if (!isValidObjectId(receiverId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver ID",
      });
    }

    const trimmedText = typeof text === "string" ? text.trim() : "";
    if (!trimmedText && !image) {
      return res.status(400).json({
        success: false,
        message: "Message text or image is required",
      });
    }

    let imageUrl;
    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image, {
        folder: "quickchat/messages",
        transformation: [
          { width: 1200, crop: "limit" },
          { quality: "auto", fetch_format: "auto" },
        ],
      });
      imageUrl = uploadResponse.secure_url;
    }

    const newMessage = await MessageModel.create({
      senderId,
      receiverId,
      text: trimmedText || undefined,
      image: imageUrl,
    });

    // Emit the new message to the receiver's room (supports multiple devices/tabs)
    const io = getIO();
    io.to(receiverId).emit("newMessage", newMessage);

    return res.status(201).json({
      success: true,
      newMessage,
    });
  } catch (error) {
    console.error("sendMessage error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  getUsersForSidebar,
  getMessages,
  markMessageAsSeen,
  sendMessage,
};
