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
exports.normalizeCpf = exports.RegisterTermsAcceptanceUseCase = void 0;
const AppErrors_1 = require("../../../../errors/AppErrors");
const termsAcceptanceStore_1 = require("./termsAcceptanceStore");
const ALLOWED_ACTIONS = ["read_terms", "understood"];
function normalizeCpf(value) {
    if (typeof value !== "string") {
        return null;
    }
    const digits = value.replace(/\D/g, "").slice(0, 20);
    return digits || null;
}
exports.normalizeCpf = normalizeCpf;
class RegisterTermsAcceptanceUseCase {
    execute({ cpf, termsVersion, termsUrl, action }) {
        return __awaiter(this, void 0, void 0, function* () {
            const normalizedCpf = normalizeCpf(cpf);
            if (!normalizedCpf) {
                throw new AppErrors_1.AppErrors("CPF do cliente não identificado na sessão.", 400);
            }
            if (typeof termsVersion !== "string" || !termsVersion.trim() || termsVersion.trim().length > 50) {
                throw new AppErrors_1.AppErrors("Versão dos termos inválida.", 400);
            }
            if (typeof termsUrl !== "string" || !termsUrl.trim() || termsUrl.trim().length > 500) {
                throw new AppErrors_1.AppErrors("URL dos termos inválida.", 400);
            }
            try {
                const parsedUrl = new URL(termsUrl.trim());
                if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
                    throw new Error("Protocolo não permitido");
                }
            }
            catch (error) {
                throw new AppErrors_1.AppErrors("URL dos termos inválida.", 400);
            }
            if (typeof action !== "string" || !ALLOWED_ACTIONS.includes(action)) {
                throw new AppErrors_1.AppErrors("Ação de aceite inválida.", 400);
            }
            const acceptance = yield (0, termsAcceptanceStore_1.acceptTermsForCpf)({
                cpf: normalizedCpf,
                termsVersion: termsVersion.trim(),
                termsUrl: termsUrl.trim(),
                action,
            });
            if (!acceptance) {
                throw new AppErrors_1.AppErrors("Cliente não habilitado para aceitar os Termos de Uso.", 403);
            }
            if (!acceptance.acceptedAt || !acceptance.termsVersion || !acceptance.termsUrl || !acceptance.action) {
                throw new AppErrors_1.AppErrors("Não foi possível registrar o aceite dos termos.", 500);
            }
            return {
                termsVersion: acceptance.termsVersion,
                termsUrl: acceptance.termsUrl,
                action: acceptance.action,
                acceptedAt: acceptance.acceptedAt,
            };
        });
    }
}
exports.RegisterTermsAcceptanceUseCase = RegisterTermsAcceptanceUseCase;
//# sourceMappingURL=registerTermsAcceptanceUseCase.js.map