import {Request, Response} from "express";
import {InvoicePixUseCase} from "./invoicePixUseCase";

class InvoicePixController{
    async handle(request: Request, response: Response){
        const {codfat} = request.body
        const codcli  = request.user.id

        const invoicePixUseCase = new InvoicePixUseCase();
        const pix = await invoicePixUseCase.execute(codfat, codcli)


        return response.status(200).json(pix)
    }
}


export {InvoicePixController}
