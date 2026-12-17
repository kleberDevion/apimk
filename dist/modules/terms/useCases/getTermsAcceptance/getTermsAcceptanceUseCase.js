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
exports.GetTermsAcceptanceUseCase = void 0;
const AppErrors_1 = require("../../../../errors/AppErrors");
const registerTermsAcceptanceUseCase_1 = require("../registerTermsAcceptance/registerTermsAcceptanceUseCase");
const termsAcceptanceStore_1 = require("../registerTermsAcceptance/termsAcceptanceStore");
class GetTermsAcceptanceUseCase {
    execute({ clientId, cpf, termsVersion }) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!clientId) {
                throw new AppErrors_1.AppErrors("Cliente não autenticado.", 401);
            }
            if (typeof termsVersion !== "string" || !termsVersion.trim() || termsVersion.trim().length > 50) {
                throw new AppErrors_1.AppErrors("Versão dos termos inválida.", 400);
            }
            const acceptance = yield (0, termsAcceptanceStore_1.findTermsAcceptanceRecord)({
                clientId: String(clientId),
                cpf: (0, registerTermsAcceptanceUseCase_1.normalizeCpf)(cpf),
                termsVersion: termsVersion.trim(),
            });
            if (!acceptance) {
                return {
                    accepted: false,
                    acceptance: null,
                };
            }
            return {
                accepted: true,
                acceptance: {
                    termsVersion: acceptance.termsVersion,
                    termsUrl: acceptance.termsUrl,
                    action: acceptance.action,
                    acceptedAt: acceptance.acceptedAt,
                },
            };
        });
    }
}
exports.GetTermsAcceptanceUseCase = GetTermsAcceptanceUseCase;
//# sourceMappingURL=getTermsAcceptanceUseCase.js.map