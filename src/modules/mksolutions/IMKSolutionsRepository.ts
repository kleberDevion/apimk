import {IMKInvoicesForPayment} from "./dtos/IMKInvoices";
import {ITokenAuthorization} from "./dtos/ITokenAuthorization";
import {IGetPreviewPix} from "./dtos/IGetPreviewPix";
import {IGetContracts} from "./dtos/IGetContracts";
import {IGetConnectionsBlocked} from "./dtos/IGetConnectionsBlocked";
import {IEnableConnection} from "./dtos/IEnableConnection";


interface IMKSolutionsRepository{

    session(user_sac: string, pass_sac: string):Promise<void>;
    invoicesAvailableForPayment(cd_cliente: string):Promise<IMKInvoicesForPayment[]>;
    tokenAuthorization():Promise<ITokenAuthorization>
    linkDownloadInvoices(codFat:number):Promise<string>
    getPaymentTextLine(codFat: number):Promise<string>
    getPreviewPix(codFat: number,codcli: string): Promise<IGetPreviewPix>;
    generatePix(codFat: number, codCli: string):Promise<string>
    getContracts(codcli: string):Promise<IGetContracts[]>
    contractSigning(cod_contrato: number, file: string):Promise<string>
    findByDocument(document: string):Promise<string>
    getConnectionBlock(codCli: string): Promise<IGetConnectionsBlocked[]>;
    enableConnectionBlock(codconnection: number):Promise<IEnableConnection>
}


export {IMKSolutionsRepository}
