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
exports.GetBenefitsController = void 0;
const getBenefitsUseCase_1 = require("./getBenefitsUseCase");
const MKSolutions_1 = require("../../mksolutions/implentations/MKSolutions");
class GetBenefitsController {
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const getBenefitsUseCase = new getBenefitsUseCase_1.GetBenefitsUseCase(new MKSolutions_1.MKSolutions());
            const codcli = request.user.id;
            return response.status(200).json(yield getBenefitsUseCase.execute(codcli));
        });
    }
}
exports.GetBenefitsController = GetBenefitsController;
//# sourceMappingURL=getBenefitsController.js.map