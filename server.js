require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const db = new sqlite3.Database(path.join(__dirname, "data", "app.db"));

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS chats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      response TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);
});

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Missing token." });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

function createToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    JWT_SECRET,
    { expiresIn: "2h" }
  );
}

app.post("/api/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: "Username, email, and password are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    db.run(
      "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
      [username.trim(), email.trim().toLowerCase(), hashedPassword],
      function (err) {
        if (err) {
          if (err.message.includes("UNIQUE")) {
            return res.status(409).json({ message: "Email already exists." });
          }
          return res.status(500).json({ message: "Database error." });
        }

        const user = { id: this.lastID, username, email };
        res.status(201).json({
          message: "Account created.",
          token: createToken(user),
          user
        });
      }
    );
  } catch {
    res.status(500).json({ message: "Server error." });
  }
});

app.post("/api/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  db.get("SELECT * FROM users WHERE email = ?", [email.trim().toLowerCase()], async (err, user) => {
    if (err) return res.status(500).json({ message: "Database error." });
    if (!user) return res.status(401).json({ message: "Invalid email or password." });

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) return res.status(401).json({ message: "Invalid email or password." });

    res.json({
      message: "Login successful.",
      token: createToken(user),
      user: { id: user.id, username: user.username, email: user.email }
    });
  });
});

app.get("/api/me", authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

app.post("/api/chat", authMiddleware, async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || prompt.trim().length < 3) {
      return res.status(400).json({ message: "Please enter a longer question." });
    }

    let aiResponse = "";

    if (!GEMINI_API_KEY) {
      aiResponse = "Demo mode: Add your GEMINI_API_KEY to the .env file to receive real AI answers. Your question was: " + prompt;
    } else {
      const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const result = await model.generateContent(
        `You are AI Study Buddy, a helpful tutoring assistant. Explain clearly and briefly.\n\nStudent question: ${prompt}`
      );

      aiResponse = result.response.text();
    }

    const title = prompt.trim().slice(0, 60);

    db.run(
      "INSERT INTO chats (user_id, title, prompt, response) VALUES (?, ?, ?, ?)",
      [req.user.id, title, prompt, aiResponse],
      function (err) {
        if (err) return res.status(500).json({ message: "Could not save chat." });

        res.status(201).json({
          id: this.lastID,
          title,
          prompt,
          response: aiResponse
        });
      }
    );
  } catch (error) {
    console.error("CHAT ERROR:", error);
    res.status(500).json({
      message: "Gemini API error or server error.",
      error: error.message
    });
  }
});

app.get("/api/chats", authMiddleware, (req, res) => {
  db.all(
    "SELECT id, title, prompt, response, created_at FROM chats WHERE user_id = ? ORDER BY created_at DESC",
    [req.user.id],
    (err, rows) => {
      if (err) return res.status(500).json({ message: "Database error." });
      res.json(rows);
    }
  );
});

app.get("/api/chats/:id", authMiddleware, (req, res) => {
  db.get(
    "SELECT id, title, prompt, response, created_at FROM chats WHERE id = ? AND user_id = ?",
    [req.params.id, req.user.id],
    (err, row) => {
      if (err) return res.status(500).json({ message: "Database error." });
      if (!row) return res.status(404).json({ message: "Chat not found." });
      res.json(row);
    }
  );
});

app.put("/api/chats/:id", authMiddleware, (req, res) => {
  const { title } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ message: "Title is required." });
  }

  db.run(
    "UPDATE chats SET title = ? WHERE id = ? AND user_id = ?",
    [title.trim(), req.params.id, req.user.id],
    function (err) {
      if (err) return res.status(500).json({ message: "Database error." });
      if (this.changes === 0) return res.status(404).json({ message: "Chat not found." });
      res.json({ message: "Chat updated." });
    }
  );
});

app.delete("/api/chats/:id", authMiddleware, (req, res) => {
  db.run(
    "DELETE FROM chats WHERE id = ? AND user_id = ?",
    [req.params.id, req.user.id],
    function (err) {
      if (err) return res.status(500).json({ message: "Database error." });
      if (this.changes === 0) return res.status(404).json({ message: "Chat not found." });
      res.json({ message: "Chat deleted." });
    }
  );
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`AI Study Buddy running on port ${PORT}`);
});
