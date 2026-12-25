import type { Metadata } from "next";
import { DeployView } from "@/components/DeployView";

export const metadata: Metadata = { title: "Deploy | Hidden Treasure", robots: { index: false } };
export default function Page() {
  return <DeployView />;
}
