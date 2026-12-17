import multer from "multer";
import path from "path";
import {AppErrors} from "../../../../../errors/AppErrors";


const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.resolve(__dirname, '..', '..', '..', '..', '..', '..', 'tmp'));
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname);
        const name = path.basename(file.originalname, ext).replace(/\s/g, '');
        cb(null, `${name}-${Date.now()}${ext}`);
    },
})

const fileFilter = (req: any, file: Express.Multer.File, cb: any) => {
    const allowedMimes = ['image/jpeg', 'image/png','image/webp' ];
    if (allowedMimes.includes(file.mimetype)){
        cb(null, true);
    }else {
        cb( new AppErrors('Invalid file type, only (JPEG, PNG, WEBP) are allowed' ) );
    }
}

export const upload = multer({storage, fileFilter})