"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AcceptContractController = void 0;
const MKSolutions_1 = require("../../../mksolutions/implentations/MKSolutions");
const fs_1 = __importDefault(require("fs"));
const sharp_1 = __importDefault(require("sharp"));
class AcceptContractController {
    constructor() {
        this.FILE_NOT_FOUND_MSG = "Arquivo não encontrado.";
        this.SUCESS_MSG = "Contrato aceito com sucesso.";
        this.ERROR_MSG = "Erro ao aceitar contrato.";
        this.handle = this.handle.bind(this);
    }
    handle(request, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const { contrato } = request.body;
            const { file } = request;
            const mk = new MKSolutions_1.MKSolutions();
            try {
                if (!file) {
                    return this.badRequestResponse(response, this.FILE_NOT_FOUND_MSG);
                }
                const processedFilePath = yield this.processUploadFile(file);
                yield mk.contractSigning(contrato, processedFilePath);
                yield this.clearUpFiles([file.path, processedFilePath]);
                return response.status(200).json({ error: false, message: this.SUCESS_MSG });
            }
            catch (e) {
                console.log(e);
                return response.status(400).json({ error: true, message: this.ERROR_MSG });
            }
        });
    }
    badRequestResponse(response, message) {
        return __awaiter(this, void 0, void 0, function* () {
            return response.status(400).json({ error: true, message });
        });
    }
    processUploadFile(file) {
        return __awaiter(this, void 0, void 0, function* () {
            const originalFilePath = file.path;
            if (file.mimetype === "image/webp") {
                const newFilePath = originalFilePath.replace(".webp", ".jpeg");
                yield (0, sharp_1.default)(originalFilePath)
                    .jpeg({ quality: 90 })
                    .toFile(newFilePath);
                sharp_1.default.cache(false);
                return newFilePath;
            }
            return originalFilePath;
        });
    }
    clearUpFiles(filePaths) {
        return __awaiter(this, void 0, void 0, function* () {
            yield Promise.all(filePaths.map((path) => __awaiter(this, void 0, void 0, function* () {
                try {
                    yield fs_1.default.promises.unlink(path);
                }
                catch (e) {
                    console.log(e);
                }
            })));
        });
    }
}
exports.AcceptContractController = AcceptContractController;
//# sourceMappingURL=acceptContratctController.js.map