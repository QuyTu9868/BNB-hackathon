"use client";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import Link from "next/link";
import { useLang } from "./Providers";

export function Header() {
  const { t, toggle } = useLang();
  return (
    <header className="header">
      <Link href="/" className="brand">{t.brand}</Link>
      <span className="tag">{t.testnet}</span>
      <button className="link" onClick={toggle}>{t.otherLang}</button>
      <ConnectButton label={t.connect} showBalance={false} chainStatus="icon" accountStatus="address" />
    </header>
  );
}
