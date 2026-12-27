CREATE TABLE members (uid TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('Student','Client')));
--> statement-breakpoint
CREATE TABLE jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL REFERENCES members(uid), title TEXT, cat INTEGER, amount INTEGER, due INTEGER, time INTEGER, description TEXT, level TEXT, winner TEXT, stage INTEGER DEFAULT 0, delivery TEXT);
--> statement-breakpoint
CREATE TABLE offers (ref INTEGER PRIMARY KEY AUTOINCREMENT, job INTEGER REFERENCES jobs(id), student TEXT REFERENCES members(uid), price INTEGER, note TEXT, UNIQUE(job,student));
--> statement-breakpoint
CREATE TABLE bookmarks (job INTEGER REFERENCES jobs(id), student TEXT REFERENCES members(uid), UNIQUE(job,student));
--> statement-breakpoint
CREATE INDEX jobs_owner ON jobs(owner);
--> statement-breakpoint
CREATE INDEX offers_student ON offers(student);
