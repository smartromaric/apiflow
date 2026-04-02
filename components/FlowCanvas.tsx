"use client";

import React, { useCallback, useEffect } from "react";
import ReactFlow, {
  addEdge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Edge,
  type Node,
  type OnConnect,
  type NodeChange,
  type EdgeChange,
} from "reactflow";
import "reactflow/dist/style.css";

import { HttpNode } from "@/components/HttpNode";
import type { ExecutionContext, FlowNode } from "@/types/flow";

const nodeTypes = {
  http: HttpNode,
};

type Props = {
  flowNodes: FlowNode[];
  edges: Edge[];
  onEdgesChangeExternal: (edges: Edge[]) => void;
  executionContext?: ExecutionContext | null;
  onSelectNode: (nodeId: string) => void;
};

function toReactFlowNodes(
  flowNodes: FlowNode[],
  executionContext?: ExecutionContext | null,
  onSelectNode?: (nodeId: string) => void
): Node[] {
  return flowNodes.map((n) => ({
    id: n.id,
    type: n.type === "http" ? "http" : "default",
    position: n.position ?? { x: Math.random() * 400, y: Math.random() * 400 },
    data:
      n.type === "http"
        ? {
            label: n.id,
            method: (n.config as any).method,
            url: (n.config as any).url,
            nodeId: n.id,
            executionContext,
            onSelect: onSelectNode,
          }
        : { label: n.id },
  }));
}

export function FlowCanvas({
  flowNodes,
  edges,
  onEdgesChangeExternal,
  executionContext,
  onSelectNode,
}: Props) {
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node>([]);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>(edges);

  // Synchronise les FlowNodes venant du parent vers les nodes React Flow
  useEffect(() => {
    setRfNodes(toReactFlowNodes(flowNodes, executionContext, onSelectNode));
  }, [flowNodes, executionContext, onSelectNode, setRfNodes]);

  // Synchronise les edges venant du parent
  useEffect(() => {
    setRfEdges(edges);
  }, [edges, setRfEdges]);

  const onConnect = useCallback<OnConnect>(
    (params) => {
      const next = addEdge(params, rfEdges);
      setRfEdges(next);
      onEdgesChangeExternal(next);
    },
    [rfEdges, onEdgesChangeExternal, setRfEdges]
  );

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChange(changes);
    },
    [onNodesChange]
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      setRfEdges((eds) => {
        const next = onEdgesChange(changes, eds);
        onEdgesChangeExternal(next);
        return next;
      });
    },
    [onEdgesChange, onEdgesChangeExternal, setRfEdges]
  );

  return (
    <div className="h-[560px] w-full rounded-lg border border-zinc-200 bg-white">
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background />
        <MiniMap />
        <Controls />
      </ReactFlow>
    </div>
  );
}

