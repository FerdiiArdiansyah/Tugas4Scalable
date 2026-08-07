"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wifi, WifiOff, RefreshCw, Zap, Send, PlusCircle, RotateCcw, Cpu } from "lucide-react";

import { useSimulation } from "./use-simulation";
import NetworkGraph from "./components/NetworkGraph";
import EventLog from "./components/EventLog";
import DataTable from "./components/DataTable";

import {
  writeValue,
  partitionNodes,
  healNetwork,
  syncNodes,
  setMode,
  resetSimulation,
  addNode,
} from "./api-client";

export default function HomePage() {
  const { state, connected, logs } = useSimulation();

  const [writeNodeId, setWriteNodeId] = useState("A");
  const [writeVal, setWriteVal] = useState(150);
  const [selectedNodes, setSelectedNodes] = useState<string[]>([]);
  const [newNodeId, setNewNodeId] = useState("D");
  const [newNodeVal, setNewNodeVal] = useState(100);
  const [loading, setLoading] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"graph" | "table">("graph");

  const busy = (key: string) => loading === key;

  async function run(key: string, fn: () => Promise<unknown>) {
    setLoading(key);
    try {
      await fn();
    } finally {
      setLoading(null);
    }
  }

  function toggleSelect(id: string) {
    setSelectedNodes((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const isPartitioned = !Object.entries(state.network).every(([from, row]) =>
    Object.entries(row).every(([to, ok]) => from === to || ok)
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Cpu className="w-6 h-6 text-cyan-400" />
            <div>
              <h1 className="text-base font-bold text-white leading-tight">CAP Theorem Simulator</h1>
              <p className="text-[10px] text-slate-500">Distributed Systems — Interactive Simulation</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 text-xs">
              <span className="text-slate-500">Mode:</span>
              <span
                className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                  state.mode === "CP"
                    ? "bg-violet-900 text-violet-300"
                    : "bg-orange-900 text-orange-300"
                }`}
              >
                {state.mode}
              </span>
            </div>
            {isPartitioned && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-950 text-red-300 border border-red-700"
              >
                <WifiOff className="w-3 h-3" /> Partitioned
              </motion.span>
            )}
            <span className={`flex items-center gap-1 text-xs ${connected ? "text-green-400" : "text-red-400"}`}>
              {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {connected ? "Live" : "Offline"}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="flex gap-2 border-b border-slate-800 pb-3">
            {(["graph", "table"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeTab === tab ? "bg-cyan-900 text-cyan-300" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {tab === "graph" ? "Network Graph" : "Data Table"}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "graph" ? (
              <motion.div
                key="graph"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-slate-900 rounded-xl border border-slate-800 p-6"
              >
                <p className="text-xs text-slate-500 mb-4 text-center">
                  Click nodes to select for partition. Solid cyan = connected, dashed red = broken.
                </p>
                <NetworkGraph
                  nodes={state.nodes}
                  network={state.network}
                  selectedNodes={selectedNodes}
                  onToggleSelect={toggleSelect}
                />
                {selectedNodes.length > 0 && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-xs text-amber-400 text-center mt-3"
                  >
                    Selected for partition: <strong>{selectedNodes.join(", ")}</strong>
                  </motion.p>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="table"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-slate-900 rounded-xl border border-slate-800 p-6"
              >
                <DataTable nodes={state.nodes} network={state.network} />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="bg-slate-900 rounded-xl border border-slate-800 p-4">
            <h2 className="text-sm font-semibold text-slate-300 mb-3">Event Log</h2>
            <EventLog logs={logs} />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <Card title="CAP Mode">
            <p className="text-xs text-slate-400 mb-3">
              <strong className="text-violet-300">CP</strong>: Rejects writes during partition to stay consistent.
              <br />
              <strong className="text-orange-300">AP</strong>: Accepts writes during partition, syncs later.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(["CP", "AP"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => run("mode", () => setMode(m))}
                  disabled={busy("mode")}
                  className={`py-2 rounded-lg text-sm font-bold transition-all ${
                    state.mode === m
                      ? m === "CP"
                        ? "bg-violet-700 text-white ring-2 ring-violet-400"
                        : "bg-orange-700 text-white ring-2 ring-orange-400"
                      : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </Card>

          <Card title="Send Write Request">
            <p className="text-xs text-slate-400 mb-3">Simulate a client writing a value to a node.</p>
            <div className="flex gap-2 mb-2">
              <div className="flex-1">
                <label className="block text-[10px] text-slate-500 mb-1">Target Node</label>
                <select
                  value={writeNodeId}
                  onChange={(e) => setWriteNodeId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-sm text-white"
                >
                  {state.nodes.map((n) => (
                    <option key={n.id} value={n.id}>Node {n.id}</option>
                  ))}
                </select>
              </div>
              <div className="flex-1">
                <label className="block text-[10px] text-slate-500 mb-1">Value</label>
                <input
                  type="number"
                  value={writeVal}
                  onChange={(e) => setWriteVal(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-sm text-white"
                />
              </div>
            </div>
            <CtaButton loading={busy("write")} onClick={() => run("write", () => writeValue(writeNodeId, writeVal))} icon={<Send className="w-3.5 h-3.5" />} label="Send Write" color="cyan" />
          </Card>

          <Card title="Network Partition">
            <p className="text-xs text-slate-400 mb-3">Select nodes in the graph then partition them, or heal all connections.</p>
            <div className="flex flex-col gap-2">
              <CtaButton
                loading={busy("partition")}
                onClick={() => { if (selectedNodes.length === 0) return; run("partition", () => partitionNodes(selectedNodes)); setSelectedNodes([]); }}
                disabled={selectedNodes.length === 0}
                icon={<WifiOff className="w-3.5 h-3.5" />}
                label={selectedNodes.length > 0 ? `Partition [${selectedNodes.join(",")}]` : "Select nodes first"}
                color="red"
              />
              <CtaButton loading={busy("heal")} onClick={() => run("heal", healNetwork)} icon={<Wifi className="w-3.5 h-3.5" />} label="Heal Network" color="green" />
            </div>
          </Card>

          <Card title="Synchronization">
            <p className="text-xs text-slate-400 mb-3">After healing, sync all reachable nodes using last-write-wins.</p>
            <CtaButton loading={busy("sync")} onClick={() => run("sync", syncNodes)} icon={<RefreshCw className="w-3.5 h-3.5" />} label="Sync Nodes" color="amber" />
          </Card>

          <Card title="Add Node">
            <div className="flex gap-2 mb-2">
              <div className="flex-1">
                <label className="block text-[10px] text-slate-500 mb-1">ID</label>
                <input value={newNodeId} onChange={(e) => setNewNodeId(e.target.value.toUpperCase().slice(0, 1))} className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-sm text-white font-bold" maxLength={1} />
              </div>
              <div className="flex-1">
                <label className="block text-[10px] text-slate-500 mb-1">Init Value</label>
                <input type="number" value={newNodeVal} onChange={(e) => setNewNodeVal(Number(e.target.value))} className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-sm text-white" />
              </div>
            </div>
            <CtaButton loading={busy("addNode")} onClick={() => run("addNode", () => addNode(newNodeId, newNodeVal))} icon={<PlusCircle className="w-3.5 h-3.5" />} label="Add Node" color="cyan" />
          </Card>

          <Card title="Reset Simulation">
            <p className="text-xs text-slate-400 mb-3">Restore all nodes to 100, heal network, clear all partitions.</p>
            <CtaButton loading={busy("reset")} onClick={() => run("reset", () => resetSimulation(100))} icon={<RotateCcw className="w-3.5 h-3.5" />} label="Reset Everything" color="slate" />
          </Card>
        </div>
      </main>

      <section className="max-w-7xl mx-auto px-4 pb-12">
        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <CAPCard letter="C" title="Consistency" color="violet" description="Every read receives the most recent write. All nodes see the same data at the same time." />
          <CAPCard letter="A" title="Availability" color="orange" description="Every request receives a response. The system stays operational even if some nodes fail." />
          <CAPCard letter="P" title="Partition Tolerance" color="cyan" description="The system continues operating even when network messages between nodes are lost or delayed." />
        </div>
        <p className="text-center text-xs text-slate-500 mt-4">
          According to the CAP Theorem, a distributed system can guarantee at most{" "}
          <strong className="text-slate-300">two of the three</strong> properties simultaneously.
          Since partitions are unavoidable in practice, real systems must choose{" "}
          <strong className="text-violet-300">CP</strong> or <strong className="text-orange-300">AP</strong>.
        </p>
      </section>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 p-4">
      <h2 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
        <Zap className="w-3.5 h-3.5 text-cyan-500" />
        {title}
      </h2>
      {children}
    </div>
  );
}

const colorMap = {
  cyan: "bg-cyan-700 hover:bg-cyan-600 text-white",
  red: "bg-red-800 hover:bg-red-700 text-white",
  green: "bg-green-800 hover:bg-green-700 text-white",
  amber: "bg-amber-700 hover:bg-amber-600 text-white",
  slate: "bg-slate-700 hover:bg-slate-600 text-white",
};

function CtaButton({ loading, onClick, icon, label, color, disabled }: {
  loading: boolean; onClick: () => void; icon: React.ReactNode; label: string; color: keyof typeof colorMap; disabled?: boolean;
}) {
  return (
    <button onClick={onClick} disabled={loading || disabled} className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-all ${loading || disabled ? "opacity-50 cursor-not-allowed" : colorMap[color]}`}>
      {loading ? (
        <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.7, ease: "linear" }}>
          <RefreshCw className="w-3.5 h-3.5" />
        </motion.span>
      ) : icon}
      {label}
    </button>
  );
}

function CAPCard({ letter, title, color, description }: { letter: string; title: string; color: "violet" | "orange" | "cyan"; description: string; }) {
  const cls = {
    violet: { bg: "bg-violet-900/30", border: "border-violet-700", text: "text-violet-300", letter: "text-violet-400" },
    orange: { bg: "bg-orange-900/30", border: "border-orange-700", text: "text-orange-300", letter: "text-orange-400" },
    cyan: { bg: "bg-cyan-900/30", border: "border-cyan-700", text: "text-cyan-300", letter: "text-cyan-400" },
  }[color];
  return (
    <div className={`rounded-xl border p-4 ${cls.bg} ${cls.border}`}>
      <div className={`text-4xl font-black mb-2 ${cls.letter}`}>{letter}</div>
      <h3 className={`text-base font-bold mb-1 ${cls.text}`}>{title}</h3>
      <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
    </div>
  );
}
