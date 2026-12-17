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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureAuthenticatedClient = void 0;
const AppErrors_1 = require("../errors/AppErrors");
const jsonwebtoken_1 = require("jsonwebtoken");
function ensureAuthenticatedClient(request, response, next) {
    return __awaiter(this, void 0, void 0, function* () {
        const authHeader = request.headers.authorization;
        if (!authHeader) {
            throw new AppErrors_1.AppErrors("Token missing", 401);
        }
        const [, token] = authHeader.split(" ");
        try {
            const { sub: id_client, document } = yield (0, jsonwebtoken_1.verify)(token, "3170b377b6e222777c6d23bbb7513651");
            request.user = {
                id: id_client,
                document: typeof document === "string" ? document : undefined
            };
            next();
        }
        catch (err) {
            throw new AppErrors_1.AppErrors("Invalid Token", 401);
        }
    });
}
exports.ensureAuthenticatedClient = ensureAuthenticatedClient;
//# sourceMappingURL=ensureAuthenticatedClient.js.map