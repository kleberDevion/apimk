"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectionsRoutes = void 0;
const express_1 = require("express");
const getConnectionsBlockedController_1 = require("../modules/connections/useCases/getConnectionsBlocked/getConnectionsBlockedController");
const ensureAuthenticatedClient_1 = require("../middleware/ensureAuthenticatedClient");
const enableConnectionsBlockedController_1 = require("../modules/connections/useCases/enableConnectionsBlocked/enableConnectionsBlockedController");
const connectionsRoutes = (0, express_1.Router)();
exports.connectionsRoutes = connectionsRoutes;
const getConnetionsBlockedController = new getConnectionsBlockedController_1.GetConnectionsBlockedController();
const enableConnectionBlockedController = new enableConnectionsBlockedController_1.EnableConnectionsBlockedController();
connectionsRoutes.post("/block", ensureAuthenticatedClient_1.ensureAuthenticatedClient, getConnetionsBlockedController.handle);
connectionsRoutes.post('/enable', ensureAuthenticatedClient_1.ensureAuthenticatedClient, enableConnectionBlockedController.handle);
//# sourceMappingURL=connections.routes.js.map