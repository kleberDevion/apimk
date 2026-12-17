"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clientsRoutes = void 0;
const express_1 = require("express");
const sessionController_1 = require("../modules/Clients/useCases/Session/sessionController");
const clientsRoutes = (0, express_1.Router)();
exports.clientsRoutes = clientsRoutes;
const sessionController = new sessionController_1.SessionController();
clientsRoutes.post('/session', sessionController.handle);
//# sourceMappingURL=clients.routes.js.map