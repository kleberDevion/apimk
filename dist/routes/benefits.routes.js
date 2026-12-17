"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.benefitsRoutes = void 0;
const express_1 = require("express");
const ensureAuthenticatedClient_1 = require("../middleware/ensureAuthenticatedClient");
const getBenefitsController_1 = require("../modules/benefits/useCase/getBenefitsController");
const benefitsRoutes = (0, express_1.Router)();
exports.benefitsRoutes = benefitsRoutes;
let getBenefits = new getBenefitsController_1.GetBenefitsController();
benefitsRoutes.get('/', ensureAuthenticatedClient_1.ensureAuthenticatedClient, getBenefits.handle);
//# sourceMappingURL=benefits.routes.js.map