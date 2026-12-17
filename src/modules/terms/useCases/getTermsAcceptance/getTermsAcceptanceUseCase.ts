import {AppErrors} from "../../../../errors/AppErrors";
import {normalizeCpf} from "../registerTermsAcceptance/registerTermsAcceptanceUseCase";
import {findTermsAcceptanceByCpf} from "../registerTermsAcceptance/termsAcceptanceStore";

interface IGetTermsAcceptance {
    cpf?: unknown;
    termsVersion: unknown;
}

class GetTermsAcceptanceUseCase {
    async execute({cpf, termsVersion}: IGetTermsAcceptance) {
        if (typeof termsVersion !== "string" || !termsVersion.trim() || termsVersion.trim().length > 50) {
            throw new AppErrors("Versão dos termos inválida.", 400);
        }

        const normalizedCpf = normalizeCpf(cpf);

        if (!normalizedCpf) {
            return {
                registered: false,
                requiresAcceptance: false,
                accepted: false,
                acceptance: null,
            };
        }

        const record = await findTermsAcceptanceByCpf(normalizedCpf);

        if (!record) {
            return {
                registered: false,
                requiresAcceptance: false,
                accepted: false,
                acceptance: null,
            };
        }

        if (!record.acceptedAt) {
            return {
                registered: true,
                requiresAcceptance: true,
                accepted: false,
                acceptance: null,
            };
        }

        if (!record.termsVersion || !record.termsUrl || !record.action) {
            throw new AppErrors("Aceite dos termos com dados incompletos.", 500);
        }

        return {
            registered: true,
            requiresAcceptance: false,
            accepted: true,
            acceptance: {
                termsVersion: record.termsVersion,
                termsUrl: record.termsUrl,
                action: record.action,
                acceptedAt: record.acceptedAt,
            },
        };
    }
}

export { GetTermsAcceptanceUseCase };
