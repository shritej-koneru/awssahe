"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

/** Automatic rotation cadence (ms) — between 3.5s and 4s per slide. */
const AUTOPLAY_DELAY = 3800;

interface DragState {
  id: number;
  startX: number;
  lastX: number;
  lastT: number;
  moved: boolean;
}

export interface GalleryImage {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Aspect ratio (width / height) of the photograph itself, so each frame hugs the photo. */
  ratio?: number;
}

interface EventGalleryProps {
  images: GalleryImage[];
}

function circularOffset(index: number, active: number, count: number): number {
  let offset = (index - active) % count;
  if (offset > count / 2) offset -= count;
  if (offset < -count / 2) offset += count;
  return offset;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export default function EventGallery({ images }: EventGalleryProps) {
  const count = images.length;
  const [active, setActive] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [stageW, setStageW] = useState(0);
  const [cardH, setCardH] = useState(360);
  const [dragX, setDragX] = useState(0);
  const [autoplay] = useState(true);
  const [hoverPaused, setHoverPaused] = useState(false);
  const dragState = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { once: true, margin: "-80px" });
  const reduceMotion = useReducedMotion();

  const spring = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 220, damping: 28, mass: 0.9 };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w <= 0) return;
      setStageW(w);
      setCardH(
        w < 640
          ? Math.round(w * 0.68)
          : w < 900
            ? Math.round(w * 0.56)
            : Math.min(400, Math.round(w * 0.42)),
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /**
   * Every card hugs its own photograph: the height stays constant so the
   * carousel never jumps, while the width follows the photo's real ratio.
   * The prepared canvases carry uniform padding, so `object-fit: cover` in a
   * frame with the photo's ratio trims that padding away and never crops
   * the photograph itself.
   */
  const cardSize = useCallback(
    (ratio: number) => {
      if (!stageW) return { w: Math.round(cardH * ratio), h: cardH };
      const maxW = stageW * 0.78;
      let h = cardH;
      let w = h * ratio;
      if (w > maxW) {
        w = maxW;
        h = w / ratio;
      }
      return { w: Math.round(w), h: Math.round(h) };
    },
    [cardH, stageW],
  );

  const ratioOf = (img: GalleryImage) => img.ratio ?? 4 / 3;
  const activeCard = cardSize(ratioOf(images[active]));

  /** Single source of truth for the wrap-around index math. */
  const step = useCallback(
    (delta: number) => setActive((a) => (a + delta + count) % count),
    [count],
  );

  const advance = useCallback(() => step(1), [step]);

  const autoplayTimer = useRef<number | null>(null);

  const stopAutoplay = useCallback(() => {
    if (autoplayTimer.current !== null) {
      window.clearInterval(autoplayTimer.current);
      autoplayTimer.current = null;
    }
  }, []);

  const startAutoplay = useCallback(() => {
    stopAutoplay();
    autoplayTimer.current = window.setInterval(advance, AUTOPLAY_DELAY);
  }, [advance, stopAutoplay]);

  const autoplayActive =
    autoplay && !hoverPaused && !lightboxOpen && inView && count > 1;

  useEffect(() => {
    if (!autoplayActive) {
      stopAutoplay();
      return;
    }
    startAutoplay();
    return stopAutoplay;
  }, [autoplayActive, startAutoplay, stopAutoplay]);

  /** Manual interaction only restarts the countdown — rotation keeps going. */
  const nudge = useCallback(() => {
    if (autoplayActive) startAutoplay();
  }, [autoplayActive, startAutoplay]);

  const go = useCallback(
    (dir: 1 | -1) => {
      step(dir);
      nudge();
    },
    [step, nudge],
  );

  const goTo = useCallback(
    (i: number) => {
      setActive(((i % count) + count) % count);
      nudge();
    },
    [count, nudge],
  );

  useEffect(() => {
    if (!lightboxOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [lightboxOpen]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, go]);

  const slideTransform = (offset: number) => {
    const abs = Math.abs(offset);
    const dir = Math.sign(offset);
    if (!inView) {
      return { x: 0, z: 0, rotateY: 0, scale: 0.92, opacity: 0, visible: false };
    }
    if (abs > 2) {
      return {
        x: dir * activeCard.w * 1.25,
        z: -520,
        rotateY: -dir * 40,
        scale: 0.72,
        opacity: 0,
        visible: false,
      };
    }
    const presets: Record<
      number,
      { x: number; z: number; rotateY: number; scale: number; opacity: number }
    > = {
      0: { x: 0, z: 0, rotateY: 0, scale: 1, opacity: 1 },
      1: {
        x: dir * activeCard.w * 0.74,
        z: -190,
        rotateY: -dir * 26,
        scale: 0.88,
        opacity: 0.75,
      },
      2: {
        x: dir * activeCard.w * 1.18,
        z: -420,
        rotateY: -dir * 38,
        scale: 0.76,
        opacity: 0.28,
      },
    };
    return { ...presets[abs], visible: true };
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Event photo gallery"
      style={{
        paddingBottom: "2rem",
        maxWidth: "100%",
        marginLeft: "auto",
        marginRight: "auto",
        marginTop: "3.5rem",
        width: "100%",
      }}
    >
      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        animate={inView ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: reduceMotion ? 0 : 0.6, ease: "easeOut" }}
        className="font-display uppercase text-white"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          fontSize: "1.6rem",
          letterSpacing: "0.02em",
          marginBottom: "0.75rem",
        }}
      >
        <span
          aria-hidden
          style={{
            width: "12px",
            height: "12px",
            backgroundColor: "#a855f7",
            transform: "rotate(45deg)",
            flexShrink: 0,
          }}
        />
        Events, in frames.
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        animate={inView ? { opacity: 1, y: 0 } : undefined}
        transition={{
          duration: reduceMotion ? 0 : 0.7,
          ease: "easeOut",
          delay: reduceMotion ? 0 : 0.1,
        }}
        className="font-body"
        style={{
          maxWidth: "560px",
          fontSize: "0.95rem",
          lineHeight: 1.8,
          color: "rgba(255,255,255,0.65)",
          marginBottom: "1.5rem",
        }}
      >
        Moments, ideas, and people that made the AWS CloudX Workshop.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 48, scale: 0.96 }}
        animate={inView ? { opacity: 1, y: 0, scale: 1 } : undefined}
        transition={{ duration: reduceMotion ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setHoverPaused(true);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setHoverPaused(false);
        }}
      >

        <div
          ref={stageRef}
          role="group"
          aria-roledescription="carousel"
          aria-label="AWS CloudX Workshop photographs"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              go(1);
            }
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              go(-1);
            }
          }}
          onClick={(e) => {
            if (suppressClickRef.current) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const rel = e.clientX - (rect.left + rect.width / 2);
            if (Math.abs(rel) < rect.width * 0.18) return;
            if (rel < 0) go(-1);
            else go(1);
          }}
          style={{
            position: "relative",
            height: Math.max(Math.round(cardH * 1.26), 200),
            overflow: "hidden",
            outline: "none",
            cursor: "grab",
            userSelect: "none",
            WebkitUserSelect: "none",
          }}
        >
          <div
            onPointerDown={(e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              dragState.current = {
                id: e.pointerId,
                startX: e.clientX,
                lastX: e.clientX,
                lastT: performance.now(),
                moved: false,
              };
            }}
            onDragStart={(e) => e.preventDefault()}
            onPointerMove={(e) => {
              const d = dragState.current;
              if (!d || d.id !== e.pointerId) return;
              const dx = e.clientX - d.startX;
              if (!d.moved && Math.abs(dx) > 6) {
                d.moved = true;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  /* capture may fail if pointer already ended */
                }
              }
              if (!d.moved) return;
              d.lastX = e.clientX;
              d.lastT = performance.now();
              setDragX(dx * 0.55);
            }}
            onPointerUp={(e) => {
              const d = dragState.current;
              if (!d || d.id !== e.pointerId) return;
              dragState.current = null;
              const dx = e.clientX - d.startX;
              const dt = Math.max(performance.now() - d.lastT, 1);
              const velocity = ((e.clientX - d.lastX) / dt) * 1000;
              if (d.moved) {
                suppressClickRef.current = true;
                setTimeout(() => {
                  suppressClickRef.current = false;
                }, 0);
              }
              if (dx < -70 || velocity < -450) go(1);
              else if (dx > 70 || velocity > 450) go(-1);
              setDragX(0);
            }}
            onPointerCancel={() => {
              dragState.current = null;
              setDragX(0);
            }}
            style={{
              position: "absolute",
              inset: 0,
              perspective: "1400px",
              transformStyle: "preserve-3d",
              touchAction: "pan-y",
            }}
          >
            {images.map((img, i) => {
              const offset = circularOffset(i, active, count);
              const t = slideTransform(offset);
              const isActive = offset === 0;
              const size = cardSize(ratioOf(img));
              return (
                <motion.div
                  key={img.src}
                  aria-hidden={!t.visible}
                  animate={{
                    x: t.x + dragX,
                    z: t.z,
                    rotateY: t.rotateY,
                    scale: t.scale,
                    opacity: t.opacity,
                  }}
                  transition={dragX !== 0 ? { duration: 0 } : spring}
                  onClick={(e) => {
                    if (suppressClickRef.current) return;
                    e.stopPropagation();
                    if (isActive) setLightboxOpen(true);
                    else goTo(i);
                  }}
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: "50%",
                    width: size.w,
                    height: size.h,
                    marginLeft: -size.w / 2,
                    marginTop: -size.h / 2,
                    transformStyle: "preserve-3d",
                    zIndex: isActive ? 3 : 2 - Math.abs(offset),
                    pointerEvents: t.visible ? "auto" : "none",
                    cursor: isActive ? "pointer" : "grab",
                  }}
                  whileHover={
                    isActive && !reduceMotion
                      ? { scale: 1.025, transition: { duration: 0.35, ease: "easeOut" } }
                      : undefined
                  }
                >
                  <div
                    aria-hidden
                    style={{
                      position: "absolute",
                      inset: "-11%",
                      borderRadius: "28px",
                      background: `radial-gradient(ellipse at center, rgba(168,85,247,${isActive ? 0.55 : 0.3}) 0%, rgba(168,85,247,${isActive ? 0.22 : 0.1}) 42%, rgba(168,85,247,0) 72%)`,
                      filter: "blur(16px)",
                      opacity: isActive ? 1 : Math.abs(offset) === 1 ? 0.42 : 0.16,
                      transition: "opacity 0.5s ease",
                      pointerEvents: "none",
                    }}
                  />
                  <div
                    style={{
                      position: "relative",
                      width: "100%",
                      height: "100%",
                      overflow: "hidden",
                      border: `2px solid rgba(168,85,247,${isActive ? 0.72 : 0.24})`,
                      boxShadow: isActive
                        ? "0 30px 80px rgba(0,0,0,0.65), 0 0 36px rgba(168,85,247,0.16)"
                        : "0 20px 50px rgba(0,0,0,0.5)",
                      backgroundColor: "#0c0b10",
                    }}
                  >
                    {failed[img.src] ? (
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "rgba(255,255,255,0.35)",
                          fontSize: "0.8rem",
                          letterSpacing: "0.1em",
                        }}
                      >
                        IMAGE UNAVAILABLE
                      </div>
                    ) : (
                      <Image
                        src={img.src}
                        alt={img.alt}
                        fill
                        draggable={false}
                        sizes={`${size.w}px`}
                        priority={i < 2}
                        loading="eager"
                        onError={() => setFailed((f) => ({ ...f, [img.src]: true }))}
                        style={{ objectFit: "cover", objectPosition: "center" }}
                      />
                    )}
                    <div
                      aria-hidden
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: `linear-gradient(to top, rgba(0,0,0,${isActive ? 0.35 : 0.55}) 0%, transparent 45%)`,
                        pointerEvents: "none",
                      }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "1.5rem",
            marginTop: "1.75rem",
          }}
        >
          <button
            type="button"
            aria-label="Previous photograph"
            onClick={() => go(-1)}
            className="group inline-flex items-center justify-center transition-colors duration-300"
            style={{
              width: "44px",
              height: "44px",
              border: "1px solid rgba(168,85,247,0.5)",
              backgroundColor: "rgba(168,85,247,0.05)",
              color: "#a855f7",
              borderRadius: "50%",
            }}
          >
            <ChevronLeft size={20} className="transition-transform duration-300 group-hover:-translate-x-0.5" />
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }} role="tablist" aria-label="Gallery pages">
            {images.map((img, i) => (
              <button
                key={img.src}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Go to photograph ${i + 1}`}
                onClick={() => goTo(i)}
                style={{
                  width: i === active ? "22px" : "7px",
                  height: "7px",
                  border: "none",
                  padding: 0,
                  backgroundColor: i === active ? "#a855f7" : "rgba(255,255,255,0.22)",
                  transition: "all 0.35s ease",
                }}
              />
            ))}
          </div>

          <button
            type="button"
            aria-label="Next photograph"
            onClick={() => go(1)}
            className="group inline-flex items-center justify-center transition-colors duration-300"
            style={{
              width: "44px",
              height: "44px",
              border: "1px solid rgba(168,85,247,0.5)",
              backgroundColor: "rgba(168,85,247,0.05)",
              color: "#a855f7",
              borderRadius: "50%",
            }}
          >
            <ChevronRight size={20} className="transition-transform duration-300 group-hover:translate-x-0.5" />
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Photograph viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.3, ease: "easeOut" }}
            onClick={() => setLightboxOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 200,
              backgroundColor: "rgba(0,0,0,0.92)",
              backdropFilter: "blur(10px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "24px",
            }}
          >
            <button
              type="button"
              aria-label="Close viewer"
              onClick={() => setLightboxOpen(false)}
              style={{
                position: "absolute",
                top: "20px",
                right: "20px",
                width: "44px",
                height: "44px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(168,85,247,0.5)",
                borderRadius: "50%",
                color: "#a855f7",
                backgroundColor: "rgba(0,0,0,0.4)",
              }}
              autoFocus
            >
              <X size={20} />
            </button>

            <button
              type="button"
              aria-label="Previous photograph"
              onClick={(e) => {
                e.stopPropagation();
                go(-1);
              }}
              className="hidden sm:flex"
              style={{
                position: "absolute",
                left: "20px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "46px",
                height: "46px",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(168,85,247,0.5)",
                borderRadius: "50%",
                color: "#a855f7",
                backgroundColor: "rgba(0,0,0,0.4)",
              }}
            >
              <ChevronLeft size={22} />
            </button>

            <motion.div
              key={images[active].src}
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.98 }}
              transition={{ duration: reduceMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                dragState.current = {
                  id: e.changedTouches[0].identifier,
                  startX: e.changedTouches[0].clientX,
                  lastX: e.changedTouches[0].clientX,
                  lastT: performance.now(),
                  moved: false,
                };
              }}
              onTouchEnd={(e) => {
                const d = dragState.current;
                dragState.current = null;
                if (!d) return;
                const dx = e.changedTouches[0].clientX - d.startX;
                if (dx < -50) go(1);
                else if (dx > 50) go(-1);
              }}
              style={{
                position: "relative",
                maxWidth: "min(94vw, 1200px)",
                maxHeight: "86vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {failed[images[active].src] ? (
                <div
                  style={{
                    padding: "3rem 4rem",
                    border: "1px solid rgba(168,85,247,0.4)",
                    color: "rgba(255,255,255,0.5)",
                    fontSize: "0.85rem",
                    letterSpacing: "0.1em",
                  }}
                >
                  IMAGE UNAVAILABLE
                </div>
              ) : (
                <div
                  style={{
                    position: "relative",
                    width: "min(94vw, 1200px)",
                    aspectRatio: `${ratioOf(images[active])}`,
                    maxHeight: "86vh",
                    overflow: "hidden",
                    border: "2px solid rgba(168,85,247,0.5)",
                    boxShadow: "0 30px 80px rgba(0,0,0,0.7), 0 0 40px rgba(168,85,247,0.14)",
                    backgroundColor: "#0c0b10",
                  }}
                >
                  <Image
                    src={images[active].src}
                    alt={images[active].alt}
                    fill
                    draggable={false}
                    sizes="94vw"
                    style={{ objectFit: "cover", objectPosition: "center" }}
                  />
                </div>
              )}
            </motion.div>

            <button
              type="button"
              aria-label="Next photograph"
              onClick={(e) => {
                e.stopPropagation();
                go(1);
              }}
              className="hidden sm:flex"
              style={{
                position: "absolute",
                right: "20px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "46px",
                height: "46px",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(168,85,247,0.5)",
                borderRadius: "50%",
                color: "#a855f7",
                backgroundColor: "rgba(0,0,0,0.4)",
              }}
            >
              <ChevronRight size={22} />
            </button>

            <div
              aria-live="polite"
              className="font-display"
              style={{
                position: "absolute",
                bottom: "22px",
                left: "50%",
                transform: "translateX(-50%)",
                fontSize: "0.75rem",
                letterSpacing: "0.2em",
                color: "rgba(255,255,255,0.55)",
              }}
            >
              {pad(active + 1)} / {pad(count)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
