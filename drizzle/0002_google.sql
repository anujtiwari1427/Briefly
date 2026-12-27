CREATE TABLE google_links (subject TEXT PRIMARY KEY, member TEXT UNIQUE NOT NULL REFERENCES members(uid));
--> statement-breakpoint
CREATE TRIGGER prevent_duplicate_google BEFORE INSERT ON members
WHEN NEW.uid LIKE 'google:%' AND EXISTS (SELECT 1 FROM google_links WHERE subject=substr(NEW.uid,8))
BEGIN SELECT RAISE(ABORT, 'Already linked'); END;
