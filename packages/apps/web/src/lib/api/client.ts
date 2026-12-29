export interface ApiRequestOptions extends Omit<
  RequestInit,
  "method" | "body"
> {
  next?: {
    revalidate?: number | false;
    tags?: string[];
  };
}

type FetchOptions = RequestInit & {
  next?: ApiRequestOptions["next"];
};

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(
    message: string,
    status: number,
    payload: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export class ApiNetworkError extends Error {
  readonly originalError: unknown;

  constructor(originalError: unknown) {
    super("Unable to connect to the API.");
    this.name = "ApiNetworkError";
    this.originalError = originalError;
  }
}

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"
).replace(/\/+$/, "");

async function request<TResponse, TBody = never>(
  method: string,
  path: string,
  body?: TBody,
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const cache =
    options.cache ??
    (options.next?.revalidate === 0
      ? "no-store"
      : options.next
        ? "force-cache"
        : "no-store");
  const fetchOptions: FetchOptions = {
    ...options,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache,
  };

  let response: Response;
  try {
    response = await fetch(
      `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`,
      fetchOptions,
    );
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }
    throw new ApiNetworkError(error);
  }

  const responseText = await response.text();
  let payload: unknown;
  if (responseText) {
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      if (response.ok) {
        throw new ApiError(
          "The API returned an invalid JSON response.",
          response.status,
          responseText,
        );
      }
      payload = responseText;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      getErrorMessage(payload, response.status),
      response.status,
      payload,
    );
  }

  return payload as TResponse;
}

function getErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === "object" && payload !== null && "message" in payload) {
    const message = payload.message;
    if (typeof message === "string" && message.trim()) {
      return message;
    }
    if (
      Array.isArray(message) &&
      message.every((item) => typeof item === "string")
    ) {
      return message.join(", ");
    }
  }

  return `API request failed with status ${status}.`;
}

export const apiClient = {
  get<TResponse>(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<TResponse> {
    return request<TResponse>("GET", path, undefined, options);
  },

  post<TResponse, TBody>(
    path: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Promise<TResponse> {
    return request<TResponse, TBody>("POST", path, body, options);
  },

  patch<TResponse, TBody>(
    path: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Promise<TResponse> {
    return request<TResponse, TBody>("PATCH", path, body, options);
  },

  delete<TResponse>(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<TResponse> {
    return request<TResponse>("DELETE", path, undefined, options);
  },
};
