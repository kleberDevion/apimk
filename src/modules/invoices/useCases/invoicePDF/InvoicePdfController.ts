import {Request, Response} from "express";
import {InvoicePdfUseCase} from "./invoicePdfUseCase";


class InvoicePdfController {
    async handle(request: Request, response: Response){
        const {codfat} = request.body

        const invoicesPdfUseCase = new InvoicePdfUseCase()
        const result = await invoicesPdfUseCase.execute(codfat)


        return response.status(200).json({url: result})
    }
}

export {InvoicePdfController}
