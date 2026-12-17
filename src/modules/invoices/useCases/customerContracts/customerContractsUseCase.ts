import {AppErrors} from "../../../../errors/AppErrors";
import {prisma} from "../../../../database/prismadb";
import {IFindContracts} from "../../../mksolutions/dtos/IFindContracts";
import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";
import {IGetContracts} from "../../../mksolutions/dtos/IGetContracts";

class CustomerContractsUseCase{
    async execute(codcli: string){

        const newcodcli = parseInt(codcli);
        const contractsPendents: IFindContracts[] = [];
        const contractsReturn: IGetContracts[] = [];
        const requestApi = new MKSolutions();
        const services = await requestApi.getContracts(codcli);


        const contractsActives = await prisma.mk_contratos.findMany({
            where: {
                cliente: newcodcli,
                cancelado: 'N'
            },
            select:{
                codcontrato: true
            }
        });

        if (!contractsActives){
           throw new AppErrors("Não há contratos para Ativos", 202);
        }

        await Promise.all(contractsActives.map(async (contractsActive) => {
             const codContrato = contractsActive.codcontrato;

             const findContractPendentSignature = await prisma.mk_contratos_gerados.findFirst({
                 where: {
                     contrato: codContrato,
                     status: 1,
                 },
                 select: {
                     contrato: true,
                 }
             });

             if (findContractPendentSignature) {
                 contractsPendents.push(findContractPendentSignature)
             }
         }));

        if (contractsPendents.length === 0){
            throw new AppErrors("Não há contratos para assinar", 202);
        }

        await Promise.all(contractsPendents.map(async (contractsPendentSignature) => {
            const codContract = contractsPendentSignature.contrato
            const infoContract = services.find((data) => data.codcontrato === codContract)

            if (infoContract){
                contractsReturn.push(infoContract);
            }
        }))

        return contractsReturn
    }
}

export {CustomerContractsUseCase}
