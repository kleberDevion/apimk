import {Pool, QueryResultRow} from "pg";
import {AppErrors} from "../../../../errors/AppErrors";

export interface TermsAcceptanceRecord {
    id: string;
    cpf: string;
    termsVersion: string | null;
    termsUrl: string | null;
    action: string | null;
    acceptedAt: string | null;
    createdAt: string;
}

interface TermsAcceptanceRow extends QueryResultRow {
    id: string;
    cpf: string;
    terms_version: string | null;
    terms_url: string | null;
    action: string | null;
    accepted_at: Date | string | null;
    created_at: Date | string;
}

let pool: Pool | null = null;
let poolConnectionString = "";

function getPool(): Pool {
    const connectionString = process.env.TERMS_DATABASE_URL?.trim();

    if (!connectionString) {
        throw new AppErrors("Serviço de aceite dos termos indisponível.", 503);
    }

    if (!pool || poolConnectionString !== connectionString) {
        if (pool) {
            void pool.end().catch(() => undefined);
        }

        pool = new Pool({connectionString, max: 5});
        poolConnectionString = connectionString;
        pool.on("error", (error) => {
            console.error("Erro na conexão do banco de aceite dos termos.", error);
        });
    }

    return pool;
}

function toIso(value: Date | string | null): string | null {
    if (value === null) {
        return null;
    }

    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapRow(row: TermsAcceptanceRow): TermsAcceptanceRecord {
    return {
        id: row.id,
        cpf: row.cpf,
        termsVersion: row.terms_version,
        termsUrl: row.terms_url,
        action: row.action,
        acceptedAt: toIso(row.accepted_at),
        createdAt: toIso(row.created_at) as string,
    };
}

const SELECT_FIELDS = "id, cpf, terms_version, terms_url, action, accepted_at, created_at";

export async function findTermsAcceptanceByCpf(cpf: string): Promise<TermsAcceptanceRecord | null> {
    const client = getPool();
    const result = await client.query<TermsAcceptanceRow>(
        `SELECT ${SELECT_FIELDS}
           FROM client_terms_acceptances
          WHERE cpf = $1
          LIMIT 1`,
        [cpf],
    );

    if (!result.rows[0]) {
        return null;
    }

    return mapRow(result.rows[0]);
}

export async function acceptTermsForCpf(input: {
    cpf: string;
    termsVersion: string;
    termsUrl: string;
    action: string;
}): Promise<TermsAcceptanceRecord | null> {
    const client = getPool();

    const updated = await client.query<TermsAcceptanceRow>(
        `UPDATE client_terms_acceptances
            SET accepted_at = CURRENT_TIMESTAMP,
                terms_version = $2,
                terms_url = $3,
                action = $4,
                updated_at = CURRENT_TIMESTAMP
          WHERE cpf = $1
            AND accepted_at IS NULL
          RETURNING ${SELECT_FIELDS}`,
        [input.cpf, input.termsVersion, input.termsUrl, input.action],
    );

    if (updated.rows[0]) {
        return mapRow(updated.rows[0]);
    }

    const existing = await client.query<TermsAcceptanceRow>(
        `SELECT ${SELECT_FIELDS}
           FROM client_terms_acceptances
          WHERE cpf = $1
          LIMIT 1`,
        [input.cpf],
    );

    if (existing.rows[0]) {
        return mapRow(existing.rows[0]);
    }

    return null;
}
