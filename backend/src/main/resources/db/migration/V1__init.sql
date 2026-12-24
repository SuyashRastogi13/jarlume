-- One row per account. Deleting it deletes everything below through ON DELETE CASCADE.
CREATE TABLE users (
    id               BIGSERIAL PRIMARY KEY,
    email            VARCHAR(255) NOT NULL,
    password_hash    VARCHAR(100) NOT NULL,
    full_name        VARCHAR(100) NOT NULL,
    time_zone        VARCHAR(60)  NOT NULL DEFAULT 'UTC',
    summary_emails   BOOLEAN      NOT NULL DEFAULT TRUE, -- the month-end summary
    reminder_emails  BOOLEAN      NOT NULL DEFAULT FALSE, -- renewals and bills; only with the person's permission
    reminders_on     DATE,                               -- the last day reminders were looked at
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_users_email ON users (lower(email));

-- One-time password reset links. Only a SHA-256 hash of the token is stored,
-- so someone who reads the database can't use the links.
CREATE TABLE password_reset_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_password_reset_tokens_user ON password_reset_tokens (user_id, created_at DESC);

-- A person's settings, accounts, bills, subscriptions, loans, jars and so on.
-- version goes up by one with every save, so two devices can't overwrite each other.
CREATE TABLE books (
    user_id    BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    version    BIGINT      NOT NULL DEFAULT 0,
    last_mark  VARCHAR(40),            -- names the last save, for a website whose reply got lost
    data       JSONB,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every expense. Amounts are in rupees, whatever currency the person sees.
CREATE TABLE expenses (
    user_id    BIGINT         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    id         BIGINT         NOT NULL,
    spent_on   DATE           NOT NULL,
    amount     NUMERIC(20, 4) NOT NULL CHECK (amount > 0),
    category   VARCHAR(12)    NOT NULL,
    sub        VARCHAR(40),             -- one of the person's own categories
    account_id BIGINT,
    is_need    BOOLEAN,                 -- null = decided by the category
    note       VARCHAR(300)   NOT NULL DEFAULT '',
    PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_expenses_day ON expenses (user_id, spent_on);

-- Each person gets each month's summary once, and each reminder once.
CREATE TABLE summary_log (
    user_id BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    period  CHAR(7)     NOT NULL, -- e.g. 2026-12
    sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, period)
);
CREATE TABLE reminder_log (
    user_id BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    item    VARCHAR(40) NOT NULL, -- "plan-4" or "card-3"
    due_on  DATE        NOT NULL,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, item, due_on)
);

-- A summary someone chose to share: the totals at that moment, behind a random link.
CREATE TABLE shares (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    slug       VARCHAR(24) NOT NULL UNIQUE,
    period     CHAR(7)     NOT NULL,
    data       JSONB       NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_shares_user ON shares (user_id, created_at DESC);

-- What one unit of each currency costs in rupees, one row per day.
CREATE TABLE exchange_rates (
    day    DATE PRIMARY KEY,
    rupees JSONB NOT NULL
);
