import {Router} from "express";
import {ensureAuthenticatedClient} from "../middleware/ensureAuthenticatedClient";
import {GetBenefitsController} from "../modules/benefits/useCase/getBenefitsController";


const benefitsRoutes = Router();


let getBenefits = new GetBenefitsController();

benefitsRoutes.get('/', ensureAuthenticatedClient, getBenefits.handle)


export {benefitsRoutes}