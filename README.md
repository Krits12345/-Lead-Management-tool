# LeadFlow

LeadFlow is a lightweight AI-assisted lead management CRM built for sales follow-ups and discussion tracking.

The application helps sales teams manage leads, log conversations, schedule follow-ups, and identify high-risk opportunities from a single dashboard.

---

# Features

## Lead Management

* View all leads in a single dashboard
* Add new leads with company and phone details
* Filter leads by status:

  * New
  * Contacted
  * Qualified
  * Proposal Sent
  * Won
  * Lost
* Search leads by name

## Discussion Timeline

* Open lead details in a timeline dialog
* Add discussion notes and follow-up reminders
* Update lead status directly from the dialog
* Timeline updates instantly after saving

## AI-Inspired Features

* AI follow-up suggestions based on discussion notes
* AI-generated note summaries
* Lead risk detection for overdue or inactive leads
* Mini analytics dashboard with:

  * Total Leads
  * Today's Follow-ups
  * Overdue Leads
  * Conversion Rate

## Authentication

* Login and signup pages
* JWT/localStorage-based authentication
* Protected dashboard routes
* Persistent login sessions

## UI & UX

* Single-screen CRM workflow
* Responsive design for desktop and mobile
* Modern SaaS-style interface
* Overdue follow-ups highlighted visually
* Smooth modal and interaction experience

---

# Tech Stack

## Backend

* Python
* Flask
* SQLite

## Frontend

* HTML
* CSS
* JavaScript

## Other

* JWT Authentication
* Docker

---

# Project Structure

```bash
LeadFlow/
│
├── app.py
├── seed.py
├── requirements.txt
├── docker-compose.yml
├── leads.db
│
├── static/
│   ├── app.js
│   ├── style.css
│
├── templates/
│   ├── index.html
│   ├── login.html
│   ├── signup.html
│
└── README.md
```

---

# Project Flow

## 1. Authentication Flow

* Users can sign up or log in
* JWT token is generated after successful authentication
* Token is stored in localStorage
* Protected routes ensure only authenticated users can access the dashboard

## 2. Lead Dashboard Flow

* Dashboard fetches all leads from Flask APIs
* Leads are displayed as cards
* Users can:

  * search leads
  * filter by status
  * identify overdue/high-risk leads

## 3. Timeline & Notes Flow

* Clicking a lead opens a timeline dialog
* Discussion notes are displayed in reverse chronological order
* Users can:

  * add notes
  * set follow-up reminders
  * update lead status
* Changes update instantly without page refresh

## 4. AI Features Flow

* When a note is added:

  * keyword-based AI logic analyzes note content
  * follow-up suggestions are generated
  * AI summaries are created for long notes
  * risk detection logic flags stale or overdue leads

## 5. Database Flow

* Flask connects to SQLite database
* Tables are automatically created if they do not exist
* Seed data is inserted automatically if database is empty

---

# How the Code Works

## Backend (`app.py`)

* Handles all API routes and database operations
* Uses Flask with SQLite
* Implements JWT authentication
* Creates database tables automatically
* Stores leads, users, and discussion notes
* Provides APIs for:

  * authentication
  * lead management
  * note management
  * status updates

### Authentication APIs

```bash
POST /api/auth/signup
POST /api/auth/login
GET  /api/auth/me
```

### Lead APIs

```bash
GET    /api/leads
POST   /api/leads
GET    /api/leads/<id>
PUT    /api/leads/<id>
POST   /api/leads/<id>/notes
```

---

## Frontend (`templates/` + `static/`)

* Built using HTML, CSS, and vanilla JavaScript
* Fetch API is used for backend communication
* Dashboard dynamically renders leads
* Timeline modal updates instantly after actions
* AI suggestions and summaries are rendered dynamically in the UI

### Main Frontend Files

```bash
templates/
  index.html
  login.html
  signup.html

static/
  app.js
  style.css
```

---

# How to Run

## 1. Clone Repository

```bash
git clone <repo-url>
cd LeadFlow
```

## 2. Install Dependencies

```bash
python -m pip install -r requirements.txt
```

## 3. Start Application

```bash
python app.py
```

## 4. Open Browser

```bash
http://127.0.0.1:5000
```

---

# Docker

Run using Docker Compose:

```bash
docker compose up --build
```

---

# Seed Data

Sample leads and notes are automatically created when the database is empty.

You can also run manually:

```bash
python seed.py
```

---

# Future Improvements

* Voice-to-text discussion logging
* AI-generated outreach emails
* Multi-user collaboration
* Real-time updates with WebSockets
* Advanced lead scoring
* Calendar integrations

---

# Notes

* Built as a lightweight AI-assisted CRM experience
* Uses SQLite for simple local setup
* Designed with focus on clean workflows and usability
* Includes authentication, analytics, and AI-inspired productivity features
* Built using Flask + vanilla JavaScript without frontend frameworks
