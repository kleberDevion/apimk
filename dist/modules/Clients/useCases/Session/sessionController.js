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
exports.SessionController = void 0;
const MKSolutions_1 = require("../../../mksolutions/implentations/MKSolutions");
const jsonwebtoken_1 = require("jsonwebtoken");
class SessionController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const { username, password } = request.body;
            const mkSolutions = new MKSolutions_1.MKSolutions();
            const clientValidation = yield mkSolutions.session(username, password);
            const clientExists = clientValidation.status === 'ERRO';
            if (clientExists) {
                return response.status(200).json({
                    error: true,
                    message: 'Usuário ou senha inválido'
                });
            }
            const document = String(username !== null && username !== void 0 ? username : "").replace(/\D/g, "").slice(0, 20);
            const token = (0, jsonwebtoken_1.sign)(document ? { document } : {}, '3170b377b6e222777c6d23bbb7513651', {
                subject: `${clientValidation.CodigoPessoa}`,
                expiresIn: "1d"
            });
            const result = {
                token
            };
            return response.status(200).json(result);
        });
    }
}
exports.SessionController = SessionController;
//# sourceMappingURL=sessionController.js.map