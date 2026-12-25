import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  serverExternalPackages: ["snarkjs", "circomlibjs"],
  outputFileTracingIncludes: { "/api/proof": ["./circuits/build/dig.wasm", "./circuits/build/dig.zkey"] },
};
export default config;
