import { IFileUploadStrategy } from "@/lib/DJFormUseCase";
import { Result } from "@/types/generics";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export class S3FileUploadStrategy implements IFileUploadStrategy {

    private s3: S3Client;

    constructor(private bucket: string, region: string) {
        this.s3 = new S3Client({ region });
    }

    async upload(file: File, key?: string): Promise<Result<string>> {
        const fileKey = key ?? `djregistration_uploads/${crypto.randomUUID()}-${file.name}`;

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
            return {success: false, error: "Unable to submit file to S3"}
        }

        return {success: true, data: `https://${this.bucket}.s3.amazonaws.com/${fileKey}`}
    }
}