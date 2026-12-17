import {GetBenefitsUseCase} from "./getBenefitsUseCase";
import {Request, Response} from "express";
import {MKSolutions} from "../../mksolutions/implentations/MKSolutions";


class GetBenefitsController {

    async handle(request: Request, response: Response ){

        const getBenefitsUseCase = new GetBenefitsUseCase(new MKSolutions())
        const codcli = request.user.id

        return response.status(200).json(await getBenefitsUseCase.execute(codcli))
    }
}

export {GetBenefitsController}