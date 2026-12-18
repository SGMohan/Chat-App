const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const UserModel = require("../model/user.model");
const { generateToken } = require("../config/utils");
const sendEmail = require("../config/brevo");
const { forgotPasswordTemplate } = require("../utils/emailTemplates");
const cloudinary = require("cloudinary").v2;

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

const hashResetToken = (rawToken) =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

const getFrontendBaseUrl = () => {
  const url = (process.env.FRONTEND_URL || "http://localhost:5173").trim();
  return url.replace(/^["']|["']$/g, "").replace(/\/+$/, "");
};

// Health check
const getStatus = async (_, res) => {
  return res.status(200).json({
    message: "User API is operational",
    success: true,
  });
};

// Signup
const signupUser = async (req, res) => {
  const { email, fullName, password, bio } = req.body;
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const trimmedName = typeof fullName === "string" ? fullName.trim() : "";
  const trimmedBio = typeof bio === "string" ? bio.trim() : "";

  try {
    if (!normalizedEmail || !trimmedName || !password || !trimmedBio) {
      return res.status(400).json({
        message: "All fields are required",
        success: false,
      });
    }

    const existingUser = await UserModel.findOne({ email: normalizedEmail })
      .select("_id")
      .lean();
    if (existingUser) {
      return res.status(409).json({
        message: "Email already exists",
        success: false,
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await UserModel.create({
      email: normalizedEmail,
      fullName: trimmedName,
      password: hashedPassword,
      bio: trimmedBio,
    });

    const token = generateToken(newUser);

    return res.status(201).json({
      message: "Account created successfully",
      success: true,
      data: {
        _id: newUser._id,
        fullName: newUser.fullName,
        email: newUser.email,
        profilePic: newUser.profilePic,
        bio: newUser.bio,
      },
      token,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email already exists",
        success: false,
      });
    }
    console.error("Signup error:", error.message);
    return res.status(500).json({
      message: "Internal server error",
      success: false,
    });
  }
};

// Login
const loginUser = async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!normalizedEmail || !password) {
    return res.status(400).json({
      message: "Both email and password are required",
      success: false,
    });
  }

  try {
    const user = await UserModel.findOne({ email: normalizedEmail })
      .select("_id fullName email password profilePic bio")
      .lean();

    if (!user) {
      return res.status(400).json({
        message: "User not found. Please Sign up and Login",
        success: false,
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(400).json({
        message: "Invalid Password",
        success: false,
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      message: "Login Successfully",
      success: true,
      data: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        profilePic: user.profilePic,
        bio: user.bio,
      },
      token,
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      message: "Internal Server Error",
      success: false,
    });
  }
};

// Check Auth
const checkAuth = async (req, res) => {
  try {
    return res.status(200).json({
      message: "User Authenticated",
      success: true,
      data: {
        _id: req.user._id,
        fullName: req.user.fullName,
        email: req.user.email,
        profilePic: req.user.profilePic,
        bio: req.user.bio,
      },
    });
  } catch (error) {
    console.error("Auth check error:", error.message);
    return res.status(500).json({
      message: "Internal Server Error",
      success: false,
    });
  }
};

// Update profile details
const updateProfile = async (req, res) => {
  try {
    const { profilePic, bio, fullName } = req.body;
    const userId = req.user._id;
    const trimmedName = typeof fullName === "string" ? fullName.trim() : "";
    const trimmedBio = typeof bio === "string" ? bio.trim() : "";

    if (!trimmedName) {
      return res.status(400).json({
        message: "Full name is required",
        success: false,
      });
    }

    const updatePayload = { fullName: trimmedName, bio: trimmedBio };

    if (profilePic) {
      const upload = await cloudinary.uploader.upload(profilePic, {
        folder: "quickchat/avatars",
        transformation: [
          { width: 512, height: 512, crop: "fill", gravity: "face" },
          { quality: "auto", fetch_format: "auto" },
        ],
      });
      updatePayload.profilePic = upload.secure_url;
    }

    const updatedUser = await UserModel.findByIdAndUpdate(
      userId,
      updatePayload,
      { returnDocument: "after" }
    )
      .select("_id fullName email profilePic bio")
      .lean();

    return res.status(200).json({
      message: "Profile updated successfully",
      success: true,
      data: updatedUser,
    });
  } catch (error) {
    console.error("Profile update error:", error.message);
    return res.status(500).json({
      message: "Internal Server Error",
      success: false,
    });
  }
};

// Request password reset link
const forgotPassword = async (req, res) => {
  const normalizedEmail =
    typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";

  if (!normalizedEmail) {
    return res.status(400).json({
      message: "Email address is required",
      success: false,
    });
  }

  try {
    const user = await UserModel.findOne({ email: normalizedEmail })
      .select("_id fullName email")
      .lean();

    // Generic success response prevents revealing whether an email is registered
    if (!user) {
      return res.status(200).json({
        message: "If an account exists for this email, a reset link has been sent.",
        success: true,
      });
    }

    const rawResetToken = crypto.randomBytes(32).toString("hex");
    const hashedResetToken = hashResetToken(rawResetToken);
    const expiryDate = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await UserModel.updateOne(
      { _id: user._id },
      { resetToken: hashedResetToken, resetTokenExpiry: expiryDate }
    );

    const resetUrl = `${getFrontendBaseUrl()}/reset-password?token=${rawResetToken}&email=${encodeURIComponent(
      user.email
    )}`;

    const timeOptions = { dateStyle: "medium", timeStyle: "short" };
    const requestTime = new Date().toLocaleString("en-IN", timeOptions);
    const expiryTime = expiryDate.toLocaleString("en-IN", timeOptions);

    try {
      await sendEmail({
        from: {
          name: "QuickChat Security",
          email: process.env.EMAIL_FROM,
        },
        to: user.email,
        subject: "Reset Your QuickChat Password",
        text: `Hi ${user.fullName || "there"},

We received a request to reset the password for your QuickChat account. Open the link below to create a new password:

${resetUrl}

This link expires in 15 minutes. If you didn't request this, you can safely ignore this email.

- The QuickChat Team`,
        html: forgotPasswordTemplate({
          name: user.fullName,
          email: user.email,
          resetUrl,
          requestTime,
          expiryTime,
        }),
        headers: {
          "X-Priority": "1",
          Importance: "high",
          "X-MSMail-Priority": "High",
        },
      });
    } catch (emailError) {
      console.error("Forgot password email error:", emailError.message);
      await UserModel.updateOne(
        { _id: user._id },
        { resetToken: null, resetTokenExpiry: null }
      );
      return res.status(500).json({
        message: "Failed to send password reset email. Please try again later.",
        success: false,
      });
    }

    return res.status(200).json({
      message: "Password reset link sent to your email.",
      success: true,
    });
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(500).json({
      message: "Password reset service unavailable. Please try again later.",
      success: false,
    });
  }
};

// Validate password reset token before rendering form
const validateResetToken = async (req, res) => {
  const { resetToken } = req.params;
  const rawEmail = typeof req.query.email === "string" ? req.query.email : "";
  const normalizedEmail = decodeURIComponent(rawEmail).trim().toLowerCase();

  if (!resetToken || !normalizedEmail) {
    return res.status(400).json({
      valid: false,
      message: "Reset token and email are required.",
    });
  }

  try {
    const hashedResetToken = hashResetToken(resetToken);
    const user = await UserModel.findOne({
      email: normalizedEmail,
      resetToken: hashedResetToken,
      resetTokenExpiry: { $gt: new Date() },
    })
      .select("_id")
      .lean();

    if (!user) {
      return res.status(400).json({
        valid: false,
        message: "This password reset link is invalid or has expired.",
      });
    }

    return res.status(200).json({
      valid: true,
      message: "Reset token is valid.",
    });
  } catch (error) {
    console.error("Validate reset token error:", error.message);
    return res.status(500).json({
      valid: false,
      message: "Server error while verifying reset link.",
    });
  }
};

// Complete password reset using valid token
const resetPassword = async (req, res) => {
  const normalizedEmail =
    typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const resetToken =
    typeof req.body.resetToken === "string" ? req.body.resetToken.trim() : "";
  const newPassword =
    typeof req.body.newPassword === "string" ? req.body.newPassword : "";

  if (!normalizedEmail || !resetToken || !newPassword) {
    return res.status(400).json({
      message: "Email, reset token, and new password are required.",
      success: false,
    });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({
      message: "Password must be at least 6 characters long.",
      success: false,
    });
  }

  try {
    const hashedResetToken = hashResetToken(resetToken);
    const user = await UserModel.findOne({
      email: normalizedEmail,
      resetToken: hashedResetToken,
      resetTokenExpiry: { $gt: new Date() },
    })
      .select("_id")
      .lean();

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired password reset link.",
        success: false,
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await UserModel.updateOne(
      { _id: user._id },
      {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
      }
    );

    return res.status(200).json({
      message: "Password reset successfully. You can now log in.",
      success: true,
    });
  } catch (error) {
    console.error("Reset password error:", error.message);
    return res.status(500).json({
      message: "Password reset service unavailable. Please try again later.",
      success: false,
    });
  }
};

module.exports = {
  getStatus,
  signupUser,
  loginUser,
  checkAuth,
  updateProfile,
  forgotPassword,
  validateResetToken,
  resetPassword,
};
