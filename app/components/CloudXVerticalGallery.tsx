"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useReducedMotion } from "framer-motion";

export interface GalleryImage {
  src: string;
  alt: string;
  width: number;
  height: number;
  ratio?: number;
}

interface CloudXVerticalGalleryProps {
  images: GalleryImage[];
  /** When true, renders as a plain in-flow block (for hero layout). */
  embedded?: boolean;
}

const AUTO_SCROLL_MS = 3000;
const SLIDE_DURATION_MS = 700;
const SWIPE_THRESHOLD = 40;

function toOriginalSrc(src: string) {
  return src.replace("/images/events/cloudx/4x3/", "/images/events/cloudx/");
}

export default function CloudXVerticalGallery({ images }: CloudXVerticalGalleryProps) {
  const reduceMotion = useReducedMotion();
  const count = images.length;

  // Track includes clones: [last, ...images, first]
  const hasLoop = count > 1;
  const [trackIndex, setTrackIndex] = useState(hasLoop ? 1 : 0); // index in track
  const [animated, setAnimated] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  const trackIndexRef = useRef(trackIndex);
  const isPausedRef = useRef(isPaused);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragDeltaRef = useRef(0);
  const pointerIdRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const hoverRef = useRef(false);
  const viewerOpenRef = useRef(false);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => { trackIndexRef.current = trackIndex; }, [trackIndex]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { viewerOpenRef.current = viewerOpen; }, [viewerOpen]);

  const realIndex = hasLoop
    ? (trackIndex - 1 + count) % count
    : 0;

  const snapAndStep = useCallback((snapTo: number, stepTo: number) => {
    setAnimated(false);
    trackIndexRef.current = snapTo;
    setTrackIndex(snapTo);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setAnimated(true);
        trackIndexRef.current = stepTo;
        setTrackIndex(stepTo);
      });
    });
  }, []);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    const curr = trackIndexRef.current;
    if (reduceMotion) {
      const nextReal = (curr - 1 + 1) % count;
      const nextTrack = hasLoop ? nextReal + 1 : nextReal;
      trackIndexRef.current = nextTrack;
      setTrackIndex(nextTrack);
      return;
    }
    if (hasLoop && curr >= count + 1) {
      snapAndStep(1, 2);
      return;
    }
    const next = curr + 1;
    setAnimated(true);
    trackIndexRef.current = next;
    setTrackIndex(next);
  }, [count, hasLoop, reduceMotion, snapAndStep]);

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    const curr = trackIndexRef.current;
    if (reduceMotion) {
      const prevReal = (curr - 1 - 1 + count) % count;
      const prevTrack = hasLoop ? prevReal + 1 : prevReal;
      trackIndexRef.current = prevTrack;
      setTrackIndex(prevTrack);
      return;
    }
    if (hasLoop && curr <= 0) {
      snapAndStep(count, count - 1);
      return;
    }
    const prev = curr - 1;
    setAnimated(true);
    trackIndexRef.current = prev;
    setTrackIndex(prev);
  }, [count, hasLoop, reduceMotion, snapAndStep]);

  // Snap after transition lands on a clone.
  const handleTransitionEnd = useCallback(() => {
    if (!hasLoop) return;
    const i = trackIndexRef.current;
    if (i <= 0) {
      // moved to clone of last -> snap to real last
      setAnimated(false);
      trackIndexRef.current = count;
      setTrackIndex(count);
    } else if (i >= count + 1) {
      // moved to clone of first -> snap to real first
      setAnimated(false);
      trackIndexRef.current = 1;
      setTrackIndex(1);
    }
  }, [count, hasLoop]);

  // When we disable animation for snap, re-enable on next frame.
  useEffect(() => {
    if (animated) return;
    const id = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setAnimated(true));
    });
    return () => window.cancelAnimationFrame(id);
  }, [animated]);

  // Auto-advance
  useEffect(() => {
    if (reduceMotion || count <= 1) return;
    const id = window.setInterval(() => {
      if (hoverRef.current) return;
      if (isDraggingRef.current) return;
      if (viewerOpenRef.current) return;
      goNext();
    }, AUTO_SCROLL_MS);
    return () => window.clearInterval(id);
  }, [count, goNext, reduceMotion]);

  // Pause/resume helpers
  const pause = useCallback(() => setIsPaused(true), []);
  const resume = useCallback(() => {
    if (!isDraggingRef.current) setIsPaused(false);
  }, []);

  // Pointer drag/swipe
  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    pointerIdRef.current = e.pointerId;
    dragStartXRef.current = e.clientX;
    dragDeltaRef.current = 0;
    didDragRef.current = false;
    isDraggingRef.current = true;
    setIsDragging(true);
    setIsPaused(true);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const delta = e.clientX - dragStartXRef.current;
    dragDeltaRef.current = delta;
    if (Math.abs(delta) > 6 && !didDragRef.current) {
      didDragRef.current = true;
      try {
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore if pointer capture is unavailable
      }
    }
  }, []);

  const endDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const delta = dragDeltaRef.current;
    const wasDrag = Math.abs(delta) > 6;
    isDraggingRef.current = false;
    setIsDragging(false);
    pointerIdRef.current = null;
    if (!hoverRef.current) setIsPaused(false);

    if (Math.abs(delta) > SWIPE_THRESHOLD) {
      if (delta < 0) goNext();
      else goPrev();
    }
    // A drag/swipe must not open the viewer; keep suppression through the click event.
    if (wasDrag) {
      window.setTimeout(() => { didDragRef.current = false; }, 250);
    } else {
      didDragRef.current = false;
    }
  }, [goNext, goPrev]);

  // Viewer
  const openViewer = useCallback((index: number) => {
    if (didDragRef.current) return;
    viewerOpenRef.current = true;
    setViewerIndex(index);
    setViewerOpen(true);
  }, []);

  const closeViewer = useCallback(() => {
    viewerOpenRef.current = false;
    setViewerOpen(false);
  }, []);
  const viewerPrev = useCallback(() => setViewerIndex((i) => (i - 1 + count) % count), [count]);
  const viewerNext = useCallback(() => setViewerIndex((i) => (i + 1) % count), [count]);

  // Keyboard (viewer + gallery arrows when focused/hovered not required; use global like before but scoped)
  useEffect(() => {
    if (!viewerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeViewer();
      if (e.key === "ArrowLeft") { e.preventDefault(); viewerPrev(); }
      if (e.key === "ArrowRight") { e.preventDefault(); viewerNext(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerOpen, closeViewer, viewerPrev, viewerNext]);

  // Lock scroll when viewer open
  useEffect(() => {
    if (!viewerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [viewerOpen]);

  // Viewer swipe
  const vStartX = useRef<number | null>(null);
  const onViewerTouchStart = useCallback((e: React.TouchEvent) => {
    vStartX.current = e.touches[0]?.clientX ?? null;
  }, []);
  const onViewerTouchEnd = useCallback((e: React.TouchEvent) => {
    if (vStartX.current == null) return;
    const endX = e.changedTouches[0]?.clientX ?? vStartX.current;
    const delta = endX - vStartX.current;
    vStartX.current = null;
    if (Math.abs(delta) > SWIPE_THRESHOLD) {
      if (delta < 0) viewerNext();
      else viewerPrev();
    }
  }, [viewerNext, viewerPrev]);

  if (count === 0) return null;

  const trackItems = hasLoop
    ? [images[count - 1], ...images, images[0]]
    : images;

  const translatePct = -trackIndex * 100;
  // Keep initial render stable to avoid a first-paint blank frame on hydration.
  const transition = (animated && !reduceMotion)
    ? `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`
    : "none";

  return (
    <>
      <div
        aria-label="Event photo gallery"
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          minWidth: 0,
          height: "100%",
          minHeight: 0,
        }}
      >
        <h2
          className="font-display uppercase text-white"
          style={{
            fontSize: "1.6rem",
            letterSpacing: "0.02em",
            marginBottom: "0.75rem",
            width: "100%",
            lineHeight: 1.1,
            flexShrink: 0,
          }}
        >
          Events, in frames.
        </h2>

        <style>{`
          @media (max-width: 900px) {
            .cloudx-gallery-frame { flex: none !important; height: auto !important; min-height: 0 !important; aspect-ratio: 4 / 3 !important; }
          }
        `}</style>
        <div
          ref={frameRef}
          className="cloudx-gallery-frame"
          onMouseEnter={() => { hoverRef.current = true; pause(); }}
          onMouseLeave={() => { hoverRef.current = false; resume(); }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDragStart={(e) => e.preventDefault()}
          style={{
            position: "relative",
            width: "100%",
            flex: "1 1 0",
            minHeight: "300px",
            height: "auto",
            overflow: "hidden",
            border: "2px solid #a855f7",
            boxShadow:
              "0 0 0 1px rgba(168,85,247,0.35), 0 0 28px rgba(168,85,247,0.24), 0 18px 40px rgba(0,0,0,0.45)",
            backgroundColor: "#0c0b10",
            touchAction: "pan-y",
            cursor: isDragging ? "grabbing" : "grab",
            userSelect: "none",
            WebkitUserSelect: "none",
          }}
        >
          <div
            onTransitionEnd={handleTransitionEnd}
            style={{
              display: "flex",
              width: "100%",
              height: "100%",
              transform: `translate3d(${translatePct}%, 0, 0)`,
              transition,
              willChange: "transform",
            }}
          >
            {trackItems.map((img, i) => {
              const src = toOriginalSrc(img.src);
              const isClone = hasLoop && (i === 0 || i === trackItems.length - 1);
              const real = hasLoop ? (i === 0 ? count - 1 : i === trackItems.length - 1 ? 0 : i - 1) : i;
              return (
                <div
                  key={`${img.src}-${i}`}
                  aria-hidden={isClone}
                  style={{
                    position: "relative",
                    flex: "0 0 100%",
                    minWidth: "100%",
                    width: "100%",
                    height: "100%",
                    overflow: "hidden",
                    backgroundColor: "#0c0b10",
                  }}
                  onClick={() => openViewer(real)}
                  onDragStart={(e) => e.preventDefault()}
                  onContextMenu={(e) => e.preventDefault()}
                  role="button"
                  tabIndex={isClone ? -1 : 0}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openViewer(real); } }}
                >
                  {/* Photo protection (gallery + viewer): deters casual saving/copying only; cannot fully prevent it. */}
                  {/* Blurred backdrop */}
                  <Image
                    src={src}
                    alt=""
                    aria-hidden
                    fill
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    onDragStart={(e) => e.preventDefault()}
                    sizes="(max-width: 640px) calc(100vw - 60px), (max-width: 1024px) 45vw, 500px"
                    loading="eager"
                    style={{
                      objectFit: "cover",
                      objectPosition: "center",
                      filter: "blur(24px) brightness(.5)",
                      transform: "scale(1.12)",
                      pointerEvents: "none",
                      userSelect: "none",
                      WebkitUserSelect: "none",
                      WebkitTouchCallout: "none",
                    }}
                  />
                  <Image
                    src={src}
                    alt={img.alt}
                    fill
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    onDragStart={(e) => e.preventDefault()}
                    sizes="(max-width: 640px) calc(100vw - 60px), (max-width: 1024px) 45vw, 500px"
                    loading="eager"
                    priority={i <= 2}
                    style={{
                      objectFit: "contain",
                      objectPosition: "center",
                      display: "block",
                      pointerEvents: "none",
                      userSelect: "none",
                      WebkitUserSelect: "none",
                      WebkitTouchCallout: "none",
                    }}
                  />
                  {/* Transparent shield over image to deter right-click/drag saving */}
                  <div
                    aria-hidden="true"
                    onContextMenu={(e) => e.preventDefault()}
                    onDragStart={(e) => e.preventDefault()}
                    style={{
                      position: "absolute",
                      inset: 0,
                      zIndex: 2,
                      userSelect: "none",
                      WebkitUserSelect: "none",
                      WebkitTouchCallout: "none",
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            marginTop: "0.9rem",
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous photo"
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a855f7]"
              style={{
                appearance: "none",
                WebkitAppearance: "none",
                border: "1px solid rgba(168,85,247,0.7)",
                background: "rgba(168,85,247,0.08)",
                color: "#ffffff",
                width: "44px",
                height: "44px",
                minWidth: "44px",
                minHeight: "44px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: "1rem",
                lineHeight: 1,
              }}
            >
              ←
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next photo"
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a855f7]"
              style={{
                appearance: "none",
                WebkitAppearance: "none",
                border: "1px solid rgba(168,85,247,0.7)",
                background: "rgba(168,85,247,0.08)",
                color: "#ffffff",
                width: "44px",
                height: "44px",
                minWidth: "44px",
                minHeight: "44px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: "1rem",
                lineHeight: 1,
              }}
            >
              →
            </button>
          </div>

          <span
            className="font-body"
            style={{
              fontSize: "0.75rem",
              letterSpacing: "0.12em",
              color: "rgba(255,255,255,0.55)",
              minWidth: "52px",
              textAlign: "center",
            }}
            aria-label={`Photo ${realIndex + 1} of ${count}`}
          >
            {String(realIndex + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
        </div>
      </div>

      {viewerOpen && typeof document !== "undefined" && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          onClick={(e) => { if (e.target === e.currentTarget) closeViewer(); }}
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
          onTouchStart={onViewerTouchStart}
          onTouchEnd={onViewerTouchEnd}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            background: "rgba(5, 5, 10, 0.88)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            animation: "cloudxViewerFade 180ms ease-out",
            userSelect: "none",
            WebkitUserSelect: "none",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            style={{
              position: "relative",
              width: "min(1380px, calc(100vw - 32px))",
              height: "calc(100vh - 48px)",
              maxWidth: "96vw",
              maxHeight: "94vh",
              border: "2px solid #a855f7",
              boxShadow:
                "0 0 0 1px rgba(168,85,247,0.35), 0 0 42px rgba(168,85,247,0.28), 0 24px 60px rgba(0,0,0,0.8)",
              background: "#0a090e",
              animation: "cloudxViewerScale 180ms ease-out",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            {/* Popup Top Bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 16px",
                borderBottom: "1px solid rgba(168,85,247,0.3)",
                background: "rgba(12, 11, 16, 0.95)",
                flexShrink: 0,
              }}
            >
              <span
                className="font-body"
                style={{
                  color: "rgba(255,255,255,0.82)",
                  fontSize: "0.8rem",
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                }}
              >
                {String(viewerIndex + 1).padStart(2, "0")} / {String(count).padStart(2, "0")} — AWS CloudX Workshop
              </span>

              <button
                type="button"
                onClick={closeViewer}
                aria-label="Close photo viewer"
                style={{
                  width: "40px",
                  height: "40px",
                  minWidth: "40px",
                  minHeight: "40px",
                  border: "1px solid rgba(168,85,247,0.7)",
                  background: "rgba(168,85,247,0.12)",
                  color: "#fff",
                  fontSize: "1.35rem",
                  lineHeight: 1,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ×
              </button>
            </div>

            {/* Popup Image Stage with Left & Right Buttons */}
            <div
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              style={{
                position: "relative",
                flex: "1 1 0",
                minHeight: 0,
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px 68px",
                boxSizing: "border-box",
                overflow: "hidden",
              }}
            >
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); viewerPrev(); }}
                aria-label="Previous photo"
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "46px",
                  height: "46px",
                  minWidth: "46px",
                  minHeight: "46px",
                  border: "1px solid rgba(168,85,247,0.85)",
                  background: "rgba(10,10,14,0.78)",
                  color: "#fff",
                  fontSize: "1.2rem",
                  cursor: "pointer",
                  zIndex: 5,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ←
              </button>

              {/* Photo protection (gallery + viewer): deters casual saving/copying only; cannot fully prevent it. */}
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Image
                  src={toOriginalSrc(images[viewerIndex].src)}
                  alt={images[viewerIndex].alt}
                  width={images[viewerIndex].width}
                  height={images[viewerIndex].height}
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  onDragStart={(e) => e.preventDefault()}
                  sizes="96vw"
                  priority
                  style={{
                    width: "100%",
                    height: "100%",
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                    objectPosition: "center",
                    pointerEvents: "none",
                    userSelect: "none",
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                    display: "block",
                  }}
                />
                {/* Protective overlay preventing right-click / drag / long-press save */}
                <div
                  aria-hidden="true"
                  onContextMenu={(e) => e.preventDefault()}
                  onDragStart={(e) => e.preventDefault()}
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 3,
                    userSelect: "none",
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                  }}
                />
              </div>

              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); viewerNext(); }}
                aria-label="Next photo"
                style={{
                  position: "absolute",
                  right: "14px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "46px",
                  height: "46px",
                  minWidth: "46px",
                  minHeight: "46px",
                  border: "1px solid rgba(168,85,247,0.85)",
                  background: "rgba(10,10,14,0.78)",
                  color: "#fff",
                  fontSize: "1.2rem",
                  cursor: "pointer",
                  zIndex: 5,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                →
              </button>
            </div>
          </div>
          <style>{`
            @keyframes cloudxViewerFade {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes cloudxViewerScale {
              from { opacity: 0; transform: scale(0.985); }
              to { opacity: 1; transform: scale(1); }
            }
          `}</style>
        </div>,
        document.body
      )}
    </>
  );
}
