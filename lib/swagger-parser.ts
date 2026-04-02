import type { ParsedEndpoint } from "@/types/flow";

interface OpenAPIV3Document {
  openapi?: string;
  info?: unknown;
  paths?: Record<string, any>;
}

const HTTP_METHODS = ["get", "post", "put", "delete", "patch", "options", "head"];

export function parseOpenApiDocument(doc: OpenAPIV3Document): ParsedEndpoint[] {
  const endpoints: ParsedEndpoint[] = [];
  const paths = doc.paths ?? {};

  for (const [path, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== "object") continue;

    for (const method of HTTP_METHODS) {
      const operation = (pathItem as any)[method];
      if (!operation) continue;

      const summary: string | undefined = operation.summary;

      // Parameters (path-level + operation-level)
      const allParams = [
        ...(pathItem.parameters ?? []),
        ...(operation.parameters ?? []),
      ];

      const queryParams: ParsedEndpoint["queryParams"] = [];
      const headers: ParsedEndpoint["headers"] = [];

      for (const param of allParams) {
        if (!param || typeof param !== "object") continue;
        const name = param.name;
        const required = Boolean(param.required);
        const schema = param.schema;

        if (param.in === "query") {
          queryParams.push({ name, required, schema });
        } else if (param.in === "header") {
          headers.push({ name, required, schema });
        }
      }

      // Request body (on cherche application/json en priorité)
      let bodySchema: unknown;
      const requestBody = operation.requestBody;
      const content = requestBody?.content;
      if (content && typeof content === "object") {
        const jsonContent =
          content["application/json"] ?? Object.values(content)[0];
        bodySchema = jsonContent?.schema;
      }

      endpoints.push({
        method: method.toUpperCase(),
        path,
        summary,
        bodySchema,
        queryParams,
        headers,
      });
    }
  }

  return endpoints;
}

