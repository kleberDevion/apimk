import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";


class InvoicePdfUseCase{

    async execute(codfat:number){
        const mkSolutions = new MKSolutions();
        const pdf = await mkSolutions.linkDownloadInvoices(codfat)

        return pdf
    }
}

export {InvoicePdfUseCase}
