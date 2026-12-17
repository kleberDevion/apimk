import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";


class EnableConnectionsUseCase{
    async execute(codconnection: number){
        const mksolutions = new MKSolutions()

        //console.log(codconnection)

        const executeEnableConnection = await mksolutions.enableConnectionBlock(codconnection)

        const statusError = executeEnableConnection.status === 'ERRO';
        if (statusError){
            return {
                message: `Conexão não disponivel para desbloqueio.
                            Entre em contato com o provedor!`

            }
        }

        const statusOK = executeEnableConnection.status === "OK";

        if (statusOK) {
          return {message: `Conexão enviada para o desbloqueio
                                    Aguarde!`
                  }
        }

    }
}

export {EnableConnectionsUseCase}
