import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";
import QRCode from "qrcode";

class InvoicePixUseCase{
    async execute(codfat:number, codcli:string){
        const MkSulutions = new MKSolutions();
        const chave = await MkSulutions.generatePix(codfat, codcli)

        const chaveBase64 = await QRCode.toDataURL(chave)

        const result = {
            chave,
            base64: chaveBase64
        }
        return result
    }
}


export {InvoicePixUseCase}
