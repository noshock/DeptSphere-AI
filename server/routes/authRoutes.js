const express = require("express");
const router = express.Router();

const {
    registerFaculty,
    loginFaculty,
    forgotPassword,
    verifyOtp,
    resetPassword,
} = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

// Only a logged-in admin can register new faculty accounts
router.post("/register", authMiddleware, adminMiddleware, registerFaculty);
router.post("/login", loginFaculty);
router.post("/forgot-password", forgotPassword);
router.post("/verify-otp", verifyOtp);
router.post("/reset-password", resetPassword);

module.exports = router;