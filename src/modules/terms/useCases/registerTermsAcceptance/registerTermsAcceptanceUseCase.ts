import {AppErrors} from "../../../../errors/AppErrors";
import {registerTermsAcceptanceRecord} from "./termsAcceptanceStore";

const ALLOWED_ACTIONS = ["read_terms", "understood"];

interface IRegisterTermsAcceptance {
    clientId: string;
    termsVersion: unknown;
    termsUrl: unknown;
    action: unknown;
}

class RegisterTermsAcceptanceUseCase {
    async execute({clientId, termsVersion, termsUrl, action}: IRegisterTermsAcceptance) {
        if (!clientId) {
            throw new AppErrors("Cliente não autenticado.", 401);
        }

        if (typeof termsVersion !== "string" || !termsVersion.trim() || termsVersion.trim().length > 50) {
            throw new AppErrors("Versão dos termos inválida.", 400);
        }

        if (typeof termsUrl !== "string" || !termsUrl.trim() || termsUrl.trim().length > 500) {
            throw new AppErrors("URL dos termos inválida.", 400);
        }

        try {
            const parsedUrl = new URL(termsUrl.trim());
            if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
                throw new Error("Protocolo não permitido");
            }
        } catch (error) {
            throw new AppErrors("URL dos termos inválida.", 400);
        }

        if (typeof action !== "string" || !ALLOWED_ACTIONS.includes(action)) {
            throw new AppErrors("Ação de aceite inválida.", 400);
        }

        const acceptance = await registerTermsAcceptanceRecord({
            clientId: String(clientId),
            termsVersion: termsVersion.trim(),
            termsUrl: termsUrl.trim(),
            action,
        });

        return {
            termsVersion: acceptance.termsVersion,
            termsUrl: acceptance.termsUrl,
            action: acceptance.action,
            acceptedAt: acceptance.acceptedAt,
        };
    }
}

export { RegisterTermsAcceptanceUseCase };
