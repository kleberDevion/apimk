import {Request, Response} from "express";
import {CustomerContractsUseCase} from "./customerContractsUseCase";


class CustomerContractsController{
    async handle(request:Request, response: Response){
        const codcli = request.user.id

        const customerContractsUseCase = new CustomerContractsUseCase();
        const result = await customerContractsUseCase.execute(codcli)
        //console.log(result)
        return response.status(200).json(result)

    }
}


export {CustomerContractsController}
