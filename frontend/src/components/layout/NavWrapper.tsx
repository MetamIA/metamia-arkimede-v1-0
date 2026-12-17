"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Uscita from "@/components/layout/Uscita";

const navItems = [
  {
    href: "/architecture",
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
    label: "Mappa",
  },
  {
    href: "/chatbot",
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      </svg>
    ),
    label: "Enterprise AI",
  },
  {
    href: "/solution-architect",
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M9 15l2 2 4-4" />
      </svg>
    ),
    label: "Solution Arch.",
  },
  {
    href: "/impatto",
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="5" cy="12" r="2.5" />
        <circle cx="19" cy="5" r="2.5" />
        <circle cx="19" cy="19" r="2.5" />
        <path d="M7.3 11 16.7 6M7.3 13l9.4 5" />
      </svg>
    ),
    label: "Impatto",
  },
  {
    href: "/changelogs",
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M3 5v14a9 3 0 0 0 18 0V5" />
        <path d="M3 12a9 3 0 0 0 18 0" />
      </svg>
    ),
    label: "Storico",
  },
];

export default function NavWrapper() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  // Nascondi la sidebar sulla homepage
  if (pathname === "/") return null;

  const isActive = (href: string) => {
    return pathname.startsWith(href);
  };

  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-head" style={{ flexDirection: "column", gap: "8px", paddingBottom: "16px" }}>
        <Link href="/" className="logo" style={{ justifyContent: "center", width: "100%" }}>
          <Image
            src="/images/metamia-logo.png"
            alt="MetamIA"
            width={collapsed ? 72 : 140}
            height={collapsed ? 72 : 140}
            className="logo-mark"
            style={{ width: collapsed ? 72 : 140, height: collapsed ? 72 : 140 }}
          />
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="collapse-btn"
          title={collapsed ? "Espandi menu" : "Comprimi menu"}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="nav">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-item${isActive(item.href) ? " active" : ""}`}
            title={collapsed ? item.label : undefined}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
      <div style={{ marginTop: "auto", padding: "8px" }}>
        <Uscita compatto={collapsed} className="nav-item" />
      </div>
    </aside>
  );
}