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
exports.InvoiceTextLineController = void 0;
const invoiceTextLineUseCase_1 = require("./invoiceTextLineUseCase");
class InvoiceTextLineController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const { codfat } = request.body;
            const invoiceTextLineUseCase = new invoiceTextLineUseCase_1.InvoiceTextLineUseCase();
            const result = yield invoiceTextLineUseCase.execute(codfat);
            return response.status(200).json(result);
        });
    }
}
exports.InvoiceTextLineController = InvoiceTextLineController;
//# sourceMappingURL=invoiceTextLineController.js.map