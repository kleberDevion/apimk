import {AppErrors} from "../../../../errors/AppErrors";
import {normalizeCpf} from "../registerTermsAcceptance/registerTermsAcceptanceUseCase";
import {findTermsAcceptanceRecord} from "../registerTermsAcceptance/termsAcceptanceStore";

interface IGetTermsAcceptance {
    clientId: string;
    cpf?: unknown;
    termsVersion: unknown;
}

class GetTermsAcceptanceUseCase {
    async execute({clientId, cpf, termsVersion}: IGetTermsAcceptance) {
        if (!clientId) {
            throw new AppErrors("Cliente não autenticado.", 401);
        }

        if (typeof termsVersion !== "string" || !termsVersion.trim() || termsVersion.trim().length > 50) {
            throw new AppErrors("Versão dos termos inválida.", 400);
        }

        const acceptance = await findTermsAcceptanceRecord({
            clientId: String(clientId),
            cpf: normalizeCpf(cpf),
            termsVersion: termsVersion.trim(),
        });

        if (!acceptance) {
            return {
                accepted: false,
                acceptance: null,
            };
        }

        return {
            accepted: true,
            acceptance: {
                termsVersion: acceptance.termsVersion,
                termsUrl: acceptance.termsUrl,
                action: acceptance.action,
                acceptedAt: acceptance.acceptedAt,
            },
        };
    }
}

export { GetTermsAcceptanceUseCase };
