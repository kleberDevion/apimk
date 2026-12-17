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
exports.RegisterTermsAcceptanceController = void 0;
const registerTermsAcceptanceUseCase_1 = require("./registerTermsAcceptanceUseCase");
class RegisterTermsAcceptanceController {
    handle(request, response) {
        var _a;
        return __awaiter(this, void 0, void 0, function* () {
            const { termsVersion, termsUrl, action } = (_a = request.body) !== null && _a !== void 0 ? _a : {};
            const registerTermsAcceptanceUseCase = new registerTermsAcceptanceUseCase_1.RegisterTermsAcceptanceUseCase();
            const acceptance = yield registerTermsAcceptanceUseCase.execute({
                clientId: request.user.id,
                cpf: request.user.document,
                termsVersion,
                termsUrl,
                action,
            });
            return response.status(200).json({
                error: false,
                acceptance,
            });
        });
    }
}
exports.RegisterTermsAcceptanceController = RegisterTermsAcceptanceController;
//# sourceMappingURL=registerTermsAcceptanceController.js.map