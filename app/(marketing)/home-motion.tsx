"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import styles from "./home.module.css";

const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE_POINTER = "(hover: hover) and (pointer: fine)";

/**
 * Wraps the page and runs its scroll and pointer motion: section arrivals,
 * hero depth shift and the magnetic button. Content renders on the server and
 * stays visible if this never runs.
 */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const calm = window.matchMedia(REDUCED).matches;
    const fine = window.matchMedia(FINE_POINTER).matches;
    const cleanups: Array<() => void> = [];

    root.setAttribute("data-ready", "");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-in", "");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" }
    );
    root
      .querySelectorAll("[data-arrive]")
      .forEach((element) => observer.observe(element));
    cleanups.push(() => observer.disconnect());

    if (fine && !calm) {
      const stage = root.querySelector<HTMLElement>("[data-stage]");
      if (stage) {
        const onMove = (event: PointerEvent) => {
          const rect = stage.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          stage.style.setProperty("--px", x.toFixed(3));
          stage.style.setProperty("--py", y.toFixed(3));
        };
        const onLeave = () => {
          stage.style.setProperty("--px", "0");
          stage.style.setProperty("--py", "0");
        };
        stage.addEventListener("pointermove", onMove);
        stage.addEventListener("pointerleave", onLeave);
        cleanups.push(() => {
          stage.removeEventListener("pointermove", onMove);
          stage.removeEventListener("pointerleave", onLeave);
        });
      }

      root.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((button) => {
        const onMove = (event: PointerEvent) => {
          const rect = button.getBoundingClientRect();
          const x = (event.clientX - rect.left - rect.width / 2) * 0.25;
          const y = (event.clientY - rect.top - rect.height / 2) * 0.35;
          button.style.transform = `translate(${x}px, ${y}px)`;
        };
        const onLeave = () => {
          button.style.transform = "";
        };
        button.addEventListener("pointermove", onMove);
        button.addEventListener("pointerleave", onLeave);
        cleanups.push(() => {
          button.removeEventListener("pointermove", onMove);
          button.removeEventListener("pointerleave", onLeave);
        });
      });
    }

    return () => cleanups.forEach((cleanup) => cleanup());
  }, []);

  return (
    <div ref={rootRef} className={styles.root}>
      {children}
    </div>
  );
}

/*
  Scripted hero demo. Everything below is fixed sample data: it never calls the
  widget API or the database.
*/
type Message = { from: "user" | "ai"; text: string; at: number };

const MESSAGES: Message[] = [
  { from: "user", text: "Found scorpions in the garage tonight. Can someone come out?", at: 1 },
  { from: "ai", text: "Sorry about that. We can help. What's your zip code, and have you seen more than one?", at: 3 },
  { from: "user", text: "85204. Three this week.", at: 4 },
  { from: "ai", text: "We cover 85204. I have Thursday 10–12 or Friday 8–10. Which works?", at: 7 },
  { from: "user", text: "Thursday.", at: 9 },
  { from: "ai", text: "Booked for Thursday 10–12. You'll get a text to confirm.", at: 11 },
];

const TICKET_AT = 5;
const QUALIFIED_AT = 8;
const BOOKED_AT = 12;
const LAST_STEP = 12;

// How long each step holds before the next one, in ms. The last one is the
// pause on the finished ticket before the loop restarts.
const HOLD_MS = [600, 1300, 900, 1500, 1100, 1000, 900, 1400, 1000, 1100, 900, 1300, 4200];

function statusAt(step: number) {
  if (step >= BOOKED_AT) return "Booked";
  if (step >= QUALIFIED_AT) return "Qualified";
  return "New";
}

export function HeroDemo() {
  // Server render and reduced motion both show the finished conversation.
  const [step, setStep] = useState(LAST_STEP);
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [calm, setCalm] = useState(true);
  const demoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isCalm = window.matchMedia(REDUCED).matches;
    setCalm(isCalm);
    if (isCalm) return;
    setStep(0);
    const demo = demoRef.current;
    if (!demo) return;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry.isIntersecting)
    );
    observer.observe(demo);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (calm || paused || !onScreen) return;
    const timer = window.setTimeout(
      () => setStep((current) => (current >= LAST_STEP ? 0 : current + 1)),
      HOLD_MS[step]
    );
    return () => window.clearTimeout(timer);
  }, [step, paused, onScreen, calm]);

  const status = statusAt(step);

  return (
    <div
      ref={demoRef}
      className={styles.stage}
      data-stage
      role="group"
      aria-label="Sample conversation showing a lead being booked"
    >
      <span
        className={`${styles.ghost} ${styles.depth}`}
        style={{ "--depth": 10 } as React.CSSProperties}
        aria-hidden="true"
      >
        BOOKED
      </span>

      <div
        className={`${styles.chat} ${styles.depth}`}
        style={{ "--depth": 22 } as React.CSSProperties}
      >
        <div className={styles.chatHead}>
          <span className={styles.dot} />
          <span className={styles.chatTitle}>Your website chat</span>
          <span className={styles.chatTime}>9:14 PM</span>
        </div>
        <div className={styles.msgs}>
          {MESSAGES.map((message) => {
            const isAi = message.from === "ai";
            const shown = step >= message.at;
            const typing = isAi && step === message.at - 1;
            return (
              <div
                key={message.at}
                className={`${styles.msg} ${isAi ? styles.msgAi : styles.msgUser}`}
                data-on={shown}
                data-typing={typing}
              >
                {isAi && (
                  <span className={styles.dots} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
                <span className={styles.msgText}>{message.text}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className={`${styles.lead_ticket} ${styles.depth}`}
        style={{ "--depth": 38 } as React.CSSProperties}
        data-on={step >= TICKET_AT}
      >
        <div className={styles.ticketTop}>
          <span className={styles.ticketNo}>New lead</span>
          <span key={status} className={styles.status} data-state={status}>
            {status}
          </span>
        </div>
        <div className={styles.rows}>
          <TicketRow label="Pest" value="Scorpions" on={step >= TICKET_AT} />
          <TicketRow label="Zip" value="85204" on={step >= TICKET_AT} />
          <TicketRow label="Seen" value="3 this week" on={step >= TICKET_AT + 1} />
          <TicketRow label="Visit" value="Thu 10–12" on={step >= BOOKED_AT} />
        </div>
        <span className={styles.stamp} data-on={step >= BOOKED_AT} aria-hidden="true">
          BOOKED
        </span>
      </div>

      <div className={styles.demoFoot}>
        {!calm && (
          <button
            type="button"
            className={styles.pause}
            onClick={() => setPaused((value) => !value)}
            aria-pressed={paused}
          >
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            {paused ? "Play demo" : "Pause demo"}
          </button>
        )}
        <span>Sample conversation, not a real customer.</span>
      </div>
    </div>
  );
}

function TicketRow({ label, value, on }: { label: string; value: string; on: boolean }) {
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.rowValue} data-on={on}>
        <span>{value}</span>
      </span>
    </div>
  );
}
