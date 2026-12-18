const { verifyToken } = require("../config/utils");
const UserModel = require("../model/user.model");

const protectedRoute = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "No token provided",
        success: false,
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = verifyToken(token);

    // Check user exists in DB without fetching password hash or full Mongoose wrapper
    const user = await UserModel.findById(decoded._id)
      .select("-password -__v")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found",
        success: false,
      });
    }

    req.user = user;

    next();
  } catch (error) {
    const isJwtError =
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError" ||
      error.name === "NotBeforeError";

    if (isJwtError) {
      return res.status(401).json({
        message: "Invalid or expired token",
        success: false,
      });
    }

    console.error("Error in protected route middleware:", error.message);
    return res.status(503).json({
      message: "Service temporarily unavailable. Please try again.",
      success: false,
    });
  }
};

module.exports = protectedRoute;
