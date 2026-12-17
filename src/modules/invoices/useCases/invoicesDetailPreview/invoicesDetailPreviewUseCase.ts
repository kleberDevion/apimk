import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";

interface IResult{
    amount: number;
    discount: number;
    amount_fee: number;
}
class InvoicesDetailPreviewUseCase{

    async execute(codfat: number, codcli:string){
        const MkSolutions = new MKSolutions();
        const getPreview = await MkSolutions.getPreviewPix(codfat,codcli)

        const result = {
            amount: getPreview.valor_cobrar,
            discount: getPreview.valor_desconto,
            amount_fee: getPreview.valor_acrescimo,
        }

        return result

    }
}
export { InvoicesDetailPreviewUseCase }
