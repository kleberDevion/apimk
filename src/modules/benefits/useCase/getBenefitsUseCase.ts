import {MKSolutions} from "../../mksolutions/implentations/MKSolutions";

class GetBenefitsUseCase {
    constructor(private mkSolutions: MKSolutions) {}

    async execute(codcli: string){
        const result = []

        const findMedicine = await this.medicine(codcli)
        const youTv = await this.youTv(codcli)

        if (findMedicine) result.push(findMedicine)
        if (youTv) result.push(youTv)




        return result
    }
     private async medicine(codcli: string){
        const verifyRegister = false;
        if(verifyRegister){
            return {
                name: 'TITULAR',
                codcontrato:  30,
                statusPool: "aguardando ativação",
                statusService: true,
            }
        }
        const dataContracts = await this.mkSolutions.getContracts(codcli)

        const validPlan = ['VIDEOMEDICINA - TITULAR', 'VIDEOMEDICINA - DEPENDENTE']

        const contractsHolder =
            dataContracts.filter(data => validPlan.includes(data.plano_acesso.trim()))
         .map(data => ({
                 name: data.plano_acesso ,
                 codcontrato: data.codcontrato,
                 statusPoll: null,
                 statusService: false,
         }))

        if(!contractsHolder){
            return null
        }


        return contractsHolder;
    }


    private async youTv(codcli: string){
        const dataContracts = await this.mkSolutions.getContracts(codcli)

        return null;
    }
}


export {GetBenefitsUseCase}