import {Request, Response} from "express";
import {RegisterTermsAcceptanceUseCase} from "./registerTermsAcceptanceUseCase";

class RegisterTermsAcceptanceController {
    async handle(request: Request, response: Response) {
        const {termsVersion, termsUrl, action} = request.body ?? {};

        const registerTermsAcceptanceUseCase = new RegisterTermsAcceptanceUseCase();
        const acceptance = await registerTermsAcceptanceUseCase.execute({
            clientId: request.user.id,
            cpf: request.user.document,
            termsVersion,
            termsUrl,
            action,
        });

        return response.status(200).json({
            error: false,
            acceptance,
        });
    }
}

export { RegisterTermsAcceptanceController };
