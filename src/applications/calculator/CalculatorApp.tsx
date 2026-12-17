import React, { useState } from 'react';

const BUTTONS = [
  ['C', '(', ')', '/'],
  ['7', '8', '9', '*'],
  ['4', '5', '6', '-'],
  ['1', '2', '3', '+'],
  ['0', '.', 'DEL', '='],
];

function evaluateExpression(expr: string): string {
  const sanitized = expr.replace(/[^0-9+\-*/().\s]/g, '');
  if (!sanitized.trim()) return '0';
  try {
    // Safe arithmetic-only evaluator using strict character allowlist
    const fn = new Function(`"use strict"; return (${sanitized});`);
    const result = fn() as unknown;
    if (typeof result === 'number' && Number.isFinite(result)) {
      return String(Math.round(result * 1e10) / 1e10);
    }
    return 'Error';
  } catch {
    return 'Error';
  }
}

export const CalculatorApp: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [history, setHistory] = useState<string[]>([]);

  const handleKey = (key: string) => {
    if (key === 'C') {
      setDisplay('0');
      return;
    }
    if (key === 'DEL') {
      setDisplay((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '=') {
      const result = evaluateExpression(display);
      setHistory((prev) => [`${display} = ${result}`, ...prev.slice(0, 7)]);
      setDisplay(result);
      return;
    }
    setDisplay((prev) => (prev === '0' || prev === 'Error' ? key : prev + key));
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-950 p-3 gap-3 select-none">
      <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-right space-y-1">
        <div className="h-10 overflow-y-auto text-[10px] font-mono text-slate-400 space-y-0.5">
          {history.map((h, i) => (
            <div key={i}>{h}</div>
          ))}
        </div>
        <div className="text-2xl font-mono font-semibold truncate">{display}</div>
      </div>

      <div className="flex-1 grid grid-rows-5 gap-1.5">
        {BUTTONS.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-4 gap-1.5">
            {row.map((btn) => (
              <button
                key={btn}
                type="button"
                onClick={() => handleKey(btn)}
                className={`rounded-lg font-mono text-sm font-medium transition-colors ${
                  btn === '='
                    ? 'bg-sky-600 text-white hover:bg-sky-700'
                    : ['/', '*', '-', '+'].includes(btn)
                      ? 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {btn}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
