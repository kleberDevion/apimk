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
exports.CustomerContractsUseCase = void 0;
const AppErrors_1 = require("../../../../errors/AppErrors");
const prismadb_1 = require("../../../../database/prismadb");
const MKSolutions_1 = require("../../../mksolutions/implentations/MKSolutions");
class CustomerContractsUseCase {
    execute(codcli) {
        return __awaiter(this, void 0, void 0, function* () {
            const newcodcli = parseInt(codcli);
            const contractsPendents = [];
            const contractsReturn = [];
            const requestApi = new MKSolutions_1.MKSolutions();
            const services = yield requestApi.getContracts(codcli);
            const contractsActives = yield prismadb_1.prisma.mk_contratos.findMany({
                where: {
                    cliente: newcodcli,
                    cancelado: 'N'
                },
                select: {
                    codcontrato: true
                }
            });
            if (!contractsActives) {
                throw new AppErrors_1.AppErrors("Não há contratos para Ativos", 202);
            }
            yield Promise.all(contractsActives.map((contractsActive) => __awaiter(this, void 0, void 0, function* () {
                const codContrato = contractsActive.codcontrato;
                const findContractPendentSignature = yield prismadb_1.prisma.mk_contratos_gerados.findFirst({
                    where: {
                        contrato: codContrato,
                        status: 1,
                    },
                    select: {
                        contrato: true,
                    }
                });
                if (findContractPendentSignature) {
                    contractsPendents.push(findContractPendentSignature);
                }
            })));
            if (contractsPendents.length === 0) {
                throw new AppErrors_1.AppErrors("Não há contratos para assinar", 202);
            }
            yield Promise.all(contractsPendents.map((contractsPendentSignature) => __awaiter(this, void 0, void 0, function* () {
                const codContract = contractsPendentSignature.contrato;
                const infoContract = services.find((data) => data.codcontrato === codContract);
                if (infoContract) {
                    contractsReturn.push(infoContract);
                }
            })));
            return contractsReturn;
        });
    }
}
exports.CustomerContractsUseCase = CustomerContractsUseCase;
//# sourceMappingURL=customerContractsUseCase.js.map