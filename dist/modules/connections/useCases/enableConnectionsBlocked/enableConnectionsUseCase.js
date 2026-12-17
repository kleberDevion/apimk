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
exports.EnableConnectionsUseCase = void 0;
const MKSolutions_1 = require("../../../mksolutions/implentations/MKSolutions");
class EnableConnectionsUseCase {
    execute(codconnection) {
        return __awaiter(this, void 0, void 0, function* () {
            const mksolutions = new MKSolutions_1.MKSolutions();
            //console.log(codconnection)
            const executeEnableConnection = yield mksolutions.enableConnectionBlock(codconnection);
            const statusError = executeEnableConnection.status === 'ERRO';
            if (statusError) {
                return {
                    message: `Conexão não disponivel para desbloqueio.
                            Entre em contato com o provedor!`
                };
            }
            const statusOK = executeEnableConnection.status === "OK";
            if (statusOK) {
                return { message: `Conexão enviada para o desbloqueio
                                    Aguarde!`
                };
            }
        });
    }
}
exports.EnableConnectionsUseCase = EnableConnectionsUseCase;
//# sourceMappingURL=enableConnectionsUseCase.js.map