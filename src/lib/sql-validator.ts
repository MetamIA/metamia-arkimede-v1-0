import { db } from "@/db";

// Blocked SQL patterns for security
const BLOCKED_PATTERNS = [
  /DROP\s+TABLE/i,
  /DROP\s+INDEX/i,
  /TRUNCATE/i,
  /DELETE\s+FROM/i,
  /ALTER\s+TABLE/i,
  /CREATE\s+TABLE/i,
  /CREATE\s+INDEX/i,
  /INSERT\s+INTO/i,
  /UPDATE\s+/i,
  /;.*?SELECT/i, // Multiple statements
  /PRAGMA/i,
  /ATTACH/i,
  /DETACH/i,
];

interface ValidationResult {
  isValid: boolean;
  error?: string;
  sanitizedQuery?: string;
}

export function validateSQLQuery(sql: string): ValidationResult {
  // Remove extra whitespace
  const trimmed = sql.trim();

  // Must not be empty
  if (!trimmed) {
    return {
      isValid: false,
      error: "Query cannot be empty",
    };
  }

  // Check blocked patterns
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        isValid: false,
        error: "Query contains blocked operations (only SELECT queries allowed)",
      };
    }
  }

  // Must start with SELECT
  if (!trimmed.toUpperCase().startsWith("SELECT")) {
    return {
      isValid: false,
      error: "Only SELECT queries are allowed",
    };
  }

  // Check for multiple statements (basic check)
  if (trimmed.split(";").filter((s) => s.trim()).length > 1) {
    return {
      isValid: false,
      error: "Multiple statements not allowed",
    };
  }

  // Sanitize: remove trailing semicolons
  const sanitized = trimmed.replace(/;\s*$/, "");

  return {
    isValid: true,
    sanitizedQuery: sanitized,
  };
}

export async function executeSafeQuery(sql: string): Promise<any> {
  // Validate query
  const validation = validateSQLQuery(sql);

  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  try {
    // Execute query with timeout protection
    const result = await Promise.race([
      db.all(validation.sanitizedQuery!),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Query timeout (5s)")), 5000)
      ),
    ]);

    return result;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Query execution failed: ${error.message}`);
    }
    throw new Error("Query execution failed: Unknown error");
  }
}
