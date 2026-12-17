import {Router} from "express";
import {CustomerContractsController} from "../modules/invoices/useCases/customerContracts/customerContractsController";
import {ensureAuthenticatedClient} from "../middleware/ensureAuthenticatedClient";
import {AcceptContractController} from "../modules/Clients/useCases/AcceptContract/acceptContratctController";
import {upload} from "../modules/Clients/useCases/AcceptContract/middleware/multerConfig";


const contractsRoutes = Router();

const customerContractsController = new CustomerContractsController();
const acceptContractController = new AcceptContractController();

contractsRoutes.post('/', ensureAuthenticatedClient, customerContractsController.handle);
contractsRoutes.post('/aceite', upload.single("file") as any, ensureAuthenticatedClient, acceptContractController.handle);

export { contractsRoutes };
