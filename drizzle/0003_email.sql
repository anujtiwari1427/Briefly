CREATE TABLE email_links (subject TEXT PRIMARY KEY, member TEXT UNIQUE NOT NULL REFERENCES members(uid));
--> statement-breakpoint
CREATE TRIGGER prevent_duplicate_email BEFORE INSERT ON members
WHEN NEW.uid LIKE 'email:%' AND EXISTS (SELECT 1 FROM email_links WHERE subject=substr(NEW.uid,7))
BEGIN SELECT RAISE(ABORT, 'Already linked'); END;
