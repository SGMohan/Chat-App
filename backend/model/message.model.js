const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    text: { type: String, trim: true },
    image: { type: String },
    seen: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// Compound indexes for fast conversation pagination and unseen counts
messageSchema.index({ senderId: 1, receiverId: 1, createdAt: -1 });
messageSchema.index({ receiverId: 1, senderId: 1, createdAt: -1 });
messageSchema.index({ receiverId: 1, seen: 1, senderId: 1 });

const MessageModel = mongoose.model("message", messageSchema);
module.exports = MessageModel;

