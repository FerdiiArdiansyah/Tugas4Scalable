"use client";

import { NodeSnapshot } from "../types";

interface Props {
  nodes: NodeSnapshot[];
  network: Record<string, Record<string, boolean>>;
}

export default function DataTable({ nodes, network }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-slate-300 border-collapse">
        <thead>
          <tr className="text-slate-500 border-b border-slate-700">
            <th className="text-left py-2 px-3">Node</th>
            <th className="text-right py-2 px-3">Data</th>
            <th className="text-right py-2 px-3">Status</th>
            <th className="text-right py-2 px-3">Updated By</th>
            <th className="text-right py-2 px-3">Connections</th>
          </tr>
        </thead>
        <tbody>
          {nodes.map((n) => {
            const connectedTo = nodes
              .filter((other) => other.id !== n.id && network[n.id]?.[other.id])
              .map((o) => o.id);
            const isolated = connectedTo.length === 0;
            return (
              <tr key={n.id} className="border-b border-slate-800 hover:bg-slate-800/50 transition-colors">
                <td className="py-2 px-3 font-bold text-cyan-300">Node {n.id}</td>
                <td className="text-right py-2 px-3 font-mono text-white">{n.data}</td>
                <td className="text-right py-2 px-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      n.online ? "bg-green-900 text-green-300" : "bg-red-900 text-red-300"
                    }`}
                  >
                    {n.online ? "online" : "offline"}
                  </span>
                </td>
                <td className="text-right py-2 px-3 text-slate-400">{n.updatedBy}</td>
                <td className="text-right py-2 px-3">
                  {isolated ? (
                    <span className="text-red-400 font-semibold">Isolated</span>
                  ) : (
                    <span className="text-cyan-400">{connectedTo.join(", ")}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Connection Matrix */}
      {nodes.length > 0 && (
        <div className="mt-4">
          <p className="text-slate-500 text-[10px] mb-2 uppercase tracking-widest">Connection Matrix</p>
          <div className="overflow-x-auto">
            <table className="text-[11px] border-collapse">
              <thead>
                <tr>
                  <th className="w-8 h-8" />
                  {nodes.map((n) => (
                    <th key={n.id} className="w-8 h-8 text-slate-400 font-normal">
                      {n.id}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nodes.map((from) => (
                  <tr key={from.id}>
                    <td className="w-8 h-8 text-slate-400 font-bold pr-2">{from.id}</td>
                    {nodes.map((to) => {
                      const same = from.id === to.id;
                      const ok = same || (network[from.id]?.[to.id] ?? false);
                      return (
                        <td
                          key={to.id}
                          className={`w-8 h-8 text-center font-bold rounded ${
                            same
                              ? "text-slate-600"
                              : ok
                              ? "text-green-400"
                              : "text-red-400"
                          }`}
                        >
                          {same ? "—" : ok ? "✔" : "✘"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
