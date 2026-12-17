import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";
import {AppErrors} from "../../../../errors/AppErrors";


class InvoicesPaymentUseCase {
    async execute(id: string){
        const mkSolutions = new MKSolutions()
        const invoice = await mkSolutions.invoicesAvailableForPayment(id)

        const invoiceDoesNotExist = invoice.length === 0

        if(invoiceDoesNotExist){
            throw new AppErrors("Não há faturas pendentes", 200)
        }

        return invoice;
    }
}

export { InvoicesPaymentUseCase }
