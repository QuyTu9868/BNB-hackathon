"use client";
import { CreateForm, OpenForm } from "@/components/CreateForm";
import { IslandMap, type CellState } from "@/components/IslandMap";
import { useLang } from "@/components/Providers";

// A picture of a game in progress, not real data.
const sample: CellState[] = Array.from({ length: 64 }, (_, i) =>
  [19, 45].includes(i) ? "hit" : [2, 12, 25, 30, 36, 51, 58].includes(i) ? "miss" : "empty",
);

export default function Home() {
  const { t } = useLang();
  return (
    <main className="page home">
      <div className="intro">
        <h1>{t.homeTitle}</h1>
        <p className="lead">{t.homeLead}</p>
        <div className="sample" aria-hidden="true" inert><IslandMap cells={sample} /></div>
      </div>
      <div className="side">
        <CreateForm />
        <OpenForm />
      </div>
    </main>
  );
}
