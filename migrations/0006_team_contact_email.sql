-- A member's own contact email, shown only inside their own Team page profile detail — never on
-- the grid, never anywhere else. Not "email": users has no login-email column, and this must stay
-- unambiguous if one is ever added.
ALTER TABLE team_profiles ADD COLUMN contact_email TEXT NOT NULL DEFAULT '';
