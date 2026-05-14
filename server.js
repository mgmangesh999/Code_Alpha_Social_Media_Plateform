const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
let db;
const dbPath = 'social.db';

const JWT_SECRET = 'social_app_secret_2024';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'YOUR_GEMINI_API_KEY_HERE';

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Database Helper Functions ────────────────────────────────────────────────
function saveDatabase() {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (e) {
    console.error('Error saving database:', e);
  }
}

function run(sql, params = []) {
  try {
    db.run(sql, params);
    saveDatabase();
    return { changes: db.getRowsModified() };
  } catch (e) {
    console.error('SQL Error:', sql, params, e);
    throw e;
  }
}

function get(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      return row;
    }
    stmt.free();
    return null;
  } catch (e) {
    console.error('SQL Error:', sql, params, e);
    throw e;
  }
}

function all(sql, params = []) {
  try {
    const results = [];
    const stmt = db.prepare(sql);
    stmt.bind(params);
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  } catch (e) {
    console.error('SQL Error:', sql, params, e);
    throw e;
  }
}

// ─── Initialize Database ──────────────────────────────────────────────────────
async function initializeDatabase() {
  const SQL = await initSqlJs();
  
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Create tables
  run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      bio TEXT DEFAULT '',
      avatar TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  run(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  run(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  run(`
    CREATE TABLE IF NOT EXISTS likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES posts(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  run(`
    CREATE TABLE IF NOT EXISTS followers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      follower_id INTEGER NOT NULL,
      following_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(follower_id, following_id),
      FOREIGN KEY (follower_id) REFERENCES users(id),
      FOREIGN KEY (following_id) REFERENCES users(id)
    )
  `);

  console.log('✅ Database initialized');
}

// ─── Middleware ───────────────────────────────────────────────────────────────
const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─── Auth Routes ──────────────────────────────────────────────────────────────
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password)
    return res.status(400).json({ error: 'All fields required' });

  try {
    const hash = await bcrypt.hash(password, 10);
    const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`;
    run(
      'INSERT INTO users (username, email, password, avatar) VALUES (?, ?, ?, ?)',
      [username, email, hash, avatarUrl]
    );
    const user = get('SELECT id FROM users WHERE username = ?', [username]);
    const token = jwt.sign({ id: user.id, username }, JWT_SECRET);
    res.json({ token, user: { id: user.id, username, email, avatar: avatarUrl } });
  } catch (e) {
    res.status(400).json({ error: 'Username or email already exists' });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = get('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET);
  res.json({
    token,
    user: { id: user.id, username: user.username, email: user.email, avatar: user.avatar, bio: user.bio }
  });
});

// ─── User Routes ──────────────────────────────────────────────────────────────
app.get('/api/users/:username', auth, (req, res) => {
  const user = get('SELECT id, username, email, bio, avatar, created_at FROM users WHERE username = ?', [req.params.username]);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const posts = all(`
    SELECT p.*, u.username, u.avatar,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
    FROM posts p JOIN users u ON p.user_id = u.id
    WHERE p.user_id = ? ORDER BY p.created_at DESC
  `, [req.user.id, user.id]);

  const followerCount = get('SELECT COUNT(*) as c FROM followers WHERE following_id = ?', [user.id])?.c || 0;
  const followingCount = get('SELECT COUNT(*) as c FROM followers WHERE follower_id = ?', [user.id])?.c || 0;
  const isFollowing = get('SELECT id FROM followers WHERE follower_id = ? AND following_id = ?', [req.user.id, user.id]);

  res.json({ ...user, posts, followerCount, followingCount, isFollowing: !!isFollowing });
});

app.put('/api/users/profile', auth, (req, res) => {
  const { bio } = req.body;
  run('UPDATE users SET bio = ? WHERE id = ?', [bio, req.user.id]);
  res.json({ success: true });
});

app.get('/api/users/search/:query', auth, (req, res) => {
  const users = all(
    'SELECT id, username, avatar, bio FROM users WHERE username LIKE ? AND id != ? LIMIT 10',
    [`%${req.params.query}%`, req.user.id]
  );
  res.json(users);
});

// ─── Post Routes ──────────────────────────────────────────────────────────────
app.post('/api/posts', auth, (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'Content required' });

  run('INSERT INTO posts (user_id, content) VALUES (?, ?)', [req.user.id, content]);
  const posts = all(`
    SELECT p.*, u.username, u.avatar,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
      0 as liked_by_me
    FROM posts p JOIN users u ON p.user_id = u.id
    WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT 1
  `, [req.user.id]);
  res.json(posts[0] || {});
});

app.get('/api/posts/feed', auth, (req, res) => {
  const posts = all(`
    SELECT p.*, u.username, u.avatar,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
    FROM posts p JOIN users u ON p.user_id = u.id
    WHERE p.user_id = ? OR p.user_id IN (
      SELECT following_id FROM followers WHERE follower_id = ?
    )
    ORDER BY p.created_at DESC LIMIT 50
  `, [req.user.id, req.user.id, req.user.id]);
  res.json(posts);
});

app.get('/api/posts/explore', auth, (req, res) => {
  const posts = all(`
    SELECT p.*, u.username, u.avatar,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as liked_by_me
    FROM posts p JOIN users u ON p.user_id = u.id
    ORDER BY like_count DESC, p.created_at DESC LIMIT 50
  `, [req.user.id]);
  res.json(posts);
});

app.delete('/api/posts/:id', auth, (req, res) => {
  const post = get('SELECT * FROM posts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!post) return res.status(403).json({ error: 'Not authorized' });
  run('DELETE FROM likes WHERE post_id = ?', [req.params.id]);
  run('DELETE FROM comments WHERE post_id = ?', [req.params.id]);
  run('DELETE FROM posts WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

// ─── Comment Routes ───────────────────────────────────────────────────────────
app.post('/api/posts/:id/comments', auth, (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return res.status(400).json({ error: 'Content required' });

  run('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)', [req.params.id, req.user.id, content]);
  const comments = all(`
    SELECT c.*, u.username, u.avatar FROM comments c
    JOIN users u ON c.user_id = u.id WHERE c.post_id = ? ORDER BY c.created_at DESC LIMIT 1
  `, [req.params.id]);
  res.json(comments[0] || {});
});

app.get('/api/posts/:id/comments', auth, (req, res) => {
  const comments = all(`
    SELECT c.*, u.username, u.avatar FROM comments c
    JOIN users u ON c.user_id = u.id
    WHERE c.post_id = ? ORDER BY c.created_at ASC
  `, [req.params.id]);
  res.json(comments);
});

// ─── Like Routes ──────────────────────────────────────────────────────────────
app.post('/api/posts/:id/like', auth, (req, res) => {
  try {
    run('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [req.params.id, req.user.id]);
    const count = get('SELECT COUNT(*) as c FROM likes WHERE post_id = ?', [req.params.id])?.c || 0;
    res.json({ liked: true, count });
  } catch {
    run('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [req.params.id, req.user.id]);
    const count = get('SELECT COUNT(*) as c FROM likes WHERE post_id = ?', [req.params.id])?.c || 0;
    res.json({ liked: false, count });
  }
});

// ─── Follow Routes ────────────────────────────────────────────────────────────
app.post('/api/users/:id/follow', auth, (req, res) => {
  if (parseInt(req.params.id) === req.user.id)
    return res.status(400).json({ error: "Can't follow yourself" });
  try {
    run('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)', [req.user.id, req.params.id]);
    res.json({ following: true });
  } catch {
    run('DELETE FROM followers WHERE follower_id = ? AND following_id = ?', [req.user.id, req.params.id]);
    res.json({ following: false });
  }
});

// ─── AI Caption Route (Gemini) ────────────────────────────────────────────────
app.post('/api/ai/caption', auth, async (req, res) => {
  const { topic } = req.body;
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const prompt = `Generate a creative, engaging social media post caption about: "${topic}". Keep it under 200 characters, trendy, and include relevant emojis. Just the caption, no explanation.`;
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    res.json({ caption: text.trim() });
  } catch (e) {
    res.status(500).json({ error: 'AI generation failed: ' + e.message });
  }
});

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
initializeDatabase().then(() => {
  app.listen(PORT, () => console.log(`🚀 Social App running on http://localhost:${PORT}`));
}).catch(e => {
  console.error('Failed to initialize database:', e);
  process.exit(1);
});