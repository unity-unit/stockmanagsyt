const router = require('express').Router();
const bcrypt = require('bcrypt');
const { pool } = require('../db');

router.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'username and password are required' });
    }

    // strong password rule (simple but effective)
    // at least 8 chars, 1 upper, 1 lower, 1 number
    const ok = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password);
    if (!ok) {
      return res.status(400).json({
        message: 'Password must be at least 8 chars and include upper, lower, and a number',
      });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    if (existing.length) return res.status(409).json({ message: 'Username already exists' });

    const password_hash = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (username, password_hash) VALUES (?, ?)', [username, password_hash]);

    res.status(201).json({ message: 'User registered' });
  } catch (e) {
    res.status(500).json({ message: 'Register failed', error: String(e.message || e) });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'username and password are required' });

    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (!rows.length) return res.status(401).json({ message: 'Invalid credentials' });

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ message: 'Invalid credentials' });

    req.session.user = { id: user.id, username: user.username };
    res.json({ message: 'Logged in', user: req.session.user });
  } catch (e) {
    res.status(500).json({ message: 'Login failed', error: String(e.message || e) });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'Logged out' });
  });
});

router.get('/me', (req, res) => {
  if (req.session && req.session.user) return res.json({ user: req.session.user });
  res.json({ user: null });
});

module.exports = router;

