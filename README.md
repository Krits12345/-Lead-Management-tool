# LeadFlow

LeadFlow is a simple single-screen lead management app. It lets a sales rep see leads, filter them by status, add a new lead, and keep a timeline of discussion notes.

## What is included

- A small Flask backend with SQLite database.
- A single page frontend built with plain HTML, CSS, and JavaScript.
- Add new lead form.
- Lead timeline dialog with notes and follow-up date.
- Status update and overdue follow-up highlight.
- Seed script to add sample leads and notes.

## How to run

1. Open the project folder in your code editor.
2. Copy `.env.example` to `.env` if you want. The default settings work without change.
3. Install Python packages:

   ```bash
   python -m pip install -r requirements.txt
   ```

4. Start the app:

   ```bash
   python app.py
   ```

5. Open your browser at `http://127.0.0.1:5000`.

## How the code works

### Backend (`app.py`)

- The app uses Flask and SQLite.
- When the app starts, it creates the database tables if they do not exist.
- It also creates sample data automatically if the database is empty.
- The backend has API routes:
  - `GET /api/leads` - list leads, with optional filter and search.
  - `POST /api/leads` - add a new lead.
  - `GET /api/leads/<id>` - get lead details and notes.
  - `PUT /api/leads/<id>` - update lead status or follow-up.
  - `POST /api/leads/<id>/notes` - add a discussion note.

### Frontend (`templates/index.html` and `static/app.js`)

- The page shows leads in cards.
- A search box filters by lead name.
- Filter buttons let the user view lead status categories.
- Clicking a lead opens a dialog with full discussion history.
- In the dialog, the user can add a new note, set a follow-up date, and update status.
- The lead list updates immediately after saving.

### Style (`static/style.css`)

- The CSS keeps the app clean and simple.
- Overdue follow-ups show in red.
- The layout works on desktop and smaller screens.

## Docker

To run with Docker Compose:

```bash
docker compose up --build
```

Then open `http://127.0.0.1:5000`.

## Seed data

The `seed.py` file creates sample leads and notes. You can run it manually if needed:

```bash
python seed.py
```

## Notes

- The app is built with only Python and browser JavaScript.
- No login is included.
- The database file is `leads.db` by default.
