import sqlite3
from datetime import datetime, timezone

def seed(database='leads.db'):
    conn = sqlite3.connect(database)
    conn.execute('PRAGMA foreign_keys = ON')
    cursor = conn.cursor()

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS leads (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            company TEXT,
            phone TEXT,
            status TEXT NOT NULL DEFAULT 'New',
            followup_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            lead_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            followup_at TEXT,
            FOREIGN KEY (lead_id) REFERENCES leads(id)
        )
    ''')

    now = datetime.now(timezone.utc).isoformat()
    leads = [
        ('Sarah Connor', 'Acme Corp', '555-0199', 'Proposal Sent', '2026-05-10T14:00:00'),
        ('Hank Scorpio', 'Globex', '555-0211', 'New', None),
        ('Bill Lumbergh', 'Initech', '555-0188', 'Contacted', None),
        ('Bruce Wayne', 'Wayne Ent', '555-0107', 'Won', None),
        ('Diana Prince', 'Themyscira Labs', '555-0145', 'Qualified', '2026-05-09T09:00:00'),
    ]

    lead_ids = []
    for name, company, phone, status, followup_at in leads:
        cursor.execute(
            'INSERT INTO leads (name, company, phone, status, followup_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            (name, company, phone, status, followup_at, now, now),
        )
        lead_ids.append(cursor.lastrowid)

    notes = [
        (lead_ids[0], 'Sent pricing tier PDF. Said she would review with her boss.', now, '2026-05-10T14:00:00'),
        (lead_ids[1], 'Inbound lead from website contact form.', now, None),
        (lead_ids[2], 'Left a voicemail with his assistant.', now, None),
        (lead_ids[3], 'Contract signed! Sending welcome package.', now, None),
        (lead_ids[4], 'Qualified after discovery call. Needs follow-up for product demo.', now, '2026-05-09T09:00:00'),
    ]

    cursor.executemany(
        'INSERT INTO notes (lead_id, content, created_at, followup_at) VALUES (?, ?, ?, ?)',
        notes,
    )

    conn.commit()
    conn.close()
    print('Seed data inserted into', database)

if __name__ == '__main__':
    seed()
