-- PostgreSQL (banco dedicado new_terms)
-- Painel administrativo manual: cada CPF cadastrado aqui verá o popup dos Termos de Uso
-- enquanto accepted_at estiver NULL. Ao aceitar, os dados do aceite são preenchidos e o
-- popup deixa de aparecer para esse CPF.
--
-- ATENÇÃO: este script RECRIA a tabela e zera os registros existentes.
DROP TABLE IF EXISTS client_terms_acceptances;

CREATE TABLE client_terms_acceptances (
    id UUID PRIMARY KEY,
    cpf VARCHAR(20) NOT NULL UNIQUE,
    terms_version VARCHAR(50),
    terms_url VARCHAR(500),
    action VARCHAR(30) CHECK (action IN ('read_terms', 'understood')),
    accepted_at TIMESTAMPTZ(6),
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT client_terms_acceptances_acceptance_fields_check CHECK (
        (
            accepted_at IS NULL
            AND action IS NULL
            AND terms_version IS NULL
            AND terms_url IS NULL
        )
        OR (
            accepted_at IS NOT NULL
            AND action IS NOT NULL
            AND terms_version IS NOT NULL
            AND terms_url IS NOT NULL
        )
    )
);

CREATE INDEX IF NOT EXISTS client_terms_acceptances_accepted_at_idx
    ON client_terms_acceptances (accepted_at);
