"use client";

import { LogEntry } from "../types";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  logs: LogEntry[];
}

const variantClass: Record<LogEntry["variant"], string> = {
  info: "text-cyan-300 border-cyan-800",
  success: "text-green-300 border-green-800",
  error: "text-red-300 border-red-800",
  warning: "text-amber-300 border-amber-800",
};

const dotClass: Record<LogEntry["variant"], string> = {
  info: "bg-cyan-400",
  success: "bg-green-400",
  error: "bg-red-400",
  warning: "bg-amber-400",
};

export default function EventLog({ logs }: Props) {
  return (
    <div className="flex flex-col gap-1 max-h-72 overflow-y-auto pr-1 custom-scroll">
      <AnimatePresence initial={false}>
        {logs.map((log) => (
          <motion.div
            key={log.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={`flex items-start gap-2 rounded-md px-3 py-2 bg-slate-900 border ${variantClass[log.variant]} text-xs`}
          >
            <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${dotClass[log.variant]}`} />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="opacity-50 font-mono text-[10px]">{log.time} [{log.type}]</span>
              <span className="wrap-break-word">{log.message}</span>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
      {logs.length === 0 && (
        <p className="text-slate-500 text-xs text-center py-4">No events yet. Start interacting with the simulation.</p>
      )}
    </div>
  );
}
