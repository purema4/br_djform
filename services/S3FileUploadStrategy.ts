import { IFileUploadStrategy } from "@/lib/DJFormUseCase";
import { Result } from "@/types/generics";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export class S3FileUploadStrategy implements IFileUploadStrategy {

    private s3: S3Client;

    constructor(private bucket: string, region: string) {
        this.s3 = new S3Client({ region });
    }

    async upload(file: File, key?: string): Promise<Result<string>> {
        // Never trust the client-supplied filename in the object key: keep only a safe extension.
        const ext = (file.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
        const fileKey = key ?? `djregistration_uploads/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;

        const arrayBuffer = await file.arrayBuffer();

        try {
            await this.s3.send(
                new PutObjectCommand({
                    Bucket: this.bucket,
                    Key: fileKey,
                    Body: Buffer.from(arrayBuffer),
                    ContentType: file.type,
                })
            );
        } catch (error) {
            console.error("S3 upload failed:", error);
            return {success: false, error: "Unable to submit file to S3"}
        }

        return {success: true, data: `https://${this.bucket}.s3.amazonaws.com/${fileKey}`}
    }
}