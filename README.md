# Uptime Monitoring Dashboard

A simple uptime monitoring dashboard similar to Uptime Kuma, built with Node.js, Express, React, and Next.js.

## Features

- Admin authentication with default admin user (username: admin, password: admin123)
- Dashboard to view monitor statuses
- Add, edit, and delete monitors
- Automatic background monitoring of URLs
- SQLite database for persistence

## Setup Instructions

1. Install dependencies:
   ```
   npm run install:all
   ```

2. Start the development server:
   ```
   npm run dev
   ```

   This will start both the backend server on port 5000 and the frontend on port 3000.

3. Open your browser and go to `http://localhost:3000`

4. Login with username `admin` and password `admin123`

## Project Structure

- `backend/`: Node.js Express server
- `frontend/`: Next.js React application
- `uptime.db`: SQLite database (created automatically)

## API Endpoints

- `POST /api/auth/login`: Login
- `GET /api/monitors`: Get all monitors
- `POST /api/monitors`: Add a new monitor
- `PUT /api/monitors/:id`: Update a monitor
- `DELETE /api/monitors/:id`: Delete a monitor

## Notes

- The backend runs background checks using cron jobs based on the monitor interval.
- Status is updated to 'up' or 'down' after each check.
- Default admin user is created on first run.