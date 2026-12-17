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
exports.EnableConnectionsBlockedController = void 0;
const enableConnectionsUseCase_1 = require("./enableConnectionsUseCase");
class EnableConnectionsBlockedController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const { codconnection } = request.body;
            const enableConnectionUseCase = new enableConnectionsUseCase_1.EnableConnectionsUseCase();
            const mensagem = yield enableConnectionUseCase.execute(codconnection);
            return response.status(200).json(mensagem);
        });
    }
}
exports.EnableConnectionsBlockedController = EnableConnectionsBlockedController;
//# sourceMappingURL=enableConnectionsBlockedController.js.map