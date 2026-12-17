-- PostgreSQL (banco dedicado new_terms)
-- O aceite é único por cliente + versão dos termos + ação (read_terms/understood).
CREATE TABLE IF NOT EXISTS client_terms_acceptances (
    id UUID PRIMARY KEY,
    client_id VARCHAR(50) NOT NULL,
    terms_version VARCHAR(50) NOT NULL,
    terms_url VARCHAR(500) NOT NULL,
    action VARCHAR(30) NOT NULL CHECK (action IN ('read_terms', 'understood')),
    accepted_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT client_terms_acceptances_client_version_action_key
        UNIQUE (client_id, terms_version, action)
);

CREATE INDEX IF NOT EXISTS client_terms_acceptances_client_version_idx
    ON client_terms_acceptances (client_id, terms_version);
