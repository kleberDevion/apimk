import {Request, Response} from "express";
import {InvoicesDetailPreviewUseCase} from "./invoicesDetailPreviewUseCase";


class InvoicesDetailPreviewController{
    async handle(request: Request, response: Response){
        const {codfat} = request.body;
        const codcli = request.user.id;

        const invoicesDetailUseCase = new InvoicesDetailPreviewUseCase()
        const result = await invoicesDetailUseCase.execute(codfat,codcli)

    return response.status(200).json(result)
    }
}
export {InvoicesDetailPreviewController}
