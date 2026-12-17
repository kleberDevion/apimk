import {Router} from "express";
import {invoicesRoutes} from "./invoices.routes";
import {clientsRoutes} from "./clients.routes";
import {contractsRoutes} from "./contracts.routes";
import {connectionsRoutes} from "./connections.routes";
import {benefitsRoutes} from "./benefits.routes";
import {termsRoutes} from "./terms.routes";

const router = Router();

router.use('/invoices', invoicesRoutes)
router.use('/contracts', contractsRoutes)
router.use('/clients', clientsRoutes)
router.use('/connections' ,connectionsRoutes)
router.use('/benefits' , benefitsRoutes)
router.use('/terms', termsRoutes)

export {router}
