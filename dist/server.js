"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("express-async-errors");
const express_1 = __importDefault(require("express"));
require("dotenv/config");
const routes_1 = require("./routes");
const AppErrors_1 = require("./errors/AppErrors");
const cors_1 = __importDefault(require("cors"));
const app = (0, express_1.default)();
const corsOptions = {
    origin: '*',
};
app.get("/test", (request, response) => {
    return response.send("Hello");
});
app.use(express_1.default.json());
app.use((0, cors_1.default)(corsOptions));
app.use(routes_1.router);
app.use((err, request, response, next) => {
    if (err instanceof AppErrors_1.AppErrors) {
        return response.status(err.statusCode).json({
            message: err.message
        });
    }
    return response.status(500).json({
        status: "Error",
        message: "Internal server error " + err.message
    });
});
const port = 3001;
app.listen(port, () => { console.log(`Server is Running ${port}`); });
//# sourceMappingURL=server.js.map