import {AppErrors} from "../../../../errors/AppErrors";
import {acceptTermsForCpf} from "./termsAcceptanceStore";

const ALLOWED_ACTIONS = ["read_terms", "understood"];

interface IRegisterTermsAcceptance {
    cpf?: unknown;
    termsVersion: unknown;
    termsUrl: unknown;
    action: unknown;
}

function normalizeCpf(value: unknown): string | null {
    if (typeof value !== "string") {
        return null;
    }

    const digits = value.replace(/\D/g, "").slice(0, 20);
    return digits || null;
}

class RegisterTermsAcceptanceUseCase {
    async execute({cpf, termsVersion, termsUrl, action}: IRegisterTermsAcceptance) {
        const normalizedCpf = normalizeCpf(cpf);

        if (!normalizedCpf) {
            throw new AppErrors("CPF do cliente não identificado na sessão.", 400);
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

        const acceptance = await acceptTermsForCpf({
            cpf: normalizedCpf,
            termsVersion: termsVersion.trim(),
            termsUrl: termsUrl.trim(),
            action,
        });

        if (!acceptance) {
            throw new AppErrors("Cliente não habilitado para aceitar os Termos de Uso.", 403);
        }

        if (!acceptance.acceptedAt || !acceptance.termsVersion || !acceptance.termsUrl || !acceptance.action) {
            throw new AppErrors("Não foi possível registrar o aceite dos termos.", 500);
        }

        return {
            termsVersion: acceptance.termsVersion,
            termsUrl: acceptance.termsUrl,
            action: acceptance.action,
            acceptedAt: acceptance.acceptedAt,
        };
    }
}

export { RegisterTermsAcceptanceUseCase, normalizeCpf };
