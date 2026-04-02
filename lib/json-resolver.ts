import type { ExecutionContext, ValueSource } from "@/types/flow";

function getByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof path !== "string" || !path.length) return undefined;
  const segments = path.split(".").filter(Boolean);
  let current: any = obj;
  for (const segment of segments) {
    if (current == null) return undefined;
    current = current[segment];
  }
  return current;
}

export function resolveValue(
  source: ValueSource,
  context: ExecutionContext,
  env: Record<string, string>
): unknown {
  if (source.type === "static") {
    return source.value;
  }

  if (source.type === "env") {
    return env[source.key];
  }

  // node source
  const { nodeId, path } = source;
  const nodeResult = context[nodeId];
  if (!nodeResult) return undefined;

  // Support chemins du type "response.data.token" ou "request.headers.Authorization"
  // Si aucun préfixe explicite, on suppose "response."
  const effectivePath =
    path.startsWith("request.") || path.startsWith("response.")
      ? path
      : `response.${path}`;

  return getByPath(nodeResult, effectivePath);
}

