import { useState, useCallback } from "react";
import type { Operation } from "../../core/registry.js";
import type { AuthConfig } from "../contexts/AuthContext.js";

export interface RequestResult {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: unknown;
  duration: number;
}

export function useRequest() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RequestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(
    async (
      op: Operation,
      baseUrl: string,
      params: Record<string, string>,
      auth?: AuthConfig,
      customHeaders?: Record<string, string>
    ): Promise<RequestResult> => {
      setLoading(true);
      setError(null);
      setResult(null);

      try {
        // Build URL with path params
        let url = `${baseUrl}${op.path}`;
        const usedParams = new Set<string>();

        for (const p of op.parameters.filter((p) => p.in === "path")) {
          const value = params[p.name];
          if (!value) throw new Error(`Missing required path parameter: ${p.name}`);
          url = url.replace(`{${p.name}}`, encodeURIComponent(value));
          usedParams.add(p.name);
        }

        // Add query parameters
        const queryParts: string[] = [];
        for (const p of op.parameters.filter((p) => p.in === "query")) {
          if (params[p.name]) {
            queryParts.push(
              `${encodeURIComponent(p.name)}=${encodeURIComponent(params[p.name]!)}`
            );
            usedParams.add(p.name);
          }
        }
        if (queryParts.length > 0) url += `?${queryParts.join("&")}`;

        // Build headers
        const headers: Record<string, string> = {
          Accept: "application/json",
          ...customHeaders,
        };

        // Add auth headers
        if (auth) {
          switch (auth.type) {
            case "bearer":
              if (auth.token) headers["Authorization"] = `Bearer ${auth.token}`;
              break;
            case "apikey":
              if (auth.headerName && auth.token)
                headers[auth.headerName] = auth.token;
              break;
            case "basic":
              if (auth.username && auth.password) {
                const encoded = Buffer.from(
                  `${auth.username}:${auth.password}`
                ).toString("base64");
                headers["Authorization"] = `Basic ${encoded}`;
              }
              break;
          }
        }

        // Add header parameters
        for (const p of op.parameters.filter((p) => p.in === "header")) {
          if (params[p.name]) {
            headers[p.name] = params[p.name]!;
            usedParams.add(p.name);
          }
        }

        // Build body from remaining params
        let body: string | undefined;
        const remainingParams: Record<string, string> = {};
        for (const [key, value] of Object.entries(params)) {
          if (!usedParams.has(key) && key !== "body") {
            remainingParams[key] = value;
          }
        }

        if (params["body"]) {
          body = params["body"];
        } else if (op.requestBody && Object.keys(remainingParams).length > 0) {
          body = JSON.stringify(remainingParams);
        }

        if (body) {
          headers["Content-Type"] =
            op.requestBody?.contentType ?? "application/json";
        }

        const start = performance.now();
        const response = await fetch(url, {
          method: op.method.toUpperCase(),
          headers,
          body,
        });
        const duration = Math.round(performance.now() - start);

        const respHeaders: Record<string, string> = {};
        response.headers.forEach((v, k) => {
          respHeaders[k] = v;
        });

        let respBody: unknown;
        const contentType = response.headers.get("content-type") ?? "";
        if (contentType.includes("json")) {
          respBody = await response.json();
        } else {
          respBody = await response.text();
        }

        const res: RequestResult = {
          status: response.status,
          statusText: response.statusText,
          headers: respHeaders,
          body: respBody,
          duration,
        };

        setResult(res);
        setLoading(false);
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        setLoading(false);
        throw err;
      }
    },
    []
  );

  return { loading, result, error, execute };
}
