import {randomUUID} from "crypto";
import {Pool, QueryResultRow} from "pg";
import {AppErrors} from "../../../../errors/AppErrors";

export interface TermsAcceptanceRecord {
    id: string;
    clientId: string;
    cpf: string | null;
    termsVersion: string;
    termsUrl: string;
    action: string;
    acceptedAt: string;
}

interface TermsAcceptanceRow extends QueryResultRow {
    id: string;
    client_id: string;
    cpf: string | null;
    terms_version: string;
    terms_url: string;
    action: string;
    accepted_at: Date | string;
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

function mapRow(row: TermsAcceptanceRow): TermsAcceptanceRecord {
    const acceptedAt = row.accepted_at instanceof Date
        ? row.accepted_at.toISOString()
        : new Date(row.accepted_at).toISOString();

    return {
        id: row.id,
        clientId: row.client_id,
        cpf: row.cpf ?? null,
        termsVersion: row.terms_version,
        termsUrl: row.terms_url,
        action: row.action,
        acceptedAt,
    };
}

export async function registerTermsAcceptanceRecord(input: {
    clientId: string;
    cpf?: string | null;
    termsVersion: string;
    termsUrl: string;
    action: string;
}): Promise<TermsAcceptanceRecord> {
    const client = getPool();
    const id = randomUUID();

    const inserted = await client.query<TermsAcceptanceRow>(
        `INSERT INTO client_terms_acceptances
            (id, client_id, cpf, terms_version, terms_url, action)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (client_id, terms_version, action)
         DO UPDATE SET cpf = COALESCE(client_terms_acceptances.cpf, EXCLUDED.cpf)
         RETURNING id, client_id, cpf, terms_version, terms_url, action, accepted_at`,
        [id, input.clientId, input.cpf ?? null, input.termsVersion, input.termsUrl, input.action],
    );

    if (inserted.rows[0]) {
        return mapRow(inserted.rows[0]);
    }

    throw new AppErrors("Não foi possível registrar o aceite dos termos.", 500);
}

export async function findTermsAcceptanceRecord(input: {
    clientId: string;
    cpf?: string | null;
    termsVersion: string;
}): Promise<TermsAcceptanceRecord | null> {
    const client = getPool();

    if (input.cpf) {
        await client.query(
            `UPDATE client_terms_acceptances
                SET cpf = $3
              WHERE client_id = $1
                AND terms_version = $2
                AND cpf IS NULL`,
            [input.clientId, input.termsVersion, input.cpf],
        );
    }

    const result = await client.query<TermsAcceptanceRow>(
        `SELECT id, client_id, cpf, terms_version, terms_url, action, accepted_at
           FROM client_terms_acceptances
          WHERE client_id = $1
            AND terms_version = $2
          ORDER BY accepted_at DESC, id DESC
          LIMIT 1`,
        [input.clientId, input.termsVersion],
    );

    if (!result.rows[0]) {
        return null;
    }

    return mapRow(result.rows[0]);
}
