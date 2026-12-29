-- One monthly amount that several people use together, each from their own account.
CREATE TABLE budgets (
    id             BIGSERIAL PRIMARY KEY,
    name           VARCHAR(40)    NOT NULL,
    amount         NUMERIC(20, 4) NOT NULL CHECK (amount > 0), -- for one month, in rupees
    invite         VARCHAR(24) UNIQUE,                         -- the end of the invitation link
    invite_expires TIMESTAMPTZ,
    created_at     TIMESTAMPTZ    NOT NULL DEFAULT now()
);

-- The person with the lowest id is in charge of the budget, so when they go the next one takes over.
CREATE TABLE budget_members (
    id        BIGSERIAL PRIMARY KEY,
    budget_id BIGINT      NOT NULL REFERENCES budgets (id) ON DELETE CASCADE,
    user_id   BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (budget_id, user_id)
);
CREATE INDEX idx_budget_members_user ON budget_members (user_id);

-- What was spent from it. When someone deletes their account the amounts stay, without their name.
CREATE TABLE budget_spends (
    id         BIGSERIAL PRIMARY KEY,
    budget_id  BIGINT         NOT NULL REFERENCES budgets (id) ON DELETE CASCADE,
    user_id    BIGINT REFERENCES users (id) ON DELETE SET NULL,
    spent_on   DATE           NOT NULL,
    amount     NUMERIC(20, 4) NOT NULL CHECK (amount > 0),
    category   VARCHAR(12)    NOT NULL,
    note       VARCHAR(60)    NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ    NOT NULL DEFAULT now()
);
CREATE INDEX idx_budget_spends_day ON budget_spends (budget_id, spent_on);
CREATE INDEX idx_budget_spends_user ON budget_spends (user_id);

-- A budget nobody is in any more goes away, also when the last person deletes their account.
CREATE FUNCTION remove_empty_budget() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM budgets b WHERE b.id = OLD.budget_id
        AND NOT EXISTS (SELECT 1 FROM budget_members m WHERE m.budget_id = b.id);
    RETURN NULL;
END $$;
CREATE TRIGGER budget_members_gone AFTER DELETE ON budget_members
    FOR EACH ROW EXECUTE FUNCTION remove_empty_budget();
