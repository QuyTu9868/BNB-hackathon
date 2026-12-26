"use client";
import "@rainbow-me/rainbowkit/styles.css";
import { connectorsForWallets, lightTheme, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { injectedWallet } from "@rainbow-me/rainbowkit/wallets";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { burnerWallet } from "@/lib/burner";
import { chain, RPC_URL } from "@/lib/config";
import { messages, type Lang, type Messages } from "@/lib/i18n";
import { TxProvider } from "./TxProvider";

// Browser wallets only (extensions and wallet-app browsers), so no WalletConnect account is needed.
const wagmiConfig = createConfig({
  chains: [chain],
  connectors: connectorsForWallets([{ groupName: "Wallets", wallets: [injectedWallet, burnerWallet] }], {
    appName: "Hidden Treasure",
    projectId: "unused",
  }),
  transports: { [chain.id]: http(RPC_URL) },
  pollingInterval: 1000,
  ssr: true,
});
const queryClient = new QueryClient();
const theme = lightTheme({ accentColor: "#a3196b", borderRadius: "small", fontStack: "system" });

const LangContext = createContext<{ lang: Lang; t: Messages; toggle: () => void }>(null!);
export const useLang = () => useContext(LangContext);

export function Providers({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    if (localStorage.getItem("lang") === "vi") setLang("vi");
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const toggle = () => {
    const next = lang === "en" ? "vi" : "en";
    localStorage.setItem("lang", next);
    setLang(next);
  };
  return (
    <LangContext.Provider value={{ lang, t: messages[lang], toggle }}>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <RainbowKitProvider theme={theme} locale={lang === "vi" ? "vi-VN" : "en-US"}>
            <TxProvider>{children}</TxProvider>
          </RainbowKitProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </LangContext.Provider>
  );
}
