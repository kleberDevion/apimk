import {NextFunction, Request, Response} from "express";
import {AppErrors} from "../errors/AppErrors";
import {verify} from "jsonwebtoken";

interface IPayload{
    sub: string;
    document?: string;
}
export async function ensureAuthenticatedClient(request: Request, response: Response, next: NextFunction){
    const authHeader = request.headers.authorization;

    if(!authHeader){
        throw new AppErrors("Token missing", 401)
    }

    const [, token] = authHeader.split(" ");
    try{
        const {sub: id_client, document} = await verify(token, "3170b377b6e222777c6d23bbb7513651") as IPayload
        request.user = {
            id: id_client,
            document: typeof document === "string" ? document : undefined
        }
        next();
    }
    catch(err){
        throw new AppErrors("Invalid Token", 401);
    }

}
