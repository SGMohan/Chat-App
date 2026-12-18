const express = require("express");
const UserRouter = express.Router();
const protectedRoute = require("../middleware/auth.middleware");

const {
    getStatus,
    signupUser,
    loginUser,
    checkAuth,
    updateProfile,
    forgotPassword,
    validateResetToken,
    resetPassword,
} = require("../controller/user.controller");

UserRouter.post("/signup", signupUser);
UserRouter.post("/login", loginUser);
UserRouter.post("/forgot-password", forgotPassword);
UserRouter.get("/validate-reset-token/:resetToken", validateResetToken);
UserRouter.post("/reset-password", resetPassword);
UserRouter.get("/check-auth", protectedRoute, checkAuth);
UserRouter.put("/update-profile", protectedRoute, updateProfile);
UserRouter.get("/status", getStatus);

module.exports = UserRouter;