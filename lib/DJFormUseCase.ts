import type { FormData, FormDataPayload } from "@/types/formdata";
import { Result } from "@/types/generics";

export interface IHCaptchaService {
  verify(token: string): Promise<Result<boolean>>;
}

export interface IFormRepository {
  save(payload: FormDataPayload): Promise<Result<FormDataPayload>>;
}


export interface IFileUploadStrategy {
  upload(file: FormData["fileImage"], key?: string): Promise<Result<string>>
}


export class SubmitFormUseCase {
  constructor(
    private hCaptchaService: IHCaptchaService,
    private fileUploader: IFileUploadStrategy,
    private formRepository: IFormRepository
  ) { }

  async execute(input: FormData): Promise<Result<FormDataPayload>> {


    const [captchaResponse, captchaErrors] = await this.hCaptchaService.verify(input.captchaToken);
    if (!captchaResponse.ok) {
      return [{ ok: false, data: null }, captchaErrors]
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

      const [fileResponse, fileErrors] = await this.fileUploader.upload(input.fileImage);

      if (!fileResponse.ok) {
        return [{ ok: false, data: null }, fileErrors]
      }

      payload.fileImage = fileResponse.data!

    }



    const [formResponse, formErrors] = await this.formRepository.save(payload);

    if (!formResponse.ok) {
      return [{ ok: false, data: null }, formErrors]
    }

    return [formResponse, null]

  }
}
