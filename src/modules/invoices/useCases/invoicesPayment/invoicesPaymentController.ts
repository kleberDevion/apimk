import {Request, Response} from "express";
import {InvoicesPaymentUseCase} from "./invoicesPaymentUseCase";


export class InvoicesPaymentController {
    async handle(request: Request, response: Response){
        const { id } = request.user;
        const invoicePaymentUseCase = new InvoicesPaymentUseCase()
        const result = await invoicePaymentUseCase.execute(id);

        return response.status(200).json(result)
    }
}
