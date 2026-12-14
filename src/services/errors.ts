/** خطای شبکه (قطع اینترنت): تغییرات در صف می‌مانند و بعداً ارسال می‌شوند */
export class NetworkError extends Error {
  readonly isNetworkError = true;
}

export const isNetworkError = (e: unknown): boolean => !!(e as NetworkError)?.isNetworkError;
