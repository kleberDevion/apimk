"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.upload = void 0;
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const AppErrors_1 = require("../../../../../errors/AppErrors");
const storage = multer_1.default.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path_1.default.resolve(__dirname, '..', '..', '..', '..', '..', '..', 'tmp'));
    },
    filename: function (req, file, cb) {
        const ext = path_1.default.extname(file.originalname);
        const name = path_1.default.basename(file.originalname, ext).replace(/\s/g, '');
        cb(null, `${name}-${Date.now()}${ext}`);
    },
});
const fileFilter = (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    }
    else {
        cb(new AppErrors_1.AppErrors('Invalid file type, only (JPEG, PNG, WEBP) are allowed'));
    }
};
exports.upload = (0, multer_1.default)({ storage, fileFilter });
//# sourceMappingURL=multerConfig.js.map