export type EndpointStatus =
  | "WORKING"
  | "SLOW"
  | "RATE LIMITED"
  | "INVALID RESPONSE"
  | "NOT FOUND"
  | "SERVER ERROR"
  | "TIMEOUT"
  | "UNKNOWN";

export interface DiagnosticRecord {
  provider: string;
  endpoint: string;
  httpStatus: number | null;
  contentType: string | null;
  responseTimeMs: number;
  errorMessage?: string;
  timestamp: string;
  attempts: number;
  status: EndpointStatus;
}

const MAX_RECORDS = 100;
const records: DiagnosticRecord[] = [];
const latestByKey = new Map<string, DiagnosticRecord>();

export function classifyStatus(httpStatus: number | null, contentType: string | null, ms: number, errMsg?: string): EndpointStatus {
  if (errMsg && /abort|timeout/i.test(errMsg)) return "TIMEOUT";
  if (httpStatus === null || httpStatus === 0) return "UNKNOWN";
  if (httpStatus === 429) return "RATE LIMITED";
  if (httpStatus === 404) return "NOT FOUND";
  if (httpStatus >= 500) return "SERVER ERROR";
  if (httpStatus >= 200 && httpStatus < 300) {
    if (errMsg || !contentType?.toLowerCase().includes("json")) return "INVALID RESPONSE";
    if (ms > 3000) return "SLOW";
    return "WORKING";
  }
  return "INVALID RESPONSE";
}

export function recordDiagnostic(entry: DiagnosticRecord) {
  const key = `${entry.provider}:${entry.endpoint}`;
  latestByKey.delete(key);
  latestByKey.set(key, entry);
  if (latestByKey.size > MAX_RECORDS) {
    const oldest = latestByKey.keys().next().value;
    if (oldest !== undefined) latestByKey.delete(oldest);
  }
  records.unshift(entry);
  if (records.length > MAX_RECORDS) records.length = MAX_RECORDS;
}

export function getDiagnostics() {
  return {
    summary: [...latestByKey.values()],
    recent: records.slice(0, 30)
  };
}

