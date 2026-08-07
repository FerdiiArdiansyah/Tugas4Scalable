"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { SimState, WSEvent, LogEntry } from "./types";

const WS_URL = "ws://localhost:8080/ws";

const DEFAULT_STATE: SimState = {
  nodes: [],
  network: {},
  mode: "CP",
};

let logCounter = 0;

export function useSimulation() {
  const [state, setState] = useState<SimState>(DEFAULT_STATE);
  const [connected, setConnected] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  const addLog = useCallback(
    (type: string, message: string, variant: LogEntry["variant"] = "info") => {
      const entry: LogEntry = {
        id: ++logCounter,
        time: new Date().toLocaleTimeString(),
        type,
        message,
        variant,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 100));
    },
    []
  );

  useEffect(() => {
    function connect() {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        addLog("connection", "Connected to simulation backend", "success");
      };

      ws.onmessage = (event) => {
        try {
          const msg: WSEvent = JSON.parse(event.data);
          setState({
            nodes: msg.payload.nodes || [],
            network: msg.payload.network || {},
            mode: msg.payload.mode || "CP",
          });

          const extra = msg.payload.extra as Record<string, unknown> | undefined;

          switch (msg.type) {
            case "init":
              addLog("init", "Simulation state loaded", "info");
              break;
            case "write": {
              const decision = (extra as Record<string, unknown>)?.decision as Record<string, unknown>;
              if (decision?.allowed) {
                addLog("write", `✅ Write accepted (${msg.payload.mode} mode): ${decision.reason}`, "success");
              } else {
                addLog("write", `❌ Write rejected (${msg.payload.mode} mode): ${decision?.reason}`, "error");
              }
              break;
            }
            case "partition":
              addLog("partition", `⚡ Network partition applied: ${(extra as Record<string, unknown>)?.message}`, "warning");
              break;
            case "heal":
              addLog("heal", "🔗 Network healed — all connections restored", "success");
              break;
            case "sync":
              addLog("sync", "🔄 Synchronization complete (last-write-wins)", "info");
              break;
            case "modeChange":
              addLog("mode", `🔧 CAP mode changed to ${msg.payload.mode}`, "info");
              break;
            case "reset":
              addLog("reset", "🔁 Simulation reset to initial state", "info");
              break;
            case "addNode":
              addLog("addNode", `➕ ${(extra as Record<string, unknown>)?.message}`, "info");
              break;
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setConnected(false);
        addLog("connection", "Disconnected. Retrying in 3s…", "warning");
        setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [addLog]);

  return { state, connected, logs, addLog };
}
