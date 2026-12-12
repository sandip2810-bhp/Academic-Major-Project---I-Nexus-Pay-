const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const validRole = ['CLIENT', 'FREELANCER', 'ADMIN'].includes(role) ? role : 'CLIENT';

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: validRole,
        trustScore: 50,
        verified: false,
      },
    });

    res.status(201).json({
      token: generateToken(user),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        trustScore: user.trustScore,
        verified: user.verified,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({
      token: generateToken(user),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        trustScore: user.trustScore,
        verified: user.verified,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        trustScore: true,
        verified: true,
        createdAt: true,
      },
    });

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/auth/verify-kyc - User identity verify karne ke liye
router.post('/verify-kyc', protect, async (req, res) => {
  try {
    const { documentType, documentNumber } = req.body;
    if (!documentType || !documentNumber) {
      return res.status(400).json({ message: 'Document type and ID number are required' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        verified: true,
        trustScore: { increment: 10 },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        trustScore: true,
        verified: true,
      },
    });

    await prisma.trustLog.create({
      data: {
        userId: req.user.id,
        change: 10,
        reason: `KYC Identity Verified (${documentType}: ****${documentNumber.slice(-4)})`,
      },
    });

    res.json({
      message: 'Identity verified! Verified badge unlocked & +10 Trust Score.',
      user: updatedUser,
    });
  } catch (error) {
    console.error('KYC error:', error);
    res.status(500).json({ message: 'KYC verification failed' });
  }
});

// GET /api/auth/trust-logs - Current user ka trust history ledger
router.get('/trust-logs', protect, async (req, res) => {
  try {
    const logs = await prisma.trustLog.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load trust logs' });
  }
});

module.exports = router;