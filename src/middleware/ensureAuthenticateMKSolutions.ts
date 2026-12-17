import {MKSolutions} from "../modules/mksolutions/implentations/MKSolutions";

interface IDataAuthenticated{
    expire: Date;
    token: string;
}
const dataAuthenticated:IDataAuthenticated[] = [];

 export async function ensureAuthenticateMkSolutions(){

     const apiMksolutions = new MKSolutions();

     const tokenExists = dataAuthenticated.length === 0;

        if (tokenExists){
            const newToken = await apiMksolutions.tokenAuthorization();

            const dateNowApi = new Date();
            dateNowApi.setDate(dateNowApi.getDate() + 2);
            dateNowApi.setHours(dateNowApi.getHours() - 3);

            const session = {
                expire : dateNowApi,
                token : newToken.token
            }

            dataAuthenticated.push(session);
        }

        const dateExpireToken =  new Date(dataAuthenticated[0].expire)

        const dateNow = new Date();
        const tokenIsExpired = dateExpireToken <= dateNow;



     if (tokenIsExpired){
         dataAuthenticated.pop()
         const newToken = await apiMksolutions.tokenAuthorization();
         const dateNowApi = new Date();
         dateNowApi.setDate(dateNowApi.getDate() + 2);
         dateNowApi.setHours(dateNowApi.getHours() - 3);

         const session = {
             expire : dateNowApi,
             token : newToken.token
         }
         dataAuthenticated.push(session)
     }

     return dataAuthenticated[0].token

    }
