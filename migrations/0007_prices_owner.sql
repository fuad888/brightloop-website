-- A team member's own price rows (e.g. Namina's interior-design rates), kept out of BrightLoop's
-- own pricing grid/chatbot prompt the same way services.owner_user_id already scopes services.
ALTER TABLE prices ADD COLUMN owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
