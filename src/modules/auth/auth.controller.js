/**
 * GroupSpace Authentication Controller with Email Verification & Password Reset
 */

const authService = require('./auth.service');
const { HTTP_STATUS } = require('../../config/constants');

async function sendVerificationCode(req, res) {
  try {
    const { email, username, fullName, type = 'SIGNUP' } = req.body;
    const result = await authService.requestVerificationCode(email, type, username || fullName);
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: result.message,
      emailError: result.emailError || null   // surface delivery errors
    });
  } catch (error) {
    console.error('[sendVerificationCode]', error);
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: error.message,
      field: error.field || null
    });
  }
}

async function verifyCode(req, res) {
  try {
    const { email, code, otpCode, type = 'SIGNUP' } = req.body;
    await authService.verifyCode(email, code || otpCode, type);
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Verification code verified successfully.'
    });
  } catch (error) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: error.message
    });
  }
}

async function register(req, res) {
  try {
    const { username, fullName, email, password, verificationCode, otpCode } = req.body;
    const result = await authService.registerUser({ 
      username: username || fullName, 
      fullName: fullName || username, 
      email, 
      password, 
      verificationCode, 
      otpCode 
    });

    res.cookie('token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    return res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: 'Account successfully created and verified! Welcome email sent.',
      data: result
    });
  } catch (error) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: error.message,
      field: error.field || null
    });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    const result = await authService.requestVerificationCode(email, 'RESET_PASSWORD');
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: `Password reset code sent to ${email}`
    });
  } catch (error) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: error.message
    });
  }
}

async function resetPassword(req, res) {
  try {
    const { email, otpCode, code, newPassword } = req.body;
    const result = await authService.resetPasswordWithOtp({
      email,
      otpCode: otpCode || code,
      newPassword
    });
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: result.message
    });
  } catch (error) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: error.message
    });
  }
}

async function login(req, res) {
  try {
    const { email, username, password } = req.body;
    const result = await authService.loginUser({ email, username, password });

    res.cookie('token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Login successful.',
      data: result
    });
  } catch (error) {
    const statusCode = error.status || HTTP_STATUS.UNAUTHORIZED;
    return res.status(statusCode).json({
      success: false,
      message: error.message,
      field: error.field || null,
      isLocked: !!error.isLocked,
      remainingSeconds: error.remainingSeconds,
      attemptsLeft: error.attemptsLeft
    });
  }
}

async function getMe(req, res) {
  try {
    const user = await authService.getUserProfile(req.user.id);
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      data: user
    });
  } catch (error) {
    return res.status(HTTP_STATUS.NOT_FOUND).json({
      success: false,
      message: error.message
    });
  }
}

async function logout(req, res) {
  if (req.user) {
    try {
      await authService.updateStatus(req.user.id, 'offline');
    } catch (e) {
      // ignore
    }
  }
  res.clearCookie('token');
  return res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Logged out successfully.'
  });
}

async function checkUsername(req, res) {
  try {
    const { username } = req.query;
    const result = await authService.checkUsernameAvailability(username);
    return res.status(HTTP_STATUS.OK).json(result);
  } catch (error) {
    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      available: false,
      status: 'error',
      message: 'Could not check username. Please try again.'
    });
  }
}

async function checkEmail(req, res) {
  try {
    const { email } = req.query;
    const result = await authService.checkEmailAvailability(email);
    return res.status(HTTP_STATUS.OK).json(result);
  } catch (error) {
    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      available: false,
      status: 'error',
      message: 'Could not check email. Please try again.'
    });
  }
}

async function testEmail(req, res) {
  const { sendOtpEmail } = require('../../utils/email.util');
  const to = req.query.to || 'test@example.com';
  try {
    const result = await sendOtpEmail({ to, otpCode: '123456', type: 'SIGNUP' });
    return res.json({ success: true, result });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, trace: err.trace || [] });
  }
}

async function debugEnv(req, res) {
  // Only print the first 3 characters of secrets to be safe
  const mask = (str) => (str ? str.substring(0, 3) + '***' : 'MISSING');
  
  return res.json({
    SMTP_USER: process.env.SMTP_USER || 'MISSING',
    SMTP_PASS: mask(process.env.SMTP_PASS),
    SMTP_PORT: process.env.SMTP_PORT || 'MISSING',
    SMTP_SECURE: process.env.SMTP_SECURE || 'MISSING',
    NODE_ENV: process.env.NODE_ENV || 'MISSING',
    BREVO_API_KEY: mask(process.env.BREVO_API_KEY),
    RESEND_API_KEY: mask(process.env.RESEND_API_KEY)
  });
}

async function deleteAccount(req, res) {
  try {
    const { password, confirmPassword } = req.body || {};
    await authService.deleteAccount({
      userId: req.user.id,
      password,
      confirmPassword
    });

    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production'
    });
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Your account has been permanently deleted.',
      redirect: '/login.html'
    });
  } catch (error) {
    return res.status(error.status || HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: error.message
    });
  }
}

async function heartbeat(req, res) {
  try {
    const sql = require('../../config/db.config');
    await sql`
      UPDATE users 
      SET last_active_at = NOW(), status = 'online' 
      WHERE id = ${req.user.id}
    `;
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      last_active_at: new Date().toISOString()
    });
  } catch (error) {
    return res.status(error.status || HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: error.message
    });
  }
}

async function checkAccount(req, res) {
  try {
    const identifier = req.query.identifier || req.query.email || req.query.username || '';
    const result = await authService.checkAccountExists(identifier);
    return res.status(HTTP_STATUS.OK).json(result);
  } catch (error) {
    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      exists: false,
      status: 'error',
      message: 'Could not check account. Please try again.'
    });
  }
}

async function sendUsernameChangeCode(req, res) {
  try {
    const newUsername = req.body.newUsername || req.body.username || '';
    const result = await authService.requestUsernameChangeCode(req.user.id, newUsername);
    return res.status(HTTP_STATUS.OK).json(result);
  } catch (error) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: error.message,
      field: error.field || null
    });
  }
}

async function updateMe(req, res) {
  try {
    const { username, fullName, avatarColor, statusMessage, avatarUrl, verificationCode, otpCode } = req.body;
    const user = await authService.updateUserProfile(req.user.id, { 
      username: username || fullName,
      fullName: fullName || username, 
      avatarColor, 
      statusMessage, 
      avatarUrl,
      verificationCode,
      otpCode
    });
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Profile updated successfully.',
      data: user
    });
  } catch (error) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: error.message,
      field: error.field || null
    });
  }
}

module.exports = {
  sendVerificationCode,
  verifyCode,
  register,
  forgotPassword,
  resetPassword,
  login,
  getMe,
  updateMe,
  logout,
  checkUsername,
  checkEmail,
  checkAccount,
  sendUsernameChangeCode,
  testEmail,
  debugEnv,
  deleteAccount,
  heartbeat
};
