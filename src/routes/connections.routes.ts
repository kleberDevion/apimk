import {Router} from "express";
import {
    GetConnectionsBlockedController
} from "../modules/connections/useCases/getConnectionsBlocked/getConnectionsBlockedController";
import {ensureAuthenticatedClient} from "../middleware/ensureAuthenticatedClient";
import {
    EnableConnectionsBlockedController
} from "../modules/connections/useCases/enableConnectionsBlocked/enableConnectionsBlockedController";


const connectionsRoutes = Router()

const getConnetionsBlockedController = new GetConnectionsBlockedController()
const enableConnectionBlockedController = new EnableConnectionsBlockedController()


connectionsRoutes.post("/block", ensureAuthenticatedClient, getConnetionsBlockedController.handle)
connectionsRoutes.post('/enable',ensureAuthenticatedClient, enableConnectionBlockedController.handle)



export {connectionsRoutes}
