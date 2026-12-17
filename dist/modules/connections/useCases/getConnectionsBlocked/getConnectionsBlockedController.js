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
exports.GetConnectionsBlockedController = void 0;
const getConnectionsUseCases_1 = require("./getConnectionsUseCases");
class GetConnectionsBlockedController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const codcli = request.user.id;
            const getConnectionsUseCase = new getConnectionsUseCases_1.GetConnectionsUseCases();
            const conexoes = yield getConnectionsUseCase.execute(codcli);
            return response.status(200).json([conexoes]);
        });
    }
}
exports.GetConnectionsBlockedController = GetConnectionsBlockedController;
//# sourceMappingURL=getConnectionsBlockedController.js.map