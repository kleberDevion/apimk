import {Request, Response} from "express";
import {MKSolutions} from "../../../mksolutions/implentations/MKSolutions";
import fs from "fs";
import sharp from "sharp";

class AcceptContractController{

    constructor() {
        this.handle = this.handle.bind(this);
    }

    private readonly FILE_NOT_FOUND_MSG = "Arquivo não encontrado.";
    private readonly SUCESS_MSG = "Contrato aceito com sucesso.";
    private readonly ERROR_MSG = "Erro ao aceitar contrato.";
    async handle(request:Request, response: Response){
        const {contrato } = request.body;
        const { file } = request;
        const mk = new MKSolutions();

     try{
         if (!file){
             return this.badRequestResponse(response, this.FILE_NOT_FOUND_MSG);
         }

         const processedFilePath = await this.processUploadFile(file);

         await mk.contractSigning(contrato, processedFilePath);

         await this.clearUpFiles([file.path, processedFilePath]);

         return response.status(200).json({error: false, message: this.SUCESS_MSG})

     }catch (e){
         console.log(e)
         return response.status(400).json({error: true, message: this.ERROR_MSG})
     }
    }
    private async badRequestResponse(response: Response, message: string): Promise<Response>{
        return response.status(400).json({error: true, message})
    }

    private async processUploadFile(file: Express.Multer.File): Promise<string>{
        const originalFilePath = file.path
        if(file.mimetype === "image/webp"){
            const newFilePath = originalFilePath.replace(".webp", ".jpeg");
            await sharp(originalFilePath)
                .jpeg({quality: 90})
                .toFile(newFilePath)
            sharp.cache(false);

            return newFilePath
        }

        return originalFilePath
    }

    private async clearUpFiles(filePaths: string[]): Promise<void>{
        await Promise.all(filePaths.map(async path => {
            try {
                 await fs.promises.unlink(path)
            }
            catch (e){
                console.log(e)
            }
        }))
    }
}


export {AcceptContractController}
