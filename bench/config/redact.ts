// ============================================================================
// Secret redaction for artifacts and logs
// ============================================================================

const SENSITIVE_PATTERNS = [
  /password/i,
  /secret/i,
  /token/i,
  /key/i,
  /credential/i,
  /connection_string/i,
  /conn_str/i,
  /authorization/i,
  /api_key/i,
  /apikey/i,
];

const REDACTED = '[REDACTED]';

/**
 * Deep-clones an object and replaces any value whose key matches
 * sensitive patterns with [REDACTED].
 */
export function redact<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => redact(item)) as unknown as T;
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (isSensitiveKey(key) && typeof value === 'string') {
      result[key] = REDACTED;
    } else if (typeof value === 'object' && value !== null) {
      result[key] = redact(value);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(key));
}

/**
 * Redacts sensitive values from a string (e.g. connection strings in logs).
 * Replaces password= and token= values.
 */
export function redactString(str: string): string {
  return str
    .replace(/(password=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(token=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(:\/\/[^:]+:)[^@]+(@)/g, '$1[REDACTED]$2');
}
