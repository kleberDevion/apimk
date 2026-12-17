import {Request, Response} from "express";
import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";
import {sign} from "jsonwebtoken";

class SessionController{
    async handle(request: Request, response: Response){
        const { username, password } = request.body

        const mkSolutions = new MKSolutions();

        const clientValidation = await mkSolutions.session(username, password)

        const clientExists = clientValidation.status === 'ERRO';

        if(clientExists){
            return response.status(200).json({
                error: true,
                message: 'Usuário ou senha inválido'
            })
        }

        const document = String(username ?? "").replace(/\D/g, "").slice(0, 20)

        const token = sign(
            document ? { document } : {},
            '3170b377b6e222777c6d23bbb7513651',
            {
                subject: `${clientValidation.CodigoPessoa}`,
                expiresIn: "1d"
            }
        )

        const result = {
            token
        }

        return response.status(200).json(result);
    }
}

export { SessionController };
