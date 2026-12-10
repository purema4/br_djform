"use server";

import { SubmitFormUseCase, } from "@/lib/DJFormUseCase";
import { SharpImageProcessor } from "@/services/SharpImageProcessor";
import { S3FileUploadStrategy } from "@/services/S3FileUploadStrategy";
import { FormRepository } from "@/services/formRepository";
import { FormData, FormDataPayload } from "@/types/formdata";
import type { Result } from "@/types/generics";
import { HCaptchaServive } from "@/services/verifyHCaptcha";
import {formDataSchema} from "@/schema/formDataSchema";

export async function submitForm(input: FormData): Promise<Result<FormDataPayload>> {


    const validation = formDataSchema.safeParse(input);

    if(!validation.success) {
        return {success: false, error: validation.error.issues.map((i) => i.message).join(", ")}
    }

    const useCase = new SubmitFormUseCase(
        new HCaptchaServive, //check if captcha token is valid
        new SharpImageProcessor(), // re-encode image: verify it's real, shrink, strip EXIF/GPS
        new S3FileUploadStrategy(process.env.NEXT_S3_BUCKET!, process.env.NEXT_AWS_REGION!), // upload image to S3
        new FormRepository() //save form data somewhere
    );

    const response = await useCase.execute(input);

    if(!response.success) {
        return {success: false, error: "Failed to submit form"}
    }

    return {success: true, data: response.data}

}
