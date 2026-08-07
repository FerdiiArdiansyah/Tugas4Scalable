"use client";

import { motion, AnimatePresence } from "framer-motion";
import { NodeSnapshot, NetworkMatrix } from "../types";

interface Props {
  nodes: NodeSnapshot[];
  network: NetworkMatrix;
  selectedNodes: string[];
  onToggleSelect: (id: string) => void;
}

const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  A: { x: 50, y: 15 },
  B: { x: 15, y: 80 },
  C: { x: 85, y: 80 },
  D: { x: 50, y: 50 },
  E: { x: 20, y: 40 },
};

function getPosition(id: string, index: number, total: number) {
  if (NODE_POSITIONS[id]) return NODE_POSITIONS[id];
  const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
  return {
    x: 50 + 38 * Math.cos(angle),
    y: 50 + 38 * Math.sin(angle),
  };
}

export default function NetworkGraph({ nodes, network, selectedNodes, onToggleSelect }: Props) {
  const nodeMap = Object.fromEntries(nodes.map((n, i) => [n.id, { ...n, pos: getPosition(n.id, i, nodes.length) }]));
  const renderedEdges = new Set<string>();

  return (
    <div className="relative w-full aspect-square max-w-md mx-auto select-none">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
        {/* Edges */}
        {nodes.map((from) =>
          nodes.map((to) => {
            if (from.id === to.id) return null;
            const key = [from.id, to.id].sort().join("-");
            if (renderedEdges.has(key)) return null;
            renderedEdges.add(key);

            const connected = network[from.id]?.[to.id] ?? false;
            const fp = nodeMap[from.id]?.pos;
            const tp = nodeMap[to.id]?.pos;
            if (!fp || !tp) return null;

            return (
              <g key={key}>
                <line
                  x1={fp.x}
                  y1={fp.y}
                  x2={tp.x}
                  y2={tp.y}
                  stroke={connected ? "#22d3ee" : "#ef4444"}
                  strokeWidth={connected ? "1.2" : "1"}
                  strokeDasharray={connected ? "none" : "3,2"}
                  opacity={connected ? 0.7 : 0.5}
                />
                {!connected && (
                  <>
                    {/* X mark in the middle of broken links */}
                    <text
                      x={(fp.x + tp.x) / 2}
                      y={(fp.y + tp.y) / 2 + 1.2}
                      textAnchor="middle"
                      fontSize="4"
                      fill="#ef4444"
                      fontWeight="bold"
                    >
                      ✕
                    </text>
                  </>
                )}
              </g>
            );
          })
        )}
      </svg>

      {/* Node circles */}
      {nodes.map((n) => {
        const pos = nodeMap[n.id]?.pos;
        if (!pos) return null;
        const isSelected = selectedNodes.includes(n.id);
        const isOffline = !n.online;

        return (
          <motion.button
            key={n.id}
            onClick={() => onToggleSelect(n.id)}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.95 }}
          >
            <motion.div
              animate={{
                boxShadow: isSelected
                  ? "0 0 0 3px #f59e0b, 0 0 20px #f59e0b88"
                  : isOffline
                  ? "0 0 0 2px #ef4444"
                  : "0 0 0 2px #22d3ee44, 0 0 12px #22d3ee44",
              }}
              className={`w-14 h-14 rounded-full flex flex-col items-center justify-center text-xs font-bold border-2 transition-colors
                ${isOffline ? "bg-red-950 border-red-500 text-red-300" : isSelected ? "bg-amber-900 border-amber-400 text-amber-200" : "bg-cyan-950 border-cyan-400 text-cyan-200"}
              `}
            >
              <span className="text-base font-black">{n.id}</span>
              <AnimatePresence mode="wait">
                <motion.span
                  key={n.data}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className={`text-xs ${isOffline ? "text-red-400" : "text-cyan-300"}`}
                >
                  {n.data}
                </motion.span>
              </AnimatePresence>
            </motion.div>
            <span className={`mt-1 text-[10px] ${isOffline ? "text-red-400" : "text-slate-400"}`}>
              {isOffline ? "offline" : `by ${n.updatedBy}`}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
