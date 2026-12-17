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
exports.GetTermsAcceptanceController = void 0;
const getTermsAcceptanceUseCase_1 = require("./getTermsAcceptanceUseCase");
class GetTermsAcceptanceController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const { termsVersion } = request.query;
            const getTermsAcceptanceUseCase = new getTermsAcceptanceUseCase_1.GetTermsAcceptanceUseCase();
            const result = yield getTermsAcceptanceUseCase.execute({
                clientId: request.user.id,
                cpf: request.user.document,
                termsVersion,
            });
            return response.status(200).json(Object.assign({ error: false }, result));
        });
    }
}
exports.GetTermsAcceptanceController = GetTermsAcceptanceController;
//# sourceMappingURL=getTermsAcceptanceController.js.map