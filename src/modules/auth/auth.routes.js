/**
 * GroupSpace Authentication Routes
 */

const express = require('express');
const router = express.Router();
const authController = require('./auth.controller');
const { authMiddleware } = require('../../middleware/auth.middleware');

router.post('/send-verification-code', authController.sendVerificationCode);
router.post('/verify-code', authController.verifyCode);
router.post('/register', authController.register);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.post('/login', authController.login);
router.get('/check-username', authController.checkUsername);
router.get('/check-email', authController.checkEmail);
router.get('/check-account', authController.checkAccount);
router.post('/username-change-code', authMiddleware, authController.sendUsernameChangeCode);
router.get('/me', authMiddleware, authController.getMe);
router.put('/me', authMiddleware, authController.updateMe);
router.post('/logout', authMiddleware, authController.logout);
router.post('/heartbeat', authMiddleware, authController.heartbeat);
router.get('/test-email', authController.testEmail);  // ← diagnostic, remove after fix
router.get('/debug-env', authController.debugEnv);    // ← diagnostic, remove after fix

module.exports = router;
