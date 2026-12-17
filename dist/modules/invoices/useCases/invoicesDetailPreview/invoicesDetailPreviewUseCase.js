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
exports.InvoicesDetailPreviewUseCase = void 0;
const MKSolutions_1 = require("../../../mksolutions/implentations/MKSolutions");
class InvoicesDetailPreviewUseCase {
    execute(codfat, codcli) {
        return __awaiter(this, void 0, void 0, function* () {
            const MkSolutions = new MKSolutions_1.MKSolutions();
            const getPreview = yield MkSolutions.getPreviewPix(codfat, codcli);
            const result = {
                amount: getPreview.valor_cobrar,
                discount: getPreview.valor_desconto,
                amount_fee: getPreview.valor_acrescimo,
            };
            return result;
        });
    }
}
exports.InvoicesDetailPreviewUseCase = InvoicesDetailPreviewUseCase;
//# sourceMappingURL=invoicesDetailPreviewUseCase.js.map