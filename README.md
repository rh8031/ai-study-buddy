# AI Study Buddy

AI Study Buddy is a full-stack GenAI web application for students. Users can create an account, log in, ask study questions, receive AI-generated tutoring answers using Google's Gemini API, and manage saved chat history.

## Features

- Professional responsive frontend
- Signup page
- Login page
- Protected dashboard after authentication
- JWT-based authentication
- Password hashing with bcrypt
- SQLite database
- Stores user information: username, email, hashed password
- Gemini API integration
- Create saved AI chat responses
- Read saved chat history
- Update/rename saved chat titles
- Delete saved chats
- Error handling for authentication and API requests

## Tech Stack

Frontend:
- HTML
- CSS
- JavaScript

Backend:
- Node.js
- Express.js

Database:
- SQLite

Authentication:
- bcryptjs for password hashing
- jsonwebtoken for login sessions

AI API:
- Google Gemini API using `@google/generative-ai`

## Database Schema

### users table

| Column | Type | Description |
|---|---|---|
| id | INTEGER PRIMARY KEY AUTOINCREMENT | Unique user ID |
| username | TEXT NOT NULL | User's display name |
| email | TEXT NOT NULL UNIQUE | User's email |
| password | TEXT NOT NULL | Hashed password |
| created_at | DATETIME | Account creation time |

### chats table

| Column | Type | Description |
|---|---|---|
| id | INTEGER PRIMARY KEY AUTOINCREMENT | Unique chat ID |
| user_id | INTEGER NOT NULL | Owner of the chat |
| title | TEXT NOT NULL | Short chat title |
| prompt | TEXT NOT NULL | User's question |
| response | TEXT NOT NULL | AI response |
| created_at | DATETIME | Chat creation time |

## How to Run Locally

1. Install Node.js.

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file by copying `.env.example`.

```bash
cp .env.example .env
```

4. Add your Gemini API key to `.env`.

```env
PORT=5000
JWT_SECRET=change_this_to_any_long_random_secret
GEMINI_API_KEY=your_key_here
```

5. Start the app:

```bash
npm start
```

6. Open:

```text
http://localhost:5000
```

## Test Account

You can create an account from the Sign Up form.

Suggested test login for the professor after deployment:

```text
Email: professor@test.com
Password: password123
```

Create this account through the signup page before submitting.

## Deployment Notes for Render

1. Push this project to GitHub.
2. Go to Render.
3. Create a new Web Service.
4. Connect the GitHub repository.
5. Use these settings:
   - Build Command: `npm install`
   - Start Command: `npm start`
6. Add environment variables:
   - `JWT_SECRET`
   - `GEMINI_API_KEY`
7. Deploy.
8. Submit:
   - GitHub repository URL
   - Render deployed app URL
   - Test username/password

## API Routes

### POST `/api/signup`

Creates a user account.

### POST `/api/login`

Logs in a user and returns a JWT.

### GET `/api/me`

Checks current logged-in user.

### POST `/api/chat`

Sends a prompt to Gemini and saves the response.

### GET `/api/chats`

Reads saved chat history.

### GET `/api/chats/:id`

Reads one saved chat.

### PUT `/api/chats/:id`

Updates a saved chat title.

### DELETE `/api/chats/:id`

Deletes a saved chat.
