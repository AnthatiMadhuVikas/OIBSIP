import { Router } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { createToken, hashToken } from '../utils/token.js';
import { sendMail } from '../utils/mailer.js';
import { httpError } from '../utils/httpError.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOUR = 60 * 60 * 1000;

const signJwt = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

async function sendVerification(user) {
  const { raw, hash } = createToken();
  user.verifyToken = hash;
  user.verifyExpires = Date.now() + 24 * HOUR;
  await user.save();
  const link = `${process.env.CLIENT_URL}/verify/${raw}`;
  await sendMail({
    to: user.email,
    subject: 'Verify your email - Pizza Palace',
    html: `<p>Hi ${user.name},</p><p>Confirm your email to start ordering:</p><p><a href="${link}">Verify my email</a></p><p>The link works for 24 hours.</p>`,
  });
}

// Register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !EMAIL_RE.test(email || '') || (password || '').length < 6) {
      throw httpError(400, 'Enter a name, a valid email and a password of 6+ characters');
    }
    if (await User.findOne({ email: email.toLowerCase() })) {
      throw httpError(409, 'An account with this email already exists');
    }
    const user = await User.create({ name, email, password });
    await sendVerification(user);
    res.status(201).json({ message: 'Account created. Check your email to verify it.' });
  } catch (e) { next(e); }
});

// Verify email
router.post('/verify-email', async (req, res, next) => {
  try {
    const user = await User.findOne({
      verifyToken: hashToken(req.body.token || ''),
      verifyExpires: { $gt: Date.now() },
    });
    if (!user) throw httpError(400, 'This verification link is invalid or has expired');
    user.isVerified = true;
    user.verifyToken = undefined;
    user.verifyExpires = undefined;
    await user.save();
    res.json({ message: 'Email verified. You can log in now.' });
  } catch (e) { next(e); }
});

// Resend verification
router.post('/resend-verification', async (req, res, next) => {
  try {
    const user = await User.findOne({ email: (req.body.email || '').toLowerCase() });
    if (user && !user.isVerified) await sendVerification(user);
    res.json({ message: 'If the account exists and is not verified, a new link was sent.' });
  } catch (e) { next(e); }
});

async function login(req, res, next, requiredRole) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() }).select('+password');
    if (!user || !(await user.matchPassword(password || ''))) {
      throw httpError(401, 'Wrong email or password');
    }
    if (requiredRole && user.role !== requiredRole) {
      throw httpError(403, 'This login is for admins only');
    }
    if (!requiredRole && user.role === 'admin') {
      throw httpError(403, 'Admins must use the admin login');
    }
    if (!user.isVerified) {
      throw httpError(403, 'Please verify your email first (check your inbox)');
    }
    res.json({ token: signJwt(user), user: publicUser(user) });
  } catch (e) { next(e); }
}

router.post('/login', (req, res, next) => login(req, res, next, null));
router.post('/admin-login', (req, res, next) => login(req, res, next, 'admin'));

// Forgot password
router.post('/forgot-password', async (req, res, next) => {
  try {
    const user = await User.findOne({ email: (req.body.email || '').toLowerCase() });
    if (user) {
      const { raw, hash } = createToken();
      user.resetToken = hash;
      user.resetExpires = Date.now() + HOUR;
      await user.save();
      const link = `${process.env.CLIENT_URL}/reset-password/${raw}`;
      await sendMail({
        to: user.email,
        subject: 'Reset your password - Pizza Palace',
        html: `<p>Hi ${user.name},</p><p><a href="${link}">Choose a new password</a></p><p>This link works for 1 hour. Ignore this email if you did not ask for it.</p>`,
      });
    }
    // Same answer either way so nobody can probe which emails exist.
    res.json({ message: 'If that email has an account, a reset link is on its way.' });
  } catch (e) { next(e); }
});

// Reset password
router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if ((password || '').length < 6) throw httpError(400, 'Password must be 6+ characters');
    const user = await User.findOne({
      resetToken: hashToken(token || ''),
      resetExpires: { $gt: Date.now() },
    });
    if (!user) throw httpError(400, 'This reset link is invalid or has expired');
    user.password = password;
    user.resetToken = undefined;
    user.resetExpires = undefined;
    await user.save();
    res.json({ message: 'Password updated. You can log in now.' });
  } catch (e) { next(e); }
});

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
