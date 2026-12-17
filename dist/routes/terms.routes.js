"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.termsRoutes = void 0;
const express_1 = require("express");
const ensureAuthenticatedClient_1 = require("../middleware/ensureAuthenticatedClient");
const registerTermsAcceptanceController_1 = require("../modules/terms/useCases/registerTermsAcceptance/registerTermsAcceptanceController");
const termsRoutes = (0, express_1.Router)();
exports.termsRoutes = termsRoutes;
const registerTermsAcceptanceController = new registerTermsAcceptanceController_1.RegisterTermsAcceptanceController();
termsRoutes.post("/acceptance", ensureAuthenticatedClient_1.ensureAuthenticatedClient, registerTermsAcceptanceController.handle);
//# sourceMappingURL=terms.routes.js.map