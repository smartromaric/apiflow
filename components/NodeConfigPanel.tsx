"use client";

import { useMemo } from "react";
import type {
  ExecutionContext,
  FlowNode,
  HttpNodeConfig,
} from "@/types/flow";
import { ValueSourceField } from "@/components/ValueSourceField";

type Props = {
  node: FlowNode | null;
  onChange: (node: FlowNode) => void;
  environment: Record<string, string>;
  executionContext?: ExecutionContext | null;
};

export function NodeConfigPanel({
  node,
  onChange,
  environment,
  executionContext,
}: Props) {
  const envKeys = useMemo(
    () => Object.keys(environment ?? {}),
    [environment]
  );

  if (!node || node.type !== "http") {
    return (
      <div className="flex h-full items-center justify-center text-sm text-zinc-500">
        Sélectionne un node HTTP pour le configurer.
      </div>
    );
  }

  const config = node.config as HttpNodeConfig;

  const updateConfig = (next: Partial<HttpNodeConfig>) => {
    onChange({
      ...node,
      config: {
        ...config,
        ...next,
      },
    });
  };

  return (
    <div className="flex h-full flex-col gap-4 border-l border-zinc-200 bg-zinc-50 p-4">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900">
          Config HTTP ({node.id})
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Configure la requête HTTP pour ce node.
        </p>
      </div>

      <div className="space-y-2">
        <label className="flex flex-col gap-1 text-xs">
          <span>Méthode</span>
          <select
            className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
            value={config.method}
            onChange={(e) => updateConfig({ method: e.target.value })}
          >
            <option>GET</option>
            <option>POST</option>
            <option>PUT</option>
            <option>DELETE</option>
            <option>PATCH</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span>URL</span>
          <input
            className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
            value={config.url}
            onChange={(e) => updateConfig({ url: e.target.value })}
          />
        </label>
      </div>

      <div className="space-y-3 overflow-y-auto pr-1 text-xs">
        <section className="space-y-1">
          <h3 className="font-semibold text-zinc-800">Headers</h3>
          {Object.entries(config.headers).map(([key, value]) => (
            <ValueSourceField
              key={key}
              label={key}
              value={value}
              envKeys={envKeys}
              executionContext={executionContext}
              onChange={(next) =>
                updateConfig({
                  headers: {
                    ...config.headers,
                    [key]: next,
                  },
                })
              }
            />
          ))}
          <button
            type="button"
            className="mt-1 text-[11px] text-zinc-600 underline"
            onClick={() => {
              const name = prompt("Nom du header ?");
              if (!name) return;
              updateConfig({
                headers: {
                  ...config.headers,
                  [name]: { type: "static", value: "" },
                },
              });
            }}
          >
            + Ajouter un header
          </button>
        </section>

        <section className="space-y-1">
          <h3 className="font-semibold text-zinc-800">Query params</h3>
          {Object.entries(config.query).map(([key, value]) => (
            <ValueSourceField
              key={key}
              label={key}
              value={value}
              envKeys={envKeys}
              executionContext={executionContext}
              onChange={(next) =>
                updateConfig({
                  query: {
                    ...config.query,
                    [key]: next,
                  },
                })
              }
            />
          ))}
          <button
            type="button"
            className="mt-1 text-[11px] text-zinc-600 underline"
            onClick={() => {
              const name = prompt("Nom du paramètre ?");
              if (!name) return;
              updateConfig({
                query: {
                  ...config.query,
                  [name]: { type: "static", value: "" },
                },
              });
            }}
          >
            + Ajouter un paramètre
          </button>
        </section>

        <section className="space-y-1">
          <h3 className="font-semibold text-zinc-800">Body (champ par champ)</h3>
          {Object.entries(config.body).map(([key, value]) => (
            <ValueSourceField
              key={key}
              label={key}
              value={value}
              envKeys={envKeys}
              executionContext={executionContext}
              onChange={(next) =>
                updateConfig({
                  body: {
                    ...config.body,
                    [key]: next,
                  },
                })
              }
            />
          ))}
          <button
            type="button"
            className="mt-1 text-[11px] text-zinc-600 underline"
            onClick={() => {
              const name = prompt("Nom du champ body ?");
              if (!name) return;
              updateConfig({
                body: {
                  ...config.body,
                  [name]: { type: "static", value: "" },
                },
              });
            }}
          >
            + Ajouter un champ body
          </button>
        </section>
      </div>
    </div>
  );
}

