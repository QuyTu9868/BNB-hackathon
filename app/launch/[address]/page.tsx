import { notFound } from "next/navigation";
import { getAddress, isAddress } from "viem";
import { LaunchView } from "@/components/LaunchView";

export default async function Page({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!isAddress(address)) notFound();
  return <LaunchView launcher={getAddress(address)} />;
}
