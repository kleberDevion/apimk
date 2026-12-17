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
exports.GetBenefitsUseCase = void 0;
class GetBenefitsUseCase {
    constructor(mkSolutions) {
        this.mkSolutions = mkSolutions;
    }
    execute(codcli) {
        return __awaiter(this, void 0, void 0, function* () {
            const result = [];
            const findMedicine = yield this.medicine(codcli);
            const youTv = yield this.youTv(codcli);
            if (findMedicine)
                result.push(findMedicine);
            if (youTv)
                result.push(youTv);
            return result;
        });
    }
    medicine(codcli) {
        return __awaiter(this, void 0, void 0, function* () {
            const verifyRegister = false;
            if (verifyRegister) {
                return {
                    name: 'TITULAR',
                    codcontrato: 30,
                    statusPool: "aguardando ativação",
                    statusService: true,
                };
            }
            const dataContracts = yield this.mkSolutions.getContracts(codcli);
            const validPlan = ['VIDEOMEDICINA - TITULAR', 'VIDEOMEDICINA - DEPENDENTE'];
            const contractsHolder = dataContracts.filter(data => validPlan.includes(data.plano_acesso.trim()))
                .map(data => ({
                name: data.plano_acesso,
                codcontrato: data.codcontrato,
                statusPoll: null,
                statusService: false,
            }));
            if (!contractsHolder) {
                return null;
            }
            return contractsHolder;
        });
    }
    youTv(codcli) {
        return __awaiter(this, void 0, void 0, function* () {
            const dataContracts = yield this.mkSolutions.getContracts(codcli);
            return null;
        });
    }
}
exports.GetBenefitsUseCase = GetBenefitsUseCase;
//# sourceMappingURL=getBenefitsUseCase.js.map