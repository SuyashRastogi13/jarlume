-- People who filled in the sign-up form and have not typed the code from their email yet.
-- The account is made only after that. Rows are deleted then, or after a day.
CREATE TABLE signups (
    id              BIGSERIAL PRIMARY KEY,
    token_hash      VARCHAR(64)  NOT NULL UNIQUE, -- of a random text only the browser that signed up has
    code_hash       VARCHAR(64)  NOT NULL,        -- of that text together with the 6-digit code
    email           VARCHAR(255) NOT NULL,
    password_hash   VARCHAR(100) NOT NULL,
    full_name       VARCHAR(100) NOT NULL,
    time_zone       VARCHAR(60)  NOT NULL,
    lang            VARCHAR(5),
    remember        BOOLEAN      NOT NULL,
    reminder_emails BOOLEAN      NOT NULL,
    tries           INT          NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL
);
CREATE INDEX idx_signups_email ON signups (email, created_at DESC);
