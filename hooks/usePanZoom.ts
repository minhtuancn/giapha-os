import { MouseEvent, useEffect, useRef, useState } from "react";

const MIN_SCALE = 0.3;
const MAX_SCALE = 2;
const DRAG_THRESHOLD = 5;

export function usePanZoom(
  containerRef: React.RefObject<HTMLDivElement | null>,
) {
  const [isPressed, setIsPressed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const hasDraggedRef = useRef(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [scrollStart, setScrollStart] = useState({ left: 0, top: 0 });
  const [scale, setScale] = useState(1);

  const handleZoomIn = () => setScale((s) => Math.min(s + 0.1, MAX_SCALE));
  const handleZoomOut = () => setScale((s) => Math.max(s - 0.1, MIN_SCALE));
  const handleResetZoom = () => setScale(1);

  // ── Mouse pan (desktop) ────────────────────────────────────────────────
  const handleMouseDown = (e: MouseEvent<HTMLElement>) => {
    // Ignore drags that start on interactive controls (buttons, links)
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea, [role='button']")) return;

    setIsPressed(true);
    hasDraggedRef.current = false;
    setDragStart({ x: e.pageX, y: e.pageY });
    if (containerRef.current) {
      setScrollStart({
        left: containerRef.current.scrollLeft,
        top: containerRef.current.scrollTop,
      });
    }
  };

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (!isPressed || !containerRef.current) return;

    const dx = e.pageX - dragStart.x;
    const dy = e.pageY - dragStart.y;

    if (!hasDraggedRef.current && (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD)) {
      setIsDragging(true);
      hasDraggedRef.current = true;
    }

    if (hasDraggedRef.current) {
      e.preventDefault();
      containerRef.current.scrollLeft = scrollStart.left - dx;
      containerRef.current.scrollTop = scrollStart.top - dy;
    }
  };

  const handleMouseUpOrLeave = () => {
    setIsPressed(false);
    setIsDragging(false);
  };

  const handleClickCapture = (e: MouseEvent<HTMLElement>) => {
    // Intercept clicks if we were dragging, prevent links from opening
    if (hasDraggedRef.current) {
      e.stopPropagation();
      e.preventDefault();
      hasDraggedRef.current = false;
    }
  };

  // ── Touch pan + pinch zoom (mobile) ────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let touchMoved = false;
    let startTouches: globalThis.TouchList | null = null;
    let startDist = 0;
    let startScale = 1;
    let startScroll = { left: 0, top: 0 };
    let startPoint = { x: 0, y: 0 };
    let rafId: number | null = null;

    const getDistance = (t1: globalThis.Touch, t2: globalThis.Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    const onTouchStart = (e: globalThis.TouchEvent) => {
      const target = e.target as HTMLElement;
      // Allow native interaction on controls
      if (target.closest("button, a, input, select, textarea")) return;
      if (e.touches.length === 1) {
        touchMoved = false;
        startTouches = e.touches;
        startPoint = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        startScroll = {
          left: el.scrollLeft,
          top: el.scrollTop,
        };
      } else if (e.touches.length === 2) {
        touchMoved = true;
        startDist = getDistance(e.touches[0], e.touches[1]);
        startScale = scale;
      }
    };

    const onTouchMove = (e: globalThis.TouchEvent) => {
      if (e.touches.length === 1 && startTouches?.length === 1) {
        const dx = e.touches[0].clientX - startPoint.x;
        const dy = e.touches[0].clientY - startPoint.y;
        if (!touchMoved && (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD)) {
          touchMoved = true;
        }
        if (touchMoved) {
          e.preventDefault();
          if (rafId == null) {
            rafId = requestAnimationFrame(() => {
              rafId = null;
              el.scrollLeft = startScroll.left - dx;
              el.scrollTop = startScroll.top - dy;
            });
          }
        }
      } else if (e.touches.length === 2) {
        e.preventDefault();
        const dist = getDistance(e.touches[0], e.touches[1]);
        if (startDist > 0) {
          const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, startScale * (dist / startDist)));
          setScale(next);
        }
      }
    };

    const onTouchEnd = () => {
      startTouches = null;
      startDist = 0;
      // Leave touchMoved set so a subsequent click after a pan is suppressed
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    // Non-passive so preventDefault() works (React touch events are passive)
    el.addEventListener("touchstart", onTouchStart as unknown as EventListener, { passive: true });
    el.addEventListener("touchmove", onTouchMove as unknown as EventListener, { passive: false });
    el.addEventListener("touchend", onTouchEnd as unknown as EventListener, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd as unknown as EventListener, { passive: true });

    // Suppress clicks that follow a touch pan (mirrors handleClickCapture)
    const onClickCapture = (e: Event) => {
      if (touchMoved) {
        e.stopPropagation();
        e.preventDefault();
        touchMoved = false;
      }
    };
    el.addEventListener("click", onClickCapture, true);

    return () => {
      el.removeEventListener("touchstart", onTouchStart as unknown as EventListener);
      el.removeEventListener("touchmove", onTouchMove as unknown as EventListener);
      el.removeEventListener("touchend", onTouchEnd as unknown as EventListener);
      el.removeEventListener("touchcancel", onTouchEnd as unknown as EventListener);
      el.removeEventListener("click", onClickCapture, true);
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [containerRef, scale]);

  return {
    scale,
    isPressed,
    isDragging,
    handlers: {
      handleMouseDown,
      handleMouseMove,
      handleMouseUpOrLeave,
      handleClickCapture,
      handleZoomIn,
      handleZoomOut,
      handleResetZoom,
    },
  };
}
