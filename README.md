# Notes App

A simple, responsive Notes App with email + password authentication, JWT sessions, and MongoDB Atlas persistence.

## Features

- **Email + Password Auth with JWT**: Register or sign in with email and password (`bcryptjs` password hashing, 7-day signed JWT sessions).
- **MongoDB Atlas Persistence**: Notes/messages are scoped to the authenticated user and stored in MongoDB Atlas (`notes_app` database).
- **Simple Writing Workspace**: Create, edit, auto-save/manual-save (`Ctrl+S`), pin important notes, tag notes, search (`/` shortcut), and delete safely with inline confirmation.
- **Vercel-Ready**: Includes `api/index.js` serverless entry and `vercel.json` routing alongside local Express + Vite dev setup.

## Project Structure

- `client/` — React + Vite frontend
- `server/` — Express API, JWT auth middleware, Mongoose `User` and `Note` models
- `api/index.js` — Vercel Serverless Function entrypoint

## Environment Setup

Copy `server/.env.example` to `server/.env` and set your values:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/
MONGO_DB_NAME=notes_app
JWT_SECRET=<long-random-secret>
CLIENT_ORIGIN=http://localhost:5173
```

## Running Locally

```bash
# Install root, server, and client dependencies
npm run install:all

# Start Express API (http://localhost:5000)
npm run dev:server

# In another terminal, start Vite frontend (http://localhost:5173)
npm run dev:client
```

## API Endpoints

- `GET /api/health` — Server and MongoDB Atlas connection status
- `POST /api/auth/register` — Create an account (`name`, `email`, `password`) and return JWT
- `POST /api/auth/login` — Authenticate with `email` and `password` and return JWT
- `GET /api/auth/me` — Verify JWT and fetch current user profile
- `GET /api/notes` — List notes for the signed-in user (supports `?q=`, `?tag=`, `?pinned=true`)
- `POST /api/notes` — Create a new note (`title`, `content`, `tag`, `pinned`)
- `PATCH /api/notes/:id` — Update a note
- `DELETE /api/notes/:id` — Delete a note
