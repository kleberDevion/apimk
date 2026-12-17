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
exports.InvoicePdfController = void 0;
const invoicePdfUseCase_1 = require("./invoicePdfUseCase");
class InvoicePdfController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const { codfat } = request.body;
            const invoicesPdfUseCase = new invoicePdfUseCase_1.InvoicePdfUseCase();
            const result = yield invoicesPdfUseCase.execute(codfat);
            return response.status(200).json({ url: result });
        });
    }
}
exports.InvoicePdfController = InvoicePdfController;
//# sourceMappingURL=InvoicePdfController.js.map