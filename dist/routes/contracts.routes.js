"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.contractsRoutes = void 0;
const express_1 = require("express");
const customerContractsController_1 = require("../modules/invoices/useCases/customerContracts/customerContractsController");
const ensureAuthenticatedClient_1 = require("../middleware/ensureAuthenticatedClient");
const acceptContratctController_1 = require("../modules/Clients/useCases/AcceptContract/acceptContratctController");
const multerConfig_1 = require("../modules/Clients/useCases/AcceptContract/middleware/multerConfig");
const contractsRoutes = (0, express_1.Router)();
exports.contractsRoutes = contractsRoutes;
const customerContractsController = new customerContractsController_1.CustomerContractsController();
const acceptContractController = new acceptContratctController_1.AcceptContractController();
contractsRoutes.post('/', ensureAuthenticatedClient_1.ensureAuthenticatedClient, customerContractsController.handle);
contractsRoutes.post('/aceite', multerConfig_1.upload.single("file"), ensureAuthenticatedClient_1.ensureAuthenticatedClient, acceptContractController.handle);
//# sourceMappingURL=contracts.routes.js.map