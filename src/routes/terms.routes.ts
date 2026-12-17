import {Router} from "express";
import {ensureAuthenticatedClient} from "../middleware/ensureAuthenticatedClient";
import {RegisterTermsAcceptanceController} from "../modules/terms/useCases/registerTermsAcceptance/registerTermsAcceptanceController";

const termsRoutes = Router();

const registerTermsAcceptanceController = new RegisterTermsAcceptanceController();

termsRoutes.post("/acceptance", ensureAuthenticatedClient, registerTermsAcceptanceController.handle);

export { termsRoutes };
