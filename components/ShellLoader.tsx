"use client";
import dynamic from "next/dynamic";

const ClientShell = dynamic(() => import("@/components/ClientShell"), { ssr: false });

export default function ShellLoader({ children }: { children: React.ReactNode }) {
  return <ClientShell>{children}</ClientShell>;
}
