-- Goes up by one with "Sign out everywhere". A sign-in made before that stops working.
ALTER TABLE users ADD COLUMN sign_in_round INT NOT NULL DEFAULT 0;
