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

const port = 3001;
app.listen(port, ()=> {console.log(`Server is Running ${port}`)})
