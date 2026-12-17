import {Router} from "express";
import {InvoicesPaymentController} from "../modules/invoices/useCases/invoicesPayment/invoicesPaymentController";
import {ensureAuthenticatedClient} from "../middleware/ensureAuthenticatedClient";
import {InvoicePdfController} from "../modules/invoices/useCases/invoicePDF/InvoicePdfController";
import {InvoiceTextLineController} from "../modules/invoices/useCases/invoicesTextLine/invoiceTextLineController";
import {InvoicePixController} from "../modules/invoices/useCases/invoicePix/invoicePixController";
import {
    InvoicesDetailPreviewController
} from "../modules/invoices/useCases/invoicesDetailPreview/invoicesDetailPreviewController";

const invoicesRoutes = Router();

const invoicesPaymentController = new InvoicesPaymentController();
const invoicesPdfController = new InvoicePdfController();
const invoicesTextLineController = new InvoiceTextLineController();
const invoicesPixController = new InvoicePixController();
const invoicesDetailPreviewPIXController = new InvoicesDetailPreviewController();


invoicesRoutes.post("/", ensureAuthenticatedClient, invoicesPaymentController.handle)
invoicesRoutes.post("/pdf", ensureAuthenticatedClient, invoicesPdfController.handle)
invoicesRoutes.post("/barcode", ensureAuthenticatedClient, invoicesTextLineController.handle)
invoicesRoutes.post("/previewpix", ensureAuthenticatedClient,invoicesDetailPreviewPIXController.handle)
invoicesRoutes.post("/pix", ensureAuthenticatedClient, invoicesPixController.handle)


export { invoicesRoutes };
