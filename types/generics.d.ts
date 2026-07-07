//export type Result<T> = [{ ok: boolean, data: T | null }, string | null];

export type Result<T> = {
    success: true
    data: T
} | {
    success: false
    error: string
}