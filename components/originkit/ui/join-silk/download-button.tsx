"use client";

import type { ReactNode } from "react";

// A system's Download: /app/download sends that system's newest file (originkit.dev's Cloudflare Worker, which also
// says the visitor's own system in <html data-os>). Without the Worker, in OriginKit's preview, there's no file to send.
export default function DownloadButton({ os, children, className, onStart }: { os: "mac" | "windows" | "linux"; children: ReactNode; className?: string; onStart?: () => void }) {
  return (
    <a
      className={`btn ${os} ${className ?? ""} transition-[background-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(.23,1,.32,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:brightness-110 active:scale-[0.97] motion-reduce:active:scale-100`}
      href={`/app/download?os=${os}`}
      rel="nofollow"
      onClick={(e) => {
        if (!document.documentElement.dataset.os) e.preventDefault();
        onStart?.();
      }}
    >
      {children}
    </a>
  );
}
