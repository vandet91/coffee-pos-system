"use client";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";

function getRole(): string {
  try {
    const s = JSON.parse(localStorage.getItem("brewdesk-auth") ?? "{}");
    return s.role === "cashier" ? "cashier" : s.role === "manager" ? "manager" : "";
  } catch {
    return "";
  }
}

export default function ClientShell({ children }: { children: React.ReactNode }) {
  // ssr:false guarantees this only runs on the client, so getRole() is safe as lazy initializer.
  // The first render already has the correct role — no re-render, no flash.
  const [role, setRole] = useState<string>(getRole);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const r = getRole();
    setRole(r);
    if (r === "cashier" && pathname !== "/pos") {
      router.replace("/pos");
    }
  }, [pathname, router]);

  const isManager = role === "manager";

  return (
    <div className="flex min-h-screen" style={{ background: "#FAF3EC" }}>
      {isManager && <Sidebar />}
      <main className={`flex-1 overflow-auto${isManager ? " lg:ml-64 pb-[62px] lg:pb-0" : ""}`}>
        {children}
      </main>
    </div>
  );
}
