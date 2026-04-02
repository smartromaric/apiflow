"use client";

import { useCallback, useMemo, useState } from "react";
import { FlowCanvas } from "@/components/FlowCanvas";
import { NodeConfigPanel } from "@/components/NodeConfigPanel";
import type {
  ExecutionContext,
  Flow,
  FlowNode,
  HttpNodeConfig,
  ParsedEndpoint,
} from "@/types/flow";
import type { Edge } from "reactflow";

function createHttpNodeFromEndpoint(ep: ParsedEndpoint, index: number): FlowNode {
  const id = `http-${index}-${ep.method}-${ep.path}`;

  const config: HttpNodeConfig = {
    method: ep.method,
    url: ep.path,
    headers: {},
    query: {},
    body: {},
  };

  return {
    id,
    type: "http",
    position: { x: 100 + index * 40, y: 100 + index * 40 },
    config,
  };
}

export default function FlowsPage() {
  const [flowId] = useState("flow-1");
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [environment, setEnvironment] = useState<Record<string, string>>({});
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [executionContext, setExecutionContext] =
    useState<ExecutionContext | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [swaggerUrl, setSwaggerUrl] = useState("");
  const [swaggerEndpoints, setSwaggerEndpoints] = useState<ParsedEndpoint[]>([]);
  const [error, setError] = useState<string | null>(null);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const handleImportSwagger = useCallback(async () => {
    setError(null);
    setSwaggerEndpoints([]);
    if (!swaggerUrl) return;

    try {
      const res = await fetch("/api/swagger/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: swaggerUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Import failed");
      }
      setSwaggerEndpoints(data.endpoints ?? []);
    } catch (e: any) {
      setError(e?.message ?? "Erreur lors de l'import Swagger");
    }
  }, [swaggerUrl]);

  const handleAddNodeFromEndpoint = useCallback(
    (ep: ParsedEndpoint) => {
      const next = createHttpNodeFromEndpoint(ep, nodes.length);
      setNodes((prev) => [...prev, next]);
    },
    [nodes.length]
  );

  const handleRunFlow = useCallback(async () => {
    setIsRunning(true);
    setError(null);
    setExecutionContext(null);

    const flow: Flow = {
      id: flowId,
      nodes,
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      })),
      environment,
    };

    try {
      const res = await fetch("/api/flow/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(flow),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Execution failed");
      }
      setExecutionContext(data.context ?? {});
    } catch (e: any) {
      setError(e?.message ?? "Erreur lors de l'exécution du flow");
    } finally {
      setIsRunning(false);
    }
  }, [edges, environment, flowId, nodes]);

  const handleUpdateNode = useCallback(
    (updated: FlowNode) => {
      setNodes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    },
    []
  );

  const handleUpdateEnvVar = useCallback(
    (key: string, value: string) => {
      setEnvironment((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleAddEnvVar = useCallback(() => {
    const key = prompt("Nom de la variable d'environnement ?");
    if (!key) return;
    setEnvironment((prev) => ({ ...prev, [key]: "" }));
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-gray-900">
      <header className="border-b border-zinc-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-zinc-900">
              API Flow Orchestrator
            </h1>
            <p className="text-xs text-zinc-500">
              Importe un Swagger, crée un flow visuel et exécute tes appels HTTP.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunFlow}
            disabled={isRunning || nodes.length === 0}
            className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRunning ? "Exécution..." : "Exécuter le flow"}
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-4 p-4">
        <section className="flex gap-4">
          <div className="flex-1 rounded-lg border border-zinc-200 bg-white p-3">
            <h2 className="text-xs font-semibold text-zinc-800">
              Import Swagger (OpenAPI v3)
            </h2>
            <div className="mt-2 flex gap-2">
              <input
                className="flex-1 text-gray-900 font-bold rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
                placeholder="URL du document OpenAPI..."
                value={swaggerUrl}
                onChange={(e) => setSwaggerUrl(e.target.value)}
              />
              <button
                type="button"
                onClick={handleImportSwagger}
                className="rounded bg-zinc-900 px-3 py-1 text-xs font-semibold text-white"
              >
                Importer
              </button>
            </div>
            {swaggerEndpoints.length > 0 && (
              <div className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs">
                {swaggerEndpoints.map((ep) => (
                  <button
                    key={`${ep.method}-${ep.path}`}
                    type="button"
                    onClick={() => handleAddNodeFromEndpoint(ep)}
                    className="flex w-full items-center justify-between gap-2 rounded border border-zinc-200 px-2 py-1 text-left hover:bg-zinc-50"
                  >
                    <span className="flex items-center gap-2">
                      <span className="rounded bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                        {ep.method}
                      </span>
                      <span className="font-mono text-[11px]">{ep.path}</span>
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      + Ajouter au flow
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-72 rounded-lg border border-zinc-200 bg-white p-3">
            <h2 className="text-xs font-semibold text-zinc-800">Environnement</h2>
            <div className="mt-2 space-y-1 text-xs">
              {Object.entries(environment).map(([key, value]) => (
                <div key={key} className="flex items-center gap-2">
                  <span className="w-24 truncate text-[11px] font-medium">
                    {key}
                  </span>
                  <input
                    className="flex-1 rounded border border-zinc-300 bg-white px-2 py-1 text-[11px]"
                    value={value}
                    onChange={(e) => handleUpdateEnvVar(key, e.target.value)}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddEnvVar}
                className="mt-1 text-[11px] text-zinc-600 underline"
              >
                + Ajouter une variable
              </button>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <section className="flex flex-1 gap-4">
          <div className="flex-1">
            <FlowCanvas
              flowNodes={nodes}
              edges={edges}
              onEdgesChangeExternal={setEdges}
              executionContext={executionContext}
              onSelectNode={setSelectedNodeId}
            />
          </div>
          <div className="w-80">
            <NodeConfigPanel
              node={selectedNode}
              onChange={handleUpdateNode}
              environment={environment}
              executionContext={executionContext ?? undefined}
            />
          </div>
        </section>

        {selectedNodeId && executionContext && executionContext[selectedNodeId] && (
          <section className="mt-2 grid grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-zinc-200 bg-white p-3">
              <h3 className="text-xs font-semibold text-zinc-800">
                Request ({selectedNodeId})
              </h3>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-zinc-50 p-2 text-[11px]">
                {JSON.stringify(executionContext[selectedNodeId].request, null, 2)}
              </pre>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-3">
              <h3 className="text-xs font-semibold text-zinc-800">
                Response ({selectedNodeId}) — status{" "}
                {executionContext[selectedNodeId].status} •{" "}
                {executionContext[selectedNodeId].duration}ms
              </h3>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-zinc-50 p-2 text-[11px]">
                {executionContext[selectedNodeId].error
                  ? `Error: ${executionContext[selectedNodeId].error}`
                  : JSON.stringify(
                      executionContext[selectedNodeId].response,
                      null,
                      2
                    )}
              </pre>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

