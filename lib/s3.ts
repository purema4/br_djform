import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({
  region: process.env.AWS_REGION!,
});

export async function generatePresignedUploadUrl(params: {
  bucket: string;
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}) {
  const command = new PutObjectCommand({
    Bucket: params.bucket,
    Key: params.key,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(s3, command, {
    expiresIn: params.expiresInSeconds ?? 60, // default 60s
  });

  return {
    uploadUrl,
    fileUrl: `https://${params.bucket}.s3.amazonaws.com/${params.key}`,
  };
}
