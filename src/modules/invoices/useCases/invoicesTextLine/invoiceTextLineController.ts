import {Request, Response} from "express";
import {InvoiceTextLineUseCase} from "./invoiceTextLineUseCase";


class InvoiceTextLineController{
    async handle(request: Request, response: Response){
        const {codfat} = request.body
        const invoiceTextLineUseCase = new InvoiceTextLineUseCase();

        const  result = await invoiceTextLineUseCase.execute(codfat)

        return response.status(200).json(result)
    }
}

export {InvoiceTextLineController}
