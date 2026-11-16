"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import shared from "./marketing.module.css";

const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE_POINTER = "(hover: hover) and (pointer: fine)";

/**
 * Wraps the marketing header and pages and runs their scroll and pointer
 * motion: the header's scrolled state, section arrivals, hero depth shift and
 * the magnetic button. Content renders on the server and stays visible if this
 * never runs.
 */
export function MarketingShell({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  // Client-side navigation swaps the page under this layout, so the new
  // page's elements have to be picked up again.
  const pathname = usePathname();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onScroll = () => root.toggleAttribute("data-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
      .querySelectorAll("[data-arrive]:not([data-in])")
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
  }, [pathname]);

  return (
    <div ref={rootRef} className={shared.root}>
      {children}
    </div>
  );
}
