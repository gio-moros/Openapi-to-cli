import { useState, useCallback } from "react";

export interface HistoryEntry {
  input: string;
  timestamp: Date;
}

export function useCommandHistory(maxSize = 100) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [position, setPosition] = useState(-1);

  const add = useCallback(
    (input: string) => {
      setHistory((prev) => {
        const next = [{ input, timestamp: new Date() }, ...prev];
        return next.slice(0, maxSize);
      });
      setPosition(-1);
    },
    [maxSize]
  );

  const navigateUp = useCallback((): string | undefined => {
    const newPos = Math.min(position + 1, history.length - 1);
    setPosition(newPos);
    return history[newPos]?.input;
  }, [position, history]);

  const navigateDown = useCallback((): string | undefined => {
    const newPos = Math.max(position - 1, -1);
    setPosition(newPos);
    return newPos === -1 ? "" : history[newPos]?.input;
  }, [position, history]);

  const reset = useCallback(() => {
    setPosition(-1);
  }, []);

  return { history, add, navigateUp, navigateDown, reset };
}
