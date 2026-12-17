import {ensureAuthenticateMkSolutions} from "../../../middleware/ensureAuthenticateMKSolutions";
import axios from "axios";
import { IMKSolutionsRepository} from "../IMKSolutionsRepository";
import {IGetPreviewPix} from "../dtos/IGetPreviewPix";
import {IMKInvoicesForPayment} from "../dtos/IMKInvoices";
import {ITokenAuthorization} from "../dtos/ITokenAuthorization";
import {IGetContracts} from "../dtos/IGetContracts";
import FormData from 'form-data';
import fs from "fs";
import {IGetConnectionsBlocked} from "../dtos/IGetConnectionsBlocked";
import {IEnableConnection} from "../dtos/IEnableConnection";


class MKSolutions implements IMKSolutionsRepository{


    async session(user_sac: string, pass_sac: string){
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKUserSenhaSAC.rule?sys=MK0&token=${token}&user_sac=${user_sac}&pass_sac=${pass_sac}`)
            const result = request.data
            return result
        }
        catch(err){
            throw new Error('error');
        }
    }

    /**
     *
     * @param cd_cliente
     */
    async invoicesAvailableForPayment(cd_cliente: string): Promise<IMKInvoicesForPayment[]> {
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKFaturasPendentes.rule?sys=MK0&token=${token}&cd_cliente=${cd_cliente}`)
            const result = request.data.FaturasPendentes
            return result
        }
        catch(err){
            throw new Error('error');
        }
    }

        async tokenAuthorization(): Promise<ITokenAuthorization> {
           try{
               const request = await axios.post(
                   `https://${process.env.MK_HOST}WSAutenticacao.rule?sys=MK0&token=${process.env.MK_TOKEN_USER}&password=${process.env.MK_PASSWORD_API}&cd_servico=${process.env.MK_CD_SERVICO}`,
                   )
               const result = {
                   expire: request.data.Expire,
                   token: request.data.Token
               }
               return result
           }
           catch(err){
               throw new Error('error');
           }
        }

    async linkDownloadInvoices(codFat: number): Promise<string> {
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKSegundaViaCobranca.rule?sys=MK0&token=${token}&cd_fatura=${codFat}`)
            const result = request.data.PathDownload
            return result
        }
        catch(err){
            throw new Error('error');
        }
    }

    async getPaymentTextLine(codFat: number): Promise<string> {
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKLDViaSMS.rule?sys=MK0&token=${token}&cd_fatura=${codFat}`)
            const result = request.data.DadosFatura[0].ld
            return result
        }
        catch(err){
            throw new Error('error');
        }
    }

    async generatePix(codFat: number, codCli: string): Promise<string> {
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKRetornarCopieColaPix.rule?sys=MK0&token=${token}&CodigoFatura=${codFat}&CodigoCliente=${codCli}`)

            const arrayExist = request.data[0];
            if (arrayExist){
                const texto_qrcode = request.data[0].texto_qrcode
                return texto_qrcode
            }
            const texto_qrcode = request.data.texto_qrcode
            return texto_qrcode

        }
        catch(err){
            throw new Error('error');
        }

        return Promise.resolve("");
    }

    async getPreviewPix(codFat: number, codcli: string): Promise<IGetPreviewPix> {
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKPedidoLiquidacao.rule?sys=MK0&token=${token}&cd_cliente=${codcli}&faturas=${codFat}`)
            const responseData = request.data.FaturasDetalhes[0]
            const result = {
                valor_cobrar: responseData.valor_cobrar,
                valor_desconto: responseData.valor_desconto,
                valor_acrescimo: responseData.valor_acrescimo,
            }
            return result

        }
        catch(err){
            throw new Error('error');
        }
    }

    async getContracts(codcli:string):Promise<IGetContracts[]>{
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}/WSMKContratosPorClienteV2.rule?sys=MK0&token=${token}&cd_cliente=${codcli}`)
            const responseData = request.data.Contratos


            return responseData

        }
        catch(err){
            throw new Error('error');
        }
    }

    async contractSigning(cod_contrato: number, file: string ): Promise<string> {
        const token = await ensureAuthenticateMkSolutions();
        console.log()

        try{
            let data = new FormData();
            data.append('sys', 'MK0');
            data.append('token', token);
            data.append('contrato', cod_contrato);
            data.append('selfie', fs.createReadStream(file));
            data.append('assinatura', fs.createReadStream(file));

            let config = {
                method: 'post',
                maxBodyLength: Infinity,
                url: `https://${process.env.MK_HOST}/WSMKAceiteSelfieAssinatura.rule?`,
                headers: {
                    ...data.getHeaders()
                },
                data : data
            };
            const requestMK = await axios.request(config);

            const responseData = requestMK.data



            return responseData;
        }
        catch(err){
            console.log(err)
            throw new Error('error')
        }
    }

    async findByDocument(document: string): Promise<string> {

        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}/WSMKConsultaDoc.rule?sys=MK0&token=${token}&doc=${document}`)
            const responseData = request.data;


            return Promise.resolve(responseData)

        }
        catch(err){
            throw new Error('error');
        }
    }

    async getConnectionBlock(codCli: string): Promise<IGetConnectionsBlocked[]> {
        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKConexoesPorCliente.rule?sys=MK0&token=${token}&cd_cliente=${codCli}`)
            const result = request.data.Conexoes

            //console.log(result)

            return result
        }
        catch(err){
            throw new Error('error');
        }

    }

    async enableConnectionBlock(codconnection: number):Promise<IEnableConnection>{

        try{
            const token = await ensureAuthenticateMkSolutions()
            const request = await axios.post(`https://${process.env.MK_HOST}WSMKAutoDesbloqueio.rule?sys=MK0&token=${token}&cd_conexao=${codconnection}&diasexcecao=2`)
            const result = request.data

            return Promise.resolve(result)
        }
        catch(err){
            console.log(err)
            throw new Error('error');
        }
    }

}

export { MKSolutions };
