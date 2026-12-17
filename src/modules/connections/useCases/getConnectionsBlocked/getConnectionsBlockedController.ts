import {Request, Response} from "express";
import {GetConnectionsUseCases} from "./getConnectionsUseCases";


class GetConnectionsBlockedController{
    async handle(request: Request, response: Response){
        const codcli = request.user.id

        const getConnectionsUseCase  = new GetConnectionsUseCases()
        const conexoes = await getConnectionsUseCase.execute(codcli)


        return response.status(200).json([conexoes])

    }
}

export {GetConnectionsBlockedController}
