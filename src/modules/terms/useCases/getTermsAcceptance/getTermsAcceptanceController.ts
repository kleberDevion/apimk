import {Request, Response} from "express";
import {GetTermsAcceptanceUseCase} from "./getTermsAcceptanceUseCase";

class GetTermsAcceptanceController {
    async handle(request: Request, response: Response) {
        const {termsVersion} = request.query;

        const getTermsAcceptanceUseCase = new GetTermsAcceptanceUseCase();
        const result = await getTermsAcceptanceUseCase.execute({
            clientId: request.user.id,
            cpf: request.user.document,
            termsVersion,
        });

        return response.status(200).json({
            error: false,
            ...result,
        });
    }
}

export { GetTermsAcceptanceController };
