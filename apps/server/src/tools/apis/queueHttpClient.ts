import { AsyncLocalStorage } from "async_hooks";

import { logger } from "../logger";

export type RequestPriority = "normal" | "high";

// How a request that was sent ended. retried429 is a short rate limit, also
// the last one when the retries ran out; ban and quota are the 429s that block
// every request for a while; error is a 5xx, a timeout or a network error.
export type RequestOutcome =
  | "ok"
  | "retried429"
  | "ban"
  | "quota"
  | "error"
  | "clientError";

// What Spotify said with a 429. until is set for bans and quota blocks,
// gaveUp when the retries of a short 429 ran out.
export interface LimitDetails {
  until?: Date;
  retryAfter: string | null;
  body: string;
  gaveUp?: boolean;
}

export type OutcomeObserver = (
  outcome: RequestOutcome,
  request: { method: string; url: string; source?: string; sentAt: Date },
  limit?: LimitDetails,
) => void;

// Names what is making the requests started inside run(), for the observer
export const requestSource = new AsyncLocalStorage<string>();

interface HttpClientRequestConfig {
  method: string;
  url: string;
  // Sent as JSON, URLSearchParams as a form
  data?: any;
  params?: Record<string, string>;
  headers?: Record<string, string>;
  priority?: RequestPriority;
  retry429MaxAttempts?: number;
}

interface HttpClientResponse<T> {
  status: number;
  statusText: string;
  data: T;
}

interface QueueItem<T = any> {
  config: HttpClientRequestConfig;
  resolve: (value: HttpClientResponse<T>) => void;
  reject: (reason?: unknown) => void;
  retry429AttemptCount: number;
  source?: string;
}

interface QueueState {
  highPriorityQueue: QueueItem<any>[];
  normalPriorityQueue: QueueItem<any>[];
  isProcessingQueue: boolean;
  // Timestamp until which every request fails without being sent
  rateLimitedUntil: number;
  rateLimitKind: "ban" | "quota";
}

export class HttpError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly body: string;

  constructor(options: { status: number; statusText: string; body: string }) {
    super(
      `HTTP error! status: ${options.status}, statusText: ${options.statusText}, body: ${options.body}`,
    );
    this.status = options.status;
    this.statusText = options.statusText;
    this.body = options.body;
  }
}

export class RateLimitedError extends HttpError {
  constructor(public readonly until: Date) {
    super({
      status: 429,
      statusText: "Too Many Requests",
      body: `Rate limited until ${until.toISOString()}`,
    });
  }
}

// The other side is down or can't be reached, so the same request works later.
// Not a 500: Spotify can answer one item with it for good. The names are those
// of Node's fetch: no connection, a broken off answer and our own timeout.
export const isOutage = (e: unknown) =>
  e instanceof HttpError
    ? [502, 503, 504].includes(e.status)
    : e instanceof Error &&
      (e.name === "TimeoutError" ||
        e.message === "fetch failed" ||
        e.message === "terminated");

const DEFAULT_RETRY_429_MAX_ATTEMPTS = 5;
const DEFAULT_RETRY_AFTER_MS = 1000;
// Longer Retry-After values are not waited for. Spotify bans apps for up to a
// day, and waiting that long here silently hangs every request behind it:
// logins, the missing data repair before the server starts, imports.
const MAX_RETRY_AFTER_MS = 30 * 1000;
// Used when Spotify reports an exhausted quota without a longer Retry-After,
// so the queue does not ask again every second.
const MIN_QUOTA_EXCEEDED_BLOCK_MS = 60 * 1000;
// Every request waits behind the one being sent, so a hanging connection
// would hold up polling, logins and imports alike.
const REQUEST_TIMEOUT_MS = 30 * 1000;

// Spotify answers an exhausted Personal tier quota with a 429 whose body
// carries reason QUOTA_EXCEEDED, other 429s are short rate limits.
function isQuotaExceeded(body: string) {
  try {
    const parsed = JSON.parse(body);
    return (parsed?.error?.reason ?? parsed?.reason) === "QUOTA_EXCEEDED";
  } catch {
    return false;
  }
}

function createQueueState(): QueueState {
  return {
    highPriorityQueue: [],
    normalPriorityQueue: [],
    isProcessingQueue: false,
    rateLimitedUntil: 0,
    rateLimitKind: "ban",
  };
}

export class QueuedHttpClientFactory {
  private readonly queueState: QueueState = createQueueState();

  constructor(
    private readonly options: {
      baseURL: string;
      headers: Record<string, string>;
      minDelayMs?: number;
      onOutcome?: OutcomeObserver;
    },
  ) {}

  // The ban in force, if any
  get rateLimit() {
    const { rateLimitedUntil, rateLimitKind } = this.queueState;
    return rateLimitedUntil > Date.now()
      ? { until: new Date(rateLimitedUntil), kind: rateLimitKind }
      : null;
  }

  // Takes back a ban stored before a restart
  restoreRateLimit(until: Date, kind: "ban" | "quota") {
    if (until.getTime() > this.queueState.rateLimitedUntil) {
      this.queueState.rateLimitedUntil = until.getTime();
      this.queueState.rateLimitKind = kind;
    }
  }

  createClient(headers: Record<string, string>) {
    const mergedHeaders = { ...this.options.headers, ...headers };
    return new QueuedHttpClient(
      this.options.baseURL,
      mergedHeaders,
      this.queueState,
      this.options.minDelayMs,
      this.options.onOutcome,
    );
  }
}

export class QueuedHttpClient {
  constructor(
    private readonly baseURL: string,
    private readonly headers: Record<string, string>,
    private readonly queueState: QueueState = createQueueState(),
    private readonly minDelayMs = 0,
    private readonly onOutcome?: OutcomeObserver,
  ) {}

  request<T = any>(
    config: HttpClientRequestConfig,
  ): Promise<HttpClientResponse<T>> {
    return new Promise<HttpClientResponse<T>>((resolve, reject) => {
      const queueItem: QueueItem<T> = {
        config: {
          ...config,
          headers: { ...this.headers, ...config.headers },
          url: config.url.startsWith("http")
            ? config.url
            : this.baseURL + config.url,
        },
        resolve,
        reject,
        retry429AttemptCount: 0,
        source: requestSource.getStore(),
      };

      this.enqueue(queueItem);

      this.processQueue();
    });
  }

  get<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "get", url });
  }

  delete<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "delete", url });
  }

  head<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "head", url });
  }

  options<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "options", url });
  }

  post<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "post", url });
  }

  put<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "put", url });
  }

  patch<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "patch", url });
  }

  private processQueue() {
    if (this.queueState.isProcessingQueue) {
      return;
    }

    let next = this.dequeueNext();
    // Sending requests during the ban would only collect more 429s. They fail
    // unsent, so all at once: the delay between requests is for sent ones.
    while (next && Date.now() < this.queueState.rateLimitedUntil) {
      next.reject(
        new RateLimitedError(new Date(this.queueState.rateLimitedUntil)),
      );
      next = this.dequeueNext();
    }
    if (!next) {
      return;
    }

    this.queueState.isProcessingQueue = true;

    this.execute(next)
      .catch((error) => {
        next.reject(error);
      })
      .finally(async () => {
        // Throttle between requests, on top of the 429 retry-after handling
        if (this.minDelayMs > 0) {
          await this.sleep(this.minDelayMs);
        }
        this.queueState.isProcessingQueue = false;
        this.processQueue();
      });
  }

  private async execute<T = any>(queueItem: QueueItem<T>) {
    const url = new URL(queueItem.config.url);

    if (queueItem.config.params) {
      Object.entries(queueItem.config.params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const { data } = queueItem.config;
    const jsonBody = data ? JSON.stringify(data) : undefined;
    const payload: RequestInit = {
      method: queueItem.config.method,
      headers: queueItem.config.headers,
      body: data instanceof URLSearchParams ? data : jsonBody,
      credentials: "include",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    };

    // The request counts in the hour it was sent, not the one of the answer
    const sentAt = new Date();
    let response: Response;
    let text: string;
    try {
      response = await fetch(url, payload);
      // A body that breaks off is a failed request, whatever the status
      text = await response.text();
    } catch (e) {
      this.report("error", queueItem, sentAt);
      throw e;
    }

    if (!response.ok) {
      if (response.status !== 429) {
        this.report(
          response.status >= 500 ? "error" : "clientError",
          queueItem,
          sentAt,
        );
        throw new HttpError({
          status: response.status,
          statusText: response.statusText,
          body: text,
        });
      }

      const retryAfterMs = this.parseRetryAfterHeader(response);
      const limit = {
        retryAfter: response.headers.get("retry-after"),
        body: text,
      };
      // An exhausted quota does not come back within a few retries, and
      // every retry is counted against it again.
      const quotaExceeded = isQuotaExceeded(text);
      if (quotaExceeded || retryAfterMs > MAX_RETRY_AFTER_MS) {
        this.queueState.rateLimitedUntil =
          Date.now() +
          (quotaExceeded
            ? Math.max(retryAfterMs, MIN_QUOTA_EXCEEDED_BLOCK_MS)
            : retryAfterMs);
        this.queueState.rateLimitKind = quotaExceeded ? "quota" : "ban";
        const until = new Date(this.queueState.rateLimitedUntil);
        logger.warn(
          quotaExceeded
            ? `The request quota of this Spotify app is used up until ${until.toISOString()}, requests fail until then instead of waiting`
            : `Rate limited by ${url.host} until ${until.toISOString()}, requests fail until then instead of waiting`,
        );
        this.report(quotaExceeded ? "quota" : "ban", queueItem, sentAt, {
          ...limit,
          until,
        });
        throw new RateLimitedError(until);
      }

      const maxAttempts =
        queueItem.config.retry429MaxAttempts ?? DEFAULT_RETRY_429_MAX_ATTEMPTS;
      const gaveUp = queueItem.retry429AttemptCount >= maxAttempts;
      this.report("retried429", queueItem, sentAt, { ...limit, gaveUp });

      // Spotify keeps limiting, so the caller pauses like on a ban (imports
      // and ISRC lookups slow down) instead of asking again right away
      if (gaveUp) {
        logger.warn(
          `Still rate limited by ${url.host} after ${maxAttempts} retries, the request fails`,
        );
        throw new RateLimitedError(new Date(Date.now() + retryAfterMs));
      }

      queueItem.retry429AttemptCount += 1;
      this.requeue(queueItem);

      await this.sleep(retryAfterMs);
      // The requeued item settles the caller's promise when it runs again.
      // Falling through here would parse an already consumed body, reject the
      // caller, and still replay the request afterwards.
      return;
    }

    // Spotify answers some requests (playback control, for instance) with an
    // empty 204, which is a success and not parsable as JSON.
    this.report("ok", queueItem, sentAt);
    queueItem.resolve({
      data: (text ? JSON.parse(text) : undefined) as T,
      status: response.status,
      statusText: response.statusText,
    });
  }

  private report(
    outcome: RequestOutcome,
    queueItem: QueueItem<any>,
    sentAt: Date,
    limit?: LimitDetails,
  ) {
    try {
      this.onOutcome?.(
        outcome,
        {
          method: queueItem.config.method,
          url: queueItem.config.url,
          source: queueItem.source,
          sentAt,
        },
        limit,
      );
    } catch (e) {
      logger.warn("Could not count a request", e);
    }
  }

  private requeue(queueItem: QueueItem<any>) {
    if (queueItem.config.priority === "high") {
      this.queueState.highPriorityQueue.unshift(queueItem);
      return;
    }
    this.queueState.normalPriorityQueue.unshift(queueItem);
  }

  private enqueue(queueItem: QueueItem<any>) {
    if (queueItem.config.priority === "high") {
      this.queueState.highPriorityQueue.push(queueItem);
      return;
    }

    this.queueState.normalPriorityQueue.push(queueItem);
  }

  private dequeueNext() {
    return (
      this.queueState.highPriorityQueue.shift() ??
      this.queueState.normalPriorityQueue.shift()
    );
  }

  private parseRetryAfterHeader(response: Response) {
    const retryAfter = response.headers.get("retry-after");
    if (!retryAfter) {
      return DEFAULT_RETRY_AFTER_MS;
    }

    const retryAfterValue = Array.isArray(retryAfter)
      ? retryAfter[0]
      : retryAfter;

    const retryAfterAsNumber = Number(retryAfterValue);
    if (!Number.isNaN(retryAfterAsNumber)) {
      return Math.max(0, retryAfterAsNumber * 1000);
    }

    const retryAtTimestamp = Date.parse(retryAfterValue);
    if (Number.isNaN(retryAtTimestamp)) {
      return DEFAULT_RETRY_AFTER_MS;
    }

    return Math.max(0, retryAtTimestamp - Date.now());
  }

  private sleep(ms: number) {
    return new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}
