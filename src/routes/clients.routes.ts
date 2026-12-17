import {Router} from "express";
import {SessionController} from "../modules/Clients/useCases/Session/sessionController";

const clientsRoutes = Router();

const sessionController = new SessionController();

clientsRoutes.post('/session', sessionController.handle)

export { clientsRoutes };
