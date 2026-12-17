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
exports.acceptTermsForCpf = exports.findTermsAcceptanceByCpf = void 0;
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
function toIso(value) {
    if (value === null) {
        return null;
    }
    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
function mapRow(row) {
    return {
        id: row.id,
        cpf: row.cpf,
        termsVersion: row.terms_version,
        termsUrl: row.terms_url,
        action: row.action,
        acceptedAt: toIso(row.accepted_at),
        createdAt: toIso(row.created_at),
    };
}
const SELECT_FIELDS = "id, cpf, terms_version, terms_url, action, accepted_at, created_at";
function findTermsAcceptanceByCpf(cpf) {
    return __awaiter(this, void 0, void 0, function* () {
        const client = getPool();
        const result = yield client.query(`SELECT ${SELECT_FIELDS}
           FROM client_terms_acceptances
          WHERE cpf = $1
          LIMIT 1`, [cpf]);
        if (!result.rows[0]) {
            return null;
        }
        return mapRow(result.rows[0]);
    });
}
exports.findTermsAcceptanceByCpf = findTermsAcceptanceByCpf;
function acceptTermsForCpf(input) {
    return __awaiter(this, void 0, void 0, function* () {
        const client = getPool();
        const updated = yield client.query(`UPDATE client_terms_acceptances
            SET accepted_at = CURRENT_TIMESTAMP,
                terms_version = $2,
                terms_url = $3,
                action = $4,
                updated_at = CURRENT_TIMESTAMP
          WHERE cpf = $1
            AND accepted_at IS NULL
          RETURNING ${SELECT_FIELDS}`, [input.cpf, input.termsVersion, input.termsUrl, input.action]);
        if (updated.rows[0]) {
            return mapRow(updated.rows[0]);
        }
        const existing = yield client.query(`SELECT ${SELECT_FIELDS}
           FROM client_terms_acceptances
          WHERE cpf = $1
          LIMIT 1`, [input.cpf]);
        if (existing.rows[0]) {
            return mapRow(existing.rows[0]);
        }
        return null;
    });
}
exports.acceptTermsForCpf = acceptTermsForCpf;
//# sourceMappingURL=termsAcceptanceStore.js.map