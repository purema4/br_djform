// Shared limits for the artist picture. The browser shrinks any image to fit these before upload;
// the server re-checks and re-encodes, so nothing here is trusted from the client.

/** Longest edge, in pixels, of the stored picture. */
export const MAX_DIMENSION = 2560

/** Size the browser aims for after compression. */
export const TARGET_BYTES = 2.5 * 1024 * 1024

/** Hard cap on what the server accepts (server action body limit is 5 MB, including other fields). */
export const UPLOAD_MAX_BYTES = 4.5 * 1024 * 1024

/** Decompression-bomb guard for the server: refuse images whose header claims more pixels than this. */
export const MAX_INPUT_PIXELS = 40_000_000

/** Formats the server will decode. Anything else is rejected after sniffing the real bytes. */
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"]
