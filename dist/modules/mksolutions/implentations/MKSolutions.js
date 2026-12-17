"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MKSolutions = void 0;
const ensureAuthenticateMKSolutions_1 = require("../../../middleware/ensureAuthenticateMKSolutions");
const axios_1 = __importDefault(require("axios"));
const form_data_1 = __importDefault(require("form-data"));
const fs_1 = __importDefault(require("fs"));
class MKSolutions {
    session(user_sac, pass_sac) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKUserSenhaSAC.rule?sys=MK0&token=${token}&user_sac=${user_sac}&pass_sac=${pass_sac}`);
                const result = request.data;
                return result;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    /**
     *
     * @param cd_cliente
     */
    invoicesAvailableForPayment(cd_cliente) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKFaturasPendentes.rule?sys=MK0&token=${token}&cd_cliente=${cd_cliente}`);
                const result = request.data.FaturasPendentes;
                return result;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    tokenAuthorization() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSAutenticacao.rule?sys=MK0&token=${process.env.MK_TOKEN_USER}&password=${process.env.MK_PASSWORD_API}&cd_servico=${process.env.MK_CD_SERVICO}`);
                const result = {
                    expire: request.data.Expire,
                    token: request.data.Token
                };
                return result;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    linkDownloadInvoices(codFat) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKSegundaViaCobranca.rule?sys=MK0&token=${token}&cd_fatura=${codFat}`);
                const result = request.data.PathDownload;
                return result;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    getPaymentTextLine(codFat) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKLDViaSMS.rule?sys=MK0&token=${token}&cd_fatura=${codFat}`);
                const result = request.data.DadosFatura[0].ld;
                return result;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    generatePix(codFat, codCli) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKRetornarCopieColaPix.rule?sys=MK0&token=${token}&CodigoFatura=${codFat}&CodigoCliente=${codCli}`);
                const arrayExist = request.data[0];
                if (arrayExist) {
                    const texto_qrcode = request.data[0].texto_qrcode;
                    return texto_qrcode;
                }
                const texto_qrcode = request.data.texto_qrcode;
                return texto_qrcode;
            }
            catch (err) {
                throw new Error('error');
            }
            return Promise.resolve("");
        });
    }
    getPreviewPix(codFat, codcli) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKPedidoLiquidacao.rule?sys=MK0&token=${token}&cd_cliente=${codcli}&faturas=${codFat}`);
                const responseData = request.data.FaturasDetalhes[0];
                const result = {
                    valor_cobrar: responseData.valor_cobrar,
                    valor_desconto: responseData.valor_desconto,
                    valor_acrescimo: responseData.valor_acrescimo,
                };
                return result;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    getContracts(codcli) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}/WSMKContratosPorClienteV2.rule?sys=MK0&token=${token}&cd_cliente=${codcli}`);
                const responseData = request.data.Contratos;
                return responseData;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    contractSigning(cod_contrato, file) {
        return __awaiter(this, void 0, void 0, function* () {
            const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
            console.log();
            try {
                let data = new form_data_1.default();
                data.append('sys', 'MK0');
                data.append('token', token);
                data.append('contrato', cod_contrato);
                data.append('selfie', fs_1.default.createReadStream(file));
                data.append('assinatura', fs_1.default.createReadStream(file));
                let config = {
                    method: 'post',
                    maxBodyLength: Infinity,
                    url: `https://${process.env.MK_HOST}/WSMKAceiteSelfieAssinatura.rule?`,
                    headers: Object.assign({}, data.getHeaders()),
                    data: data
                };
                const requestMK = yield axios_1.default.request(config);
                const responseData = requestMK.data;
                return responseData;
            }
            catch (err) {
                console.log(err);
                throw new Error('error');
            }
        });
    }
    findByDocument(document) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}/WSMKConsultaDoc.rule?sys=MK0&token=${token}&doc=${document}`);
                const responseData = request.data;
                return Promise.resolve(responseData);
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    getConnectionBlock(codCli) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKConexoesPorCliente.rule?sys=MK0&token=${token}&cd_cliente=${codCli}`);
                const result = request.data.Conexoes;
                //console.log(result)
                return result;
            }
            catch (err) {
                throw new Error('error');
            }
        });
    }
    enableConnectionBlock(codconnection) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const token = yield (0, ensureAuthenticateMKSolutions_1.ensureAuthenticateMkSolutions)();
                const request = yield axios_1.default.post(`https://${process.env.MK_HOST}WSMKAutoDesbloqueio.rule?sys=MK0&token=${token}&cd_conexao=${codconnection}&diasexcecao=2`);
                const result = request.data;
                return Promise.resolve(result);
            }
            catch (err) {
                console.log(err);
                throw new Error('error');
            }
        });
    }
}
exports.MKSolutions = MKSolutions;
//# sourceMappingURL=MKSolutions.js.map