"use client";
import { cellName } from "@/lib/format";
import { useLang } from "./Providers";

export type CellState = "empty" | "pending" | "hit" | "miss";

function Mark({ state }: { state: CellState }) {
  if (state === "hit") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mark-hit">
        <path d="M4 11V9a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2z" />
        <path d="M4 13h6v2h4v-2h6v7H4z" />
      </svg>
    );
  }
  if (state === "miss") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mark-miss">
        <path d="M7 7l10 10M17 7L7 17" />
      </svg>
    );
  }
  return null;
}

/** The 8x8 chart. Without `onPick` it is a picture, with it every undug cell is a button. */
export function IslandMap(props: { cells: CellState[]; veil?: string; mine?: boolean[]; onPick?: (cell: number) => void }) {
  const { t } = useLang();
  return (
    <div className={props.veil ? "chart veiled" : "chart"}>
      <div className="cols" aria-hidden="true">{[..."ABCDEFGH"].map((c) => <span key={c}>{c}</span>)}</div>
      <div className="rows" aria-hidden="true">{[1, 2, 3, 4, 5, 6, 7, 8].map((r) => <span key={r}>{r}</span>)}</div>
      <div className="island" role="group" aria-label={t.mapLabel}>
        {props.cells.map((state, cell) => {
          const name = cellName(cell);
          const canPick = props.onPick && (state === "empty" || state === "pending");
          return (
            <button
              key={cell}
              type="button"
              className={`cell ${state}${props.mine?.[cell] ? " mine" : ""}`}
              disabled={!canPick}
              onClick={() => props.onPick?.(cell)}
              aria-label={`${name}, ${t.cell[state]}`}
              data-testid={`cell-${cell}`}
              data-state={state}
            >
              <Mark state={state} />
              {state === "empty" && <span aria-hidden="true">{name}</span>}
            </button>
          );
        })}
        {props.veil && <p className="veil">{props.veil}</p>}
      </div>
    </div>
  );
}
