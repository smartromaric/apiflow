"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FlowCanvas } from "@/components/FlowCanvas";
import { NodeConfigPanel } from "@/components/NodeConfigPanel";
import type {
  ExecutionContext,
  Flow,
  FlowNode,
  HttpNodeConfig,
  ParsedEndpoint,
  ValueSource,
} from "@/types/flow";
import type { Edge } from "reactflow";
import { ValueSourceField } from "@/components/ValueSourceField";

const STORAGE_KEY = "apiflow:flow-1";

const METHOD_BADGE: Record<string, string> = {
  GET: "bg-blue-100 text-blue-700",
  POST: "bg-emerald-100 text-emerald-700",
  PUT: "bg-amber-100 text-amber-700",
  PATCH: "bg-orange-100 text-orange-700",
  DELETE: "bg-red-100 text-red-700",
};

function createHttpNodeFromEndpoint(
  ep: ParsedEndpoint,
  index: number
): FlowNode {
  const id = `${ep.method.toLowerCase()}-${ep.path.replace(/\//g, "_").replace(/[{}]/g, "").replace(/^_/, "")}-${index}`;

  // URL complète si baseUrl disponible, sinon juste le path
  const url =
    ep.baseUrl && !ep.baseUrl.startsWith("{")
      ? ep.baseUrl.replace(/\/+$/, "") + ep.path
      : ep.path;

  const config: HttpNodeConfig = {
    method: ep.method,
    url,
    pathParams: {},
    headers: {},
    query: {},
    body: { type: "static", value: "" },
  };

  // Pré-remplir les path params depuis le schema OpenAPI
  for (const pp of ep.pathParams ?? []) {
    config.pathParams[pp.name] = { type: "static", value: "" };
  }

  // Pré-remplir les query params depuis le schema OpenAPI
  for (const qp of ep.queryParams ?? []) {
    config.query[qp.name] = { type: "static", value: "" };
  }

  return {
    id,
    type: "http",
    label: ep.summary,
    position: { x: 100 + (index % 4) * 280, y: 80 + Math.floor(index / 4) * 160 },
    config,
  };
}

function loadSavedFlow(): { nodes: FlowNode[]; edges: Edge[]; globalHeaders?: Record<string, ValueSource>; environment?: Record<string, string> } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function FlowsPage() {
  const [flowId] = useState("flow-1");
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [environment, setEnvironment] = useState<Record<string, string>>({});
  const [globalHeaders, setGlobalHeaders] = useState<Record<string, ValueSource>>({});
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [executionContext, setExecutionContext] =
    useState<ExecutionContext | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [swaggerUrl, setSwaggerUrl] = useState("");
  const [swaggerEndpoints, setSwaggerEndpoints] = useState<ParsedEndpoint[]>([]);
  const [detectedBaseUrl, setDetectedBaseUrl] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Charger le flow sauvegardé au montage
  useEffect(() => {
    const saved = loadSavedFlow();
    if (saved) {
      setNodes(saved.nodes ?? []);
      setEdges(saved.edges ?? []);
      if (saved.globalHeaders) setGlobalHeaders(saved.globalHeaders);
      if (saved.environment) setEnvironment(saved.environment);
    }
  }, []);

  // Sauvegarder automatiquement quand nodes/edges changent
  useEffect(() => {
    if (nodes.length === 0 && edges.length === 0) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ nodes, edges, globalHeaders, environment }));
    setSaved(true);
    const t = setTimeout(() => setSaved(false), 1500);
    return () => clearTimeout(t);
  }, [nodes, edges, globalHeaders, environment]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const handleImportSwagger = useCallback(async () => {
    setError(null);
    setSwaggerEndpoints([]);
    setDetectedBaseUrl("");
    if (!swaggerUrl) return;

    try {
      const res = await fetch("/api/swagger/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: swaggerUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Import failed");

      const endpoints: ParsedEndpoint[] = data.endpoints ?? [];
      setSwaggerEndpoints(endpoints);

      // Détecter la baseUrl depuis le premier endpoint qui en a une
      const firstBase = endpoints.find((e) => e.baseUrl)?.baseUrl;
      if (firstBase) {
        setDetectedBaseUrl(firstBase);
        // Injecter automatiquement dans l'environnement si pas encore defini
        setEnvironment((prev) => ({
          BASE_URL: firstBase,
          ...prev,
        }));
      }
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

  const handleAddAllEndpoints = useCallback(() => {
    const newNodes = swaggerEndpoints.map((ep, i) =>
      createHttpNodeFromEndpoint(ep, nodes.length + i)
    );
    setNodes((prev) => [...prev, ...newNodes]);
  }, [swaggerEndpoints, nodes.length]);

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
      globalHeaders,
    };

    try {
      const res = await fetch("/api/flow/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(flow),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Execution failed");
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

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) {
        setSelectedNodeId(null);
      }
    },
    [selectedNodeId]
  );

  const handleNodePositionChange = useCallback(
    (nodeId: string, position: { x: number; y: number }) => {
      setNodes((prev) =>
        prev.map((n) => (n.id === nodeId ? { ...n, position } : n))
      );
    },
    []
  );

  const handleClearFlow = useCallback(() => {
    if (!confirm("Supprimer tous les nœuds du flow ?")) return;
    setNodes([]);
    setEdges([]);
    setExecutionContext(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const handleUpdateEnvVar = useCallback(
    (key: string, value: string) =>
      setEnvironment((prev) => ({ ...prev, [key]: value })),
    []
  );

  const handleDeleteEnvVar = useCallback((key: string) => {
    setEnvironment((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const handleAddEnvVar = useCallback(() => {
    const key = prompt("Nom de la variable d'environnement ?");
    if (!key) return;
    setEnvironment((prev) => ({ ...prev, [key]: "" }));
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-gray-900">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 px-6 py-3 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-lg">⚡</span>
            <div>
              <h1 className="text-sm font-bold text-zinc-900">
                API Flow Orchestrator
              </h1>
              <p className="text-[10px] text-zinc-400">
                {nodes.length} nœud{nodes.length !== 1 ? "s" : ""} · {edges.length} connexion{edges.length !== 1 ? "s" : ""}
                {saved && <span className="ml-2 text-emerald-500">✓ sauvegardé</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {nodes.length > 0 && (
              <button
                type="button"
                onClick={handleClearFlow}
                className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
              >
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={handleRunFlow}
              disabled={isRunning || nodes.length === 0}
              className="flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRunning ? (
                <>
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  Exécution…
                </>
              ) : (
                <>▶ Exécuter</>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-3 p-4">
        {/* Import + Environnement */}
        <section className="flex gap-3">
          {/* Import Swagger */}
          <div className="flex-1 rounded-xl border border-zinc-200 bg-white p-3">
            <h2 className="text-xs font-semibold text-zinc-800">
              Import OpenAPI / Swagger
            </h2>
            <div className="mt-2 flex gap-2">
              <input
                className="flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs font-mono text-zinc-900 placeholder:text-zinc-400"
                placeholder="https://api.example.com/openapi.json"
                value={swaggerUrl}
                onChange={(e) => setSwaggerUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleImportSwagger()}
              />
              <button
                type="button"
                onClick={handleImportSwagger}
                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Importer
              </button>
            </div>

            {detectedBaseUrl && (
              <p className="mt-1.5 text-[11px] text-blue-600">
                🌐 Base URL détectée :{" "}
                <code className="font-mono">{detectedBaseUrl}</code>
              </p>
            )}

            {swaggerEndpoints.length > 0 && (
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] text-zinc-500">
                    {swaggerEndpoints.length} endpoint{swaggerEndpoints.length > 1 ? "s" : ""} disponibles
                  </span>
                  <button
                    type="button"
                    onClick={handleAddAllEndpoints}
                    className="text-[11px] font-medium text-blue-600 underline"
                  >
                    Tout ajouter
                  </button>
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                  {swaggerEndpoints.map((ep) => (
                    <button
                      key={`${ep.method}-${ep.path}`}
                      type="button"
                      onClick={() => handleAddNodeFromEndpoint(ep)}
                      className="flex w-full items-center gap-2 rounded-lg border border-zinc-100 bg-zinc-50 px-2.5 py-1.5 text-left text-xs hover:border-zinc-300 hover:bg-white"
                    >
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${METHOD_BADGE[ep.method] ?? "bg-zinc-100 text-zinc-700"
                          }`}
                      >
                        {ep.method}
                      </span>
                      <span className="flex-1 truncate font-mono text-[11px] text-zinc-700">
                        {ep.path}
                      </span>
                      {ep.summary && (
                        <span className="hidden truncate text-[10px] text-zinc-400 sm:block">
                          {ep.summary}
                        </span>
                      )}
                      <span className="shrink-0 text-[10px] text-zinc-400">+</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex w-72 flex-col gap-3">
            {/* Headers Globaux */}
            <div className="rounded-xl border border-zinc-200 bg-white p-3">
              <h2 className="text-xs font-semibold text-zinc-800">Headers globaux</h2>
              <div className="mt-2 text-xs">
                {Object.entries(globalHeaders).length === 0 && (
                  <p className="text-[11px] text-zinc-400 mb-2">Injectés dans toutes les requêtes.</p>
                )}
                {Object.entries(globalHeaders).map(([key, value]) => (
                  <div key={key} className="relative mb-2 border-b border-zinc-100 pb-2 last:mb-0 last:border-0 last:pb-0">
                    <div className="absolute right-0 top-0 z-10">
                      <button
                        onClick={() => {
                          setGlobalHeaders((prev) => {
                            const next = { ...prev };
                            delete next[key];
                            return next;
                          });
                        }}
                        className="text-zinc-300 hover:text-red-500 text-[10px]"
                        title="Supprimer"
                      >
                        ✕
                      </button>
                    </div>
                    <ValueSourceField
                      label={key}
                      value={value}
                      envKeys={Object.keys(environment)}
                      nodeIds={nodes.map((n) => n.id)}
                      onChange={(next) =>
                        setGlobalHeaders((prev) => ({ ...prev, [key]: next }))
                      }
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const key = prompt("Nom du Header global (ex: Authorization) ?");
                    if (!key) return;
                    setGlobalHeaders((prev) => ({
                      ...prev,
                      [key]: { type: "static", value: "" },
                    }));
                  }}
                  className="mt-1 text-[11px] text-blue-600 underline"
                >
                  + Ajouter un Header commun
                </button>
              </div>
            </div>

            {/* Variables d'environnement */}
            <div className="rounded-xl border border-zinc-200 bg-white p-3">
              <h2 className="text-xs font-semibold text-zinc-800">Environnement</h2>
              <div className="mt-2 space-y-1.5 text-xs">
                {Object.entries(environment).map(([key, value]) => (
                  <div key={key} className="flex items-center gap-1.5">
                    <span className="w-24 shrink-0 truncate text-[11px] font-medium text-zinc-600">
                      {key}
                    </span>
                    <input
                      className="flex-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-mono"
                      value={value}
                      onChange={(e) => handleUpdateEnvVar(key, e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteEnvVar(key)}
                      className="shrink-0 text-zinc-300 hover:text-red-400"
                      title="Supprimer"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleAddEnvVar}
                  className="mt-1 text-[11px] text-blue-600 underline"
                >
                  + Ajouter une variable
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Erreur */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            ⚠️ {error}
          </div>
        )}

        {/* Canvas + Panel config */}
        <section className="flex flex-1 gap-3">
          <div className="flex-1">
            <FlowCanvas
              flowNodes={nodes}
              edges={edges}
              onEdgesChangeExternal={setEdges}
              onDeleteNode={handleDeleteNode}
              onNodePositionChange={handleNodePositionChange}
              executionContext={executionContext}
              onSelectNode={setSelectedNodeId}
            />
          </div>
          <div className="w-80">
            <NodeConfigPanel
              node={selectedNode}
              onChange={handleUpdateNode}
              environment={environment}
              executionContext={executionContext}
              allNodes={nodes}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
