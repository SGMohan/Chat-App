require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const connectDB = require("./config/db");
const UserRouter = require("./routes/user.routes");
const connectCloudinary = require("./config/cloudinary");
const MsgRouter = require("./routes/message.routes");
const { initSocket } = require("./service/socket");

const app = express();
const server = http.createServer(app);

app.disable("x-powered-by");

connectDB();
connectCloudinary();

// init socket
initSocket(server);

// Middleware
app.use(express.json({ limit: "4mb" }));
app.use(cors());

app.get("/", (_, res) => {
  res.status(200).json({
    message: "Welcome to the Chat App API",
  });
});

app.get("/api/health", (_, res) => {
  res.status(200).json({
    status: "ok",
    uptime: Math.round(process.uptime()),
  });
});

app.use("/api/auth", UserRouter);
app.use("/api/messages", MsgRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global error handler (handles oversized JSON payloads & unexpected errors cleanly)
app.use((err, req, res, _next) => {
  if (err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Payload too large. Please upload a smaller image.",
    });
  }
  console.error("Unhandled server error:", err.message);
  return res.status(err.status || 500).json({
    success: false,
    message: "Internal Server Error",
  });
});

// IMPORTANT: use server.listen (NOT app.listen)
const PORT = process.env.PORT || 5000;
const HOSTNAME = process.env.HOSTNAME || "0.0.0.0";
server.listen(PORT, HOSTNAME, () => {
  console.log(`http://${HOSTNAME}:${PORT}`);
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`${signal} received, shutting down gracefully...`);
  server.close(() => {
    process.exit(0);
  });
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));


