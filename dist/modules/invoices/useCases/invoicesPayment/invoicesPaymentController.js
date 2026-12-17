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
exports.InvoicesPaymentController = void 0;
const invoicesPaymentUseCase_1 = require("./invoicesPaymentUseCase");
class InvoicesPaymentController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const { id } = request.user;
            const invoicePaymentUseCase = new invoicesPaymentUseCase_1.InvoicesPaymentUseCase();
            const result = yield invoicePaymentUseCase.execute(id);
            return response.status(200).json(result);
        });
    }
}
exports.InvoicesPaymentController = InvoicesPaymentController;
//# sourceMappingURL=invoicesPaymentController.js.map