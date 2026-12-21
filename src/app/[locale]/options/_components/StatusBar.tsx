"use client";

import { useEffect, useRef, useState } from "react";

type StatusKind = "live" | "connecting" | "disconnected" | "error";

const URGENT_STATUSES: readonly StatusKind[] = ["disconnected", "error"];

function isUrgent(status: StatusKind): boolean {
  return URGENT_STATUSES.includes(status);
}

export function StatusBar({
  strikes,
  status = "live",
}: {
  strikes: number;
  status?: StatusKind;
}) {
  const chain = { length: strikes };

  // Track the last announced status so spot ticks / re-renders do not
  // re-trigger announcements. Only meaningful transitions are announced.
  const previousStatusRef = useRef<StatusKind>(status);
  const [announcement, setAnnouncement] = useState<string>("");
  const [announcementUrgent, setAnnouncementUrgent] = useState<boolean>(false);

  useEffect(() => {
    if (previousStatusRef.current === status) {
      return;
    }
    previousStatusRef.current = status;

    const urgent = isUrgent(status);
    const message =
      status === "disconnected"
        ? "Connection lost. Market data feed disconnected."
        : status === "error"
          ? "Error: market data feed unavailable."
          : status === "connecting"
            ? "Reconnecting to market data feed."
            : "Connected. Market data feed live.";

    setAnnouncementUrgent(urgent);
    setAnnouncement(message);
  }, [status]);

  return (
    <div
      style={{
        height: 26,
        flexShrink: 0,
        borderTop: "1px solid var(--border-subtle)",
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "0 16px",
        background: "var(--bg)",
      }}
    >
      <span style={{ fontSize: 10, color: "var(--text-lo)" }}>
        Black-Scholes · r=5.0% · Vol smile applied · {chain.length} strikes
      </span>
      <span style={{ fontSize: 10, color: "var(--text-lo)" }}>·</span>
      <span style={{ fontSize: 10, color: "var(--text-lo)" }}>
        Click an <b>ask</b> to buy, a <b>bid</b> to write (sell) and collect premium
      </span>
      <div
        style={{
          marginLeft: "auto",
          display: "flex",
          alignItems: "center",
          gap: 4,
        }}
      >
        <div
          style={{
            width: 5,
            height: 5,
            borderRadius: "50%",
            background: "var(--call)",
            opacity: 0.8,
          }}
        />
        <span
          role={announcementUrgent ? "alert" : "status"}
          aria-live={announcementUrgent ? "assertive" : "polite"}
          aria-atomic="true"
          style={{ fontSize: 10, color: "var(--text-lo)" }}
        >
          Live · Stellar Testnet
        </span>
      </div>
      {/* Visually hidden live region that only updates on status transitions */}
      <span
        role={announcementUrgent ? "alert" : "status"}
        aria-live={announcementUrgent ? "assertive" : "polite"}
        aria-atomic="true"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        {announcement}
      </span>
    </div>
  );
}