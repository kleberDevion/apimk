import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";


class InvoiceTextLineUseCase{
    async execute(codFat: number){
        const mkSolutions = new MKSolutions();

        const textLine = await mkSolutions.getPaymentTextLine(codFat);

        return {ld: textLine}
    }
}

export {InvoiceTextLineUseCase}
