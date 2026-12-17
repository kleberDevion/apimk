import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";
import {AppErrors} from "../../../../errors/AppErrors";


class GetConnectionsUseCases{
    async execute(codcli:string ){

        const mkSolutions = new MKSolutions();
        const connections = await mkSolutions.getConnectionBlock(codcli)

        const connectionsBlock = connections.find((data) => data.bloqueada === "Sim")

        const noBlockedConnection = connectionsBlock === undefined

        if (noBlockedConnection){
            throw new AppErrors("Não ha conexões bloqueadas", 200)
        }
        return connectionsBlock
    }
}

export {GetConnectionsUseCases}
