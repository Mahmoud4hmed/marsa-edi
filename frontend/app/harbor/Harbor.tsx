"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export type HarborHandle = { depart(): void; warn(): void };

export function Harbor({ ref }: { ref: Ref<HarborHandle> }) {
  const panel = useRef<HTMLDivElement>(null);
  const signals = useRef({ authorized: false, warning: false });
  useImperativeHandle(
    ref,
    () => ({
      depart() {
        signals.current.authorized = true;
      },
      warn() {
        signals.current.authorized = false;
        signals.current.warning = true;
      },
    }),
    [],
  );

  useEffect(() => {
    const element = panel.current!;
    let cancelled = false;
    let release: (() => void) | undefined;
    import("./scene")
      .then(({ mount }) => {
        if (!cancelled) release = mount(element, signals.current);
      })
      .catch(() => {
        // The existing SVG remains available if the module or WebGL fails.
        element.replaceChildren();
      });
    return () => {
      cancelled = true;
      release?.();
    };
  }, []);

  return <div className="art" ref={panel} aria-hidden />;
}
