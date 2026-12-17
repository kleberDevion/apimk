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
exports.ensureAuthenticateMkSolutions = void 0;
const MKSolutions_1 = require("../modules/mksolutions/implentations/MKSolutions");
const dataAuthenticated = [];
function ensureAuthenticateMkSolutions() {
    return __awaiter(this, void 0, void 0, function* () {
        const apiMksolutions = new MKSolutions_1.MKSolutions();
        const tokenExists = dataAuthenticated.length === 0;
        if (tokenExists) {
            const newToken = yield apiMksolutions.tokenAuthorization();
            const dateNowApi = new Date();
            dateNowApi.setDate(dateNowApi.getDate() + 2);
            dateNowApi.setHours(dateNowApi.getHours() - 3);
            const session = {
                expire: dateNowApi,
                token: newToken.token
            };
            dataAuthenticated.push(session);
        }
        const dateExpireToken = new Date(dataAuthenticated[0].expire);
        const dateNow = new Date();
        const tokenIsExpired = dateExpireToken <= dateNow;
        if (tokenIsExpired) {
            dataAuthenticated.pop();
            const newToken = yield apiMksolutions.tokenAuthorization();
            const dateNowApi = new Date();
            dateNowApi.setDate(dateNowApi.getDate() + 2);
            dateNowApi.setHours(dateNowApi.getHours() - 3);
            const session = {
                expire: dateNowApi,
                token: newToken.token
            };
            dataAuthenticated.push(session);
        }
        return dataAuthenticated[0].token;
    });
}
exports.ensureAuthenticateMkSolutions = ensureAuthenticateMkSolutions;
//# sourceMappingURL=ensureAuthenticateMKSolutions.js.map