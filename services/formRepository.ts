import { IFormRepository } from "@/lib/DJFormUseCase";
import { FormDataPayload } from "@/types/formdata";
import { Result } from "@/types/generics";

export class FormRepository implements IFormRepository {
  async save(payload: FormDataPayload): Promise<Result<FormDataPayload>> {
    try {
      const response: Response = await fetch(process.env.NEXT_N8N_HOOK_URL || "", {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${process.env.NEXT_BASIC_AUTH_N8N || ""}`
        },
        body: JSON.stringify(payload)
      })

      if(!response.ok) {
        throw new Error(`${response.status} - ${response.statusText}`);
      }

      return [{ok: true, data: payload}, null]

    } catch (e) {

      return [{ok: false, data: null}, e instanceof Error ? e.message : "Unable to submit form to DB"]

    }
  }
}