export class ApiError extends Error {
  status = 0;
  publicDemo = false;
}
export async function api<T>(
  url: string,
  methodOrSignal: string | AbortSignal = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const timeout = AbortSignal.timeout(10000);
  const response = await fetch(
    "/api/" + url,
    {
      method: typeof methodOrSignal === "string" ? methodOrSignal : "GET",
      signal: typeof methodOrSignal === "string"
        ? timeout
        : AbortSignal.any([methodOrSignal, timeout]),
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
  const data = await response.json();
  if (!response.ok) {
    const error = new ApiError(data.error || "Zahtjev nije uspio.");
    error.status = response.status;
    error.publicDemo = data.publicDemo === true;
    throw error;
  }
  return data;
}
