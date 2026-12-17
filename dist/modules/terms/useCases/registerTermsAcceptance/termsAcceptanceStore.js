"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.findTermsAcceptanceRecord = exports.registerTermsAcceptanceRecord = void 0;
const crypto_1 = require("crypto");
const pg_1 = require("pg");
const AppErrors_1 = require("../../../../errors/AppErrors");
let pool = null;
let poolConnectionString = "";
function getPool() {
    var _a;
    const connectionString = (_a = process.env.TERMS_DATABASE_URL) === null || _a === void 0 ? void 0 : _a.trim();
    if (!connectionString) {
        throw new AppErrors_1.AppErrors("Serviço de aceite dos termos indisponível.", 503);
    }
    if (!pool || poolConnectionString !== connectionString) {
        if (pool) {
            void pool.end().catch(() => undefined);
        }
        pool = new pg_1.Pool({ connectionString, max: 5 });
        poolConnectionString = connectionString;
        pool.on("error", (error) => {
            console.error("Erro na conexão do banco de aceite dos termos.", error);
        });
    }
    return pool;
}
function mapRow(row) {
    var _a;
    const acceptedAt = row.accepted_at instanceof Date
        ? row.accepted_at.toISOString()
        : new Date(row.accepted_at).toISOString();
    return {
        id: row.id,
        clientId: row.client_id,
        cpf: (_a = row.cpf) !== null && _a !== void 0 ? _a : null,
        termsVersion: row.terms_version,
        termsUrl: row.terms_url,
        action: row.action,
        acceptedAt,
    };
}
function registerTermsAcceptanceRecord(input) {
    var _a;
    return __awaiter(this, void 0, void 0, function* () {
        const client = getPool();
        const id = (0, crypto_1.randomUUID)();
        const inserted = yield client.query(`INSERT INTO client_terms_acceptances
            (id, client_id, cpf, terms_version, terms_url, action)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (client_id, terms_version, action)
         DO UPDATE SET cpf = COALESCE(client_terms_acceptances.cpf, EXCLUDED.cpf)
         RETURNING id, client_id, cpf, terms_version, terms_url, action, accepted_at`, [id, input.clientId, (_a = input.cpf) !== null && _a !== void 0 ? _a : null, input.termsVersion, input.termsUrl, input.action]);
        if (inserted.rows[0]) {
            return mapRow(inserted.rows[0]);
        }
        throw new AppErrors_1.AppErrors("Não foi possível registrar o aceite dos termos.", 500);
    });
}
exports.registerTermsAcceptanceRecord = registerTermsAcceptanceRecord;
function findTermsAcceptanceRecord(input) {
    return __awaiter(this, void 0, void 0, function* () {
        const client = getPool();
        if (input.cpf) {
            yield client.query(`UPDATE client_terms_acceptances
                SET cpf = $3
              WHERE client_id = $1
                AND terms_version = $2
                AND cpf IS NULL`, [input.clientId, input.termsVersion, input.cpf]);
        }
        const result = yield client.query(`SELECT id, client_id, cpf, terms_version, terms_url, action, accepted_at
           FROM client_terms_acceptances
          WHERE client_id = $1
            AND terms_version = $2
          ORDER BY accepted_at DESC, id DESC
          LIMIT 1`, [input.clientId, input.termsVersion]);
        if (!result.rows[0]) {
            return null;
        }
        return mapRow(result.rows[0]);
    });
}
exports.findTermsAcceptanceRecord = findTermsAcceptanceRecord;
//# sourceMappingURL=termsAcceptanceStore.js.map