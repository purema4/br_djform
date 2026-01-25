import {IHCaptchaService} from "@/lib/DJFormUseCase"
import { Result } from "@/types/generics";

type captchaVerifyResponse = {
   "success": true|false,     // is the passcode valid, and does it meet security criteria you specified, e.g. sitekey?
   "challenge_ts": string,    // timestamp of the challenge (ISO format yyyy-MM-dd'T'HH:mm:ssZZ)
   "hostname": string,        // the hostname of the site where the challenge was passed
   "credit": true|false,      // optional: deprecated field
   "error-codes": string[]       // optional: any error codes
}

export class HCaptchaServive implements IHCaptchaService {
    async verify(token: string): Promise<Result<boolean>> {
        
        const response = await fetch("https://api.hcaptcha.com/siteverify", {
            method: "POST",
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                secret: process.env.NEXT_HCAPTCHA_TOKEN ?? "",
                response: token
            })
        })

        const responseJson: captchaVerifyResponse = await response.json()

        if(!responseJson.success) {
            return [{ok: false, data: null}, JSON.stringify(responseJson["error-codes"])]
        }


        return [{ok: true, data: responseJson.success! === true}, null]

    }

}