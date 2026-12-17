"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.router = void 0;
const express_1 = require("express");
const invoices_routes_1 = require("./invoices.routes");
const clients_routes_1 = require("./clients.routes");
const contracts_routes_1 = require("./contracts.routes");
const connections_routes_1 = require("./connections.routes");
const benefits_routes_1 = require("./benefits.routes");
const terms_routes_1 = require("./terms.routes");
const router = (0, express_1.Router)();
exports.router = router;
router.use('/invoices', invoices_routes_1.invoicesRoutes);
router.use('/contracts', contracts_routes_1.contractsRoutes);
router.use('/clients', clients_routes_1.clientsRoutes);
router.use('/connections', connections_routes_1.connectionsRoutes);
router.use('/benefits', benefits_routes_1.benefitsRoutes);
router.use('/terms', terms_routes_1.termsRoutes);
//# sourceMappingURL=index.js.map