const { Server } = require("socket.io");

let io;
const userSocketMap = {}; // { userId: connectionCount }

const initSocket = (server) => {
  io = new Server(server, {
    cors: { origin: "*" },
    pingTimeout: 20000,
    pingInterval: 25000,
    perMessageDeflate: {
      threshold: 1024,
    },
  });

  io.on("connection", (socket) => {
    const userId = socket.handshake.query.userId;
    let onlineChanged = false;

    if (userId && userId !== "undefined") {
      socket.join(userId);
      const prevCount = userSocketMap[userId] || 0;
      userSocketMap[userId] = prevCount + 1;
      onlineChanged = prevCount === 0;
    }

    // Broadcast to all only when a user transitions offline -> online; otherwise send current list only to this socket
    const onlineUsers = Object.keys(userSocketMap);
    if (onlineChanged) {
      io.emit("getOnlineUsers", onlineUsers);
    } else {
      socket.emit("getOnlineUsers", onlineUsers);
    }

    // Handle typing indicators
    socket.on("typing", ({ receiverId } = {}) => {
      if (userId && userId !== "undefined" && receiverId) {
        socket.to(receiverId).emit("userTyping", { senderId: userId });
      }
    });

    socket.on("stopTyping", ({ receiverId } = {}) => {
      if (userId && userId !== "undefined" && receiverId) {
        socket.to(receiverId).emit("userStopTyping", { senderId: userId });
      }
    });

    socket.on("disconnect", () => {
      if (userId && userSocketMap[userId]) {
        userSocketMap[userId]--;
        if (userSocketMap[userId] <= 0) {
          delete userSocketMap[userId];
          io.emit("getOnlineUsers", Object.keys(userSocketMap));
        }
      }
    });
  });
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket not initialized");
  }
  return io;
};

module.exports = {
  initSocket,
  getIO,
  userSocketMap,
};

