# Mini Social Media Platform

> A full-stack social media web application built with Node.js, Express, SQLite, and Google Gemini AI.

---
## Website Preview

[!Dashboard](social_media_plateform.png)

---

## 📖 Overview

Pulse is a modern mini social media platform where users can:

- Sign up and log in securely
- Create and delete posts
- Follow other users
- Like and comment on posts
- Explore trending content
- Generate AI-powered captions using Google Gemini

Built with:

- **Node.js**
- **Express.js**
- **SQLite**
- **Vanilla JavaScript**
- **Google Gemini AI**

---

# ✨ Features

## 🔐 User Authentication

- Secure user registration and login
- JWT-based authentication
- Password hashing using bcrypt

---

## 👤 User Profiles

- Custom bio support
- Auto-generated avatars
- Followers and following counts

---

## 📝 Posts

- Create posts instantly
- Delete your own posts
- Personalized social feed

---

## ❤️ Likes

- Like and unlike posts
- Real-time engagement system

---

## 💬 Comments

- Add comments to posts
- Threaded discussion support

---

## 👥 Follow System

- Follow/unfollow users
- Build your personalized network

---

## 🔍 Explore

- Discover trending posts
- Search users by username

---

## 🤖 AI Caption Generator

Generate smart captions using **Google Gemini 1.5 Flash AI**.

---

# 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express.js |
| Database | Sql.js (Pure JS SQLite) |
| Auth | JWT + bcryptjs |
| AI | Google Gemini 1.5 Flash |
| Frontend | HTML, CSS, Vanilla JavaScript |

---

# 📋 Prerequisites

Before running the project, make sure you have:
- Node.js → https://nodejs.org
- Gemini API Key → https://aistudio.google.com/app/apikey

---

# 🚀 Getting Started

## 1️⃣ Clone the Repository

```bash
git clone https://github.com/mgmangesh999/Code_Alpha_Social_Media_Plateform.git

cd Code_Alpha_Social_Media_Plateform
```

---

## 2️⃣ Install Dependencies

```bash
npm install
```

---

## 3️⃣ Configure Gemini API Key

### Mac / Linux

```bash
export GEMINI_API_KEY=your_key_here
```

### Windows Command Prompt

```bash
set GEMINI_API_KEY=your_key_here && node server.js
```

### Windows PowerShell

```powershell
$env:GEMINI_API_KEY="your_key_here"; node server.js
```

### Alternative Method

You can also directly paste your API key inside:

```js
server.js
```

---

## 4️⃣ Start the Server

```bash
node server.js
```

### Run with Auto Reload

```bash
npm run dev
```

---

## 5️⃣ Open in Browser

```txt
http://localhost:3000
```

---

# 📁 Project Structure

```bash
pulse-social/
│
├── server.js          # Express server + API routes
├── package.json       # Dependencies and scripts
├── social.db          # SQLite database (auto-created)
│
└── public/
    ├── index.html     # Main frontend UI
    ├── style.css      # Styling
    └── app.js         # Frontend logic
```

---

# 📡 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/register` | Register new user |
| POST | `/api/login` | Login user |
| GET | `/api/users/:username` | Get user profile |
| PUT | `/api/users/profile` | Update bio |
| GET | `/api/users/search/:q` | Search users |
| POST | `/api/posts` | Create post |
| GET | `/api/posts/feed` | Personalized feed |
| GET | `/api/posts/explore` | Trending posts |
| DELETE | `/api/posts/:id` | Delete post |
| POST | `/api/posts/:id/like` | Toggle like |
| GET | `/api/posts/:id/comments` | Get comments |
| POST | `/api/posts/:id/comments` | Add comment |
| POST | `/api/users/:id/follow` | Follow/unfollow user |
| POST | `/api/ai/caption` | Generate AI caption |

---

# 🗄️ Database Schema

| Table | Key Columns |
|---|---|
| users | `id`, `username`, `email`, `password`, `bio`, `avatar` |
| posts | `id`, `user_id`, `content`, `created_at` |
| comments | `id`, `post_id`, `user_id`, `content` |
| likes | `id`, `post_id`, `user_id` |
| followers | `id`, `follower_id`, `following_id` |

---

# 🔒 Security Notes

- Passwords are securely hashed using **bcrypt**
- JWT tokens protect authenticated routes
- Never expose your Gemini API key publicly
- Always use environment variables for secrets

---

# 📄 .gitignore

Create a `.gitignore` file and add:

```gitignore
node_modules/
social.db
.env
```

---

# 🤝 Contributing

Contributions are welcome!

If you would like to improve this project:

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Open a Pull Request

For major changes, please open an issue first to discuss your ideas.

---

# 📜 License

This project is licensed under the **MIT License**.

Free to use, modify, and distribute.

---

# ❤️ Author
Mangesh
   
