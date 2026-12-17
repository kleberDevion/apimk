import {Router} from "express";
import {ensureAuthenticatedClient} from "../middleware/ensureAuthenticatedClient";
import {RegisterTermsAcceptanceController} from "../modules/terms/useCases/registerTermsAcceptance/registerTermsAcceptanceController";
import {GetTermsAcceptanceController} from "../modules/terms/useCases/getTermsAcceptance/getTermsAcceptanceController";

const termsRoutes = Router();

const registerTermsAcceptanceController = new RegisterTermsAcceptanceController();
const getTermsAcceptanceController = new GetTermsAcceptanceController();

termsRoutes.get("/acceptance", ensureAuthenticatedClient, getTermsAcceptanceController.handle);
termsRoutes.post("/acceptance", ensureAuthenticatedClient, registerTermsAcceptanceController.handle);

export { termsRoutes };
