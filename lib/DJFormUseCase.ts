import type { FormData, FormDataPayload } from "@/types/formdata";
import { Result } from "@/types/generics";

export interface IHCaptchaService {
  verify(token: string): Promise<Result<boolean>>;
}

export interface IFormRepository {
  save(payload: FormDataPayload): Promise<Result<FormDataPayload>>;
}


export interface IImageProcessor {
  /** Validate, shrink and strip metadata from an uploaded image. */
  process(file: File): Promise<Result<File>>
}

export interface IFileUploadStrategy {
  upload(file: FormData["fileImage"], key?: string): Promise<Result<string>>
}


export class SubmitFormUseCase {
  constructor(
    private hCaptchaService: IHCaptchaService,
    private imageProcessor: IImageProcessor,
    private fileUploader: IFileUploadStrategy,
    private formRepository: IFormRepository
  ) { }

  async execute(input: FormData): Promise<Result<FormDataPayload>> {


    const hcaptchaResultResponse = await this.hCaptchaService.verify(input.captchaToken);
    if (!hcaptchaResultResponse.success) {
      return { success: false, error: hcaptchaResultResponse.error }
    }

    const payload: FormDataPayload = {
      artistName: input.artistName,
      dateOfBirth: input.dateOfBirth,
      email: input.email,
      epkLink: input.epkLink,
      eventName: input.eventName,
      firstName: input.firstName,
      hospitality: input.hospitality || "",
      lastName: input.lastName,
      paymentEmail: input.paymentEmail,
    };

    if (input.fileImage) {

      const processed = await this.imageProcessor.process(input.fileImage);

      if (!processed.success) {
        return { success: false, error: processed.error }
      }

      const fileResultResponse = await this.fileUploader.upload(processed.data);

      if (!fileResultResponse.success) {
        return { success: false, error: fileResultResponse.error }
      }

      payload.fileImage = fileResultResponse.data

    }



    const formResultResponse = await this.formRepository.save(payload);

    if (!formResultResponse.success) {
      return { success: false, error: formResultResponse.error }
    }

    return { success: true, data: formResultResponse.data }

  }
}
