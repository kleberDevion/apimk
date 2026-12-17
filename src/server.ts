import "express-async-errors";
import express, {NextFunction, Request, Response} from "express";
import "dotenv/config";
import {router} from "./routes";
import {AppErrors} from "./errors/AppErrors";
import cors from "cors";

const app = express();
const corsOptions = {
    origin: '*',
}
app.get("/test", (request: Request, response: Response)=>{
    return response.send("Hello")
})
app.use(express.json());
app.use(cors(corsOptions));
app.use(router);

app.use((err: Error, request: Request, response: Response, next: NextFunction) => {
    if(err instanceof AppErrors){
        return response.status(err.statusCode).json({
            message: err.message
        })
    }
    return response.status(500).json({
        status:"Error",
        message: "Internal server error "+err.message
    })
})

const DEFAULT_PORT = 3001;
const configuredPort = process.env.PORT?.trim();
const port = configuredPort ? Number(configuredPort) : DEFAULT_PORT;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT inválida: "${configuredPort}". Use um número entre 1 e 65535.`);
}

app.listen(port, () => { console.log(`Server is Running ${port}`); });
