import {Request, Response} from "express";
import {EnableConnectionsUseCase} from "./enableConnectionsUseCase";


class EnableConnectionsBlockedController{
    async handle(request: Request, response: Response){
        const { codconnection } = request.body;

        const enableConnectionUseCase = new EnableConnectionsUseCase()
        const mensagem = await enableConnectionUseCase.execute(codconnection);



        return response.status(200).json(mensagem)
    }
}


export {EnableConnectionsBlockedController}
