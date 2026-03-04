// Network  errors


export const NETWORK_ERROR_MESSAGE =
  "Network error. Please check your connection and try again.";

const NETWORK_ERROR_PATTERNS = [
  "Failed to fetch",
  "Network request failed",
  "Load failed",
  "NetworkError",
];


export function isNetworkError(err: unknown): boolean {
  if (err instanceof Error && err.message === NETWORK_ERROR_MESSAGE) {
    return true;
  }
  if (err instanceof TypeError && err.message === "Failed to fetch") {
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message;
    return NETWORK_ERROR_PATTERNS.some((p) => msg.includes(p));
  }
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof (err as { message: unknown }).message === "string"
  ) {
    const msg = (err as { message: string }).message;
    return NETWORK_ERROR_PATTERNS.some((p) => msg.includes(p));
  }
  return false;
}


export function createNetworkError(): Error {
  return new Error(NETWORK_ERROR_MESSAGE);
}
