-- Project type: "client" projects appear under /projects; "personal" projects only on the About page.
ALTER TABLE projects ADD COLUMN kind TEXT NOT NULL DEFAULT 'client' CHECK (kind IN ('client','personal'));
