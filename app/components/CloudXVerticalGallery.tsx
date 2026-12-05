"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
}

const TITLES = [
  "Welcome address",
  "Workshop kickoff",
  "Inside the hall",
  "Live session",
  "AWS Skill Builder trivia",
  "Memento presentation",
  "Organising team",
  "Full house",
  "Questions from the audience",
  "The audience",
];

const SLIDE_EASE = "cubic-bezier(.7,0,.2,1)";
const SLIDE_DURATION = "0.7s";
const NAVBAR_HEIGHT = 80;
const AUTO_SCROLL_MS = 3000;
const RESUME_AUTO_AFTER_INTERACTION_MS = 3000;
const RESUME_AUTO_AFTER_UPWARD_SCROLL_MS = 3500;

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function toOriginalSrc(src: string) {
  // Use original unpadded photos (without the dark 4:3 padding bars).
  return src.replace("/images/events/cloudx/4x3/", "/images/events/cloudx/");
}

export default function CloudXVerticalGallery({ images }: CloudXVerticalGalleryProps) {
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  const count = images.length;
  const activeRef = useRef(0);
  const isAutoScrollingRef = useRef(false);
  const userInteractingRef = useRef(false);
  const lastUserInteractionAtRef = useRef(0);
  const interactionTimeoutRef = useRef<number | null>(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const getSectionMetrics = useCallback(() => {
    const section = sectionRef.current;
    if (!section) return null;
    const rect = section.getBoundingClientRect();
    const sectionTop = rect.top + window.scrollY;
    const totalScrollable = section.offsetHeight - window.innerHeight;
    return { section, rect, sectionTop, totalScrollable };
  }, []);

  const updateFromScroll = useCallback(() => {
    const metrics = getSectionMetrics();
    if (!metrics) return;
    const { rect, totalScrollable } = metrics;
    const p = totalScrollable > 0 ? clamp(-rect.top / totalScrollable, 0, 1) : 0;
    const n = count;
    const nextIndex = Math.min(n - 1, Math.floor(p * n));
    setActive((prev) => (prev === nextIndex ? prev : nextIndex));
  }, [count, getSectionMetrics]);

  const markUserInteraction = useCallback(() => {
    userInteractingRef.current = true;
    lastUserInteractionAtRef.current = Date.now();
    if (interactionTimeoutRef.current) window.clearTimeout(interactionTimeoutRef.current);
    interactionTimeoutRef.current = window.setTimeout(() => {
      userInteractingRef.current = false;
      interactionTimeoutRef.current = null;
    }, RESUME_AUTO_AFTER_INTERACTION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (interactionTimeoutRef.current) window.clearTimeout(interactionTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      const deltaY = currentY - lastScrollYRef.current;
      lastScrollYRef.current = currentY;

      // If the user scrolls upward while the gallery is pinned, pause auto-advance
      // long enough to let them escape to Agenda without a snap-back.
      if (!isAutoScrollingRef.current && deltaY < -2) {
        const section = sectionRef.current;
        if (section) {
          const rect = section.getBoundingClientRect();
          const pinnedTop = NAVBAR_HEIGHT;
          const inPinnedZone = rect.top <= pinnedTop + 2 && rect.bottom > pinnedTop + window.innerHeight * 0.45;
          if (inPinnedZone) {
            userInteractingRef.current = true;
            lastUserInteractionAtRef.current = Date.now();
            if (interactionTimeoutRef.current) window.clearTimeout(interactionTimeoutRef.current);
            interactionTimeoutRef.current = window.setTimeout(() => {
              userInteractingRef.current = false;
              interactionTimeoutRef.current = null;
            }, RESUME_AUTO_AFTER_UPWARD_SCROLL_MS);
            updateFromScroll();
            return;
          }
        }
      }

      if (!isAutoScrollingRef.current && Math.abs(deltaY) > 2) {
        markUserInteraction();
      }
      updateFromScroll();
    };
    const onResize = () => updateFromScroll();
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [markUserInteraction, updateFromScroll]);

  // Detect real user scroll intent (so autoplay doesn't fight upward scrolling).
  useEffect(() => {
    const onWheel = () => {
      markUserInteraction();
    };
    const onTouchStart = () => {
      markUserInteraction();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) {
        markUserInteraction();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [markUserInteraction]);

  const clearProgrammaticFlagSoon = useCallback(() => {
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        isAutoScrollingRef.current = false;
      }, 100);
    });
  }, []);

  const jumpToScrollTop = useCallback(
    (targetY: number) => {
      const html = document.documentElement;
      const prevScrollBehavior = html.style.scrollBehavior;
      isAutoScrollingRef.current = true;
      html.style.scrollBehavior = "auto";
      window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
      html.style.scrollBehavior = prevScrollBehavior;
      clearProgrammaticFlagSoon();
    },
    [clearProgrammaticFlagSoon]
  );

  const scrollToIndex = useCallback(
    (index: number, behavior?: ScrollBehavior) => {
      const metrics = getSectionMetrics();
      if (!metrics) return;
      const { sectionTop, totalScrollable } = metrics;
      const n = count;
      const safeIndex = clamp(index, 0, n - 1);
      // Target middle of the index range so floor(p*N) maps to safeIndex.
      const p = (safeIndex + 0.5) / n;
      const targetY = sectionTop + p * totalScrollable;
      const scrollBehavior = behavior ?? (reduceMotion ? "auto" : "smooth");

      isAutoScrollingRef.current = true;
      window.scrollTo({ top: targetY, behavior: scrollBehavior });

      // Release the programmatic-scroll guard after the scroll settles.
      window.setTimeout(() => {
        isAutoScrollingRef.current = false;
      }, reduceMotion ? 50 : 450);
    },
    [count, getSectionMetrics, reduceMotion]
  );

  const jumpToStart = useCallback(() => {
    const metrics = getSectionMetrics();
    if (!metrics) return;
    // Jump to the start of the gallery section; sticky frame makes this invisible.
    jumpToScrollTop(metrics.sectionTop + 1);
  }, [getSectionMetrics, jumpToScrollTop]);

   
   
  const jumpToEnd = useCallback(() => {
    const metrics = getSectionMetrics();
    if (!metrics) return;
    const { sectionTop, totalScrollable } = metrics;
    const n = images.length;
    const lastP = (n - 1) / n;
    jumpToScrollTop(sectionTop + lastP * totalScrollable + 1);
  }, [getSectionMetrics, images.length, jumpToScrollTop]);

  const goTo = useCallback(
    (index: number) => {
      scrollToIndex(index);
    },
    [scrollToIndex]
  );

  const goNext = useCallback(() => {
    const current = activeRef.current;
    if (current >= images.length - 1) {
      jumpToStart();
      return;
    }
    goTo(current + 1);
  }, [goTo, images.length, jumpToStart]);

  const goPrev = useCallback(() => {
    const current = activeRef.current;
    if (current <= 0) {
      jumpToEnd();
      return;
    }
    goTo(current - 1);
  }, [goTo, jumpToEnd]);

  // Keyboard navigation for arrow keys.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;

      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      // Only handle arrows when the gallery section is in/around viewport.
      const inView = rect.bottom > 0 && rect.top < window.innerHeight;
      if (!inView) return;

      e.preventDefault();
      if (e.key === "ArrowDown") goNext();
      if (e.key === "ArrowUp") goPrev();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNext, goPrev]);

  // Automatic scrolling — always on, every 3 seconds (but never fight manual scrolling).
  useEffect(() => {
    if (reduceMotion || count <= 1) return;

    const id = window.setInterval(() => {
      if (isAutoScrollingRef.current) return;
      if (userInteractingRef.current) return;
      if (Date.now() - lastUserInteractionAtRef.current < RESUME_AUTO_AFTER_INTERACTION_MS) return;

      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const inView = rect.bottom > 0 && rect.top < window.innerHeight;
      if (!inView) return;

      // Only auto-advance while the gallery is actively pinned/filling the viewport.
      // This prevents "snap back down" when the user is trying to scroll upward into Agenda.
      const pinnedTop = NAVBAR_HEIGHT;
      const pinnedBottom = window.innerHeight;
      const topPinned = rect.top <= pinnedTop + 2 && rect.bottom > pinnedTop + window.innerHeight * 0.45;
      const fullyCoversViewport = rect.top <= pinnedTop + 2 && rect.bottom >= pinnedBottom - 2;
      if (!topPinned || !fullyCoversViewport) return;

      const current = activeRef.current;
      if (current >= count - 1) {
        // Seamless loop: jump instantly to section start (no smooth scroll back up).
        const sectionTop = rect.top + window.scrollY;
        // Don't loop if the user is near the top boundary (helps when scrolling up to Agenda).
        if (window.scrollY < sectionTop + 80) return;
        const html = document.documentElement;
        const prevScrollBehavior = html.style.scrollBehavior;
        isAutoScrollingRef.current = true;
        html.style.scrollBehavior = "auto";
        window.scrollTo({ top: sectionTop + 1, behavior: "instant" as ScrollBehavior });
        html.style.scrollBehavior = prevScrollBehavior;
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            isAutoScrollingRef.current = false;
          }, 100);
        });
        return;
      }

      const next = current + 1;
      const sectionTop = rect.top + window.scrollY;
      const totalScrollable = section.offsetHeight - window.innerHeight;
      const p = (next + 0.5) / count;
      const targetY = sectionTop + p * totalScrollable;

      isAutoScrollingRef.current = true;
      window.scrollTo({ top: targetY, behavior: "smooth" });
      window.setTimeout(() => {
        isAutoScrollingRef.current = false;
      }, 450);
    }, AUTO_SCROLL_MS);

    return () => window.clearInterval(id);
  }, [count, reduceMotion]);

  return (
    <section
      ref={sectionRef}
      aria-label="Event photo gallery"
      style={{
        height: `calc(${count} * 50vh + 100vh)`,
        position: "relative",
        marginTop: "4.5rem",
        maxWidth: "100%",
      }}
    >
      <div
        style={{
          position: "sticky",
          top: `${NAVBAR_HEIGHT}px`,
          height: `calc(100vh - ${NAVBAR_HEIGHT}px)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "stretch",
          }}
        >
          <h2
            className="font-display uppercase text-white"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.75rem",
              fontSize: "1.6rem",
              letterSpacing: "0.02em",
              marginBottom: "0.75rem",
              width: "100%",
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
          </h2>

          <p
            className="font-body"
            style={{
              maxWidth: "560px",
              fontSize: "0.95rem",
              lineHeight: 1.8,
              color: "rgba(255,255,255,0.65)",
              marginBottom: "1.5rem",
              width: "100%",
              alignSelf: "flex-start",
            }}
          >
            Moments, ideas, and people that made the AWS CloudX Workshop.
          </p>

          <div
            aria-label="Gallery photo frame"
            style={{
              position: "relative",
              width: "100%",
              aspectRatio: "16 / 10",
              maxHeight: `calc(100vh - ${NAVBAR_HEIGHT}px - 10rem)`,
              flexShrink: 0,
              overflow: "hidden",
              border: "2px solid #a855f7",
              boxShadow:
                "0 0 0 1px rgba(168,85,247,0.35), 0 0 28px rgba(168,85,247,0.24), 0 18px 40px rgba(0,0,0,0.45)",
              backgroundColor: "#0c0b10",
            }}
          >
            {images.map((img, i) => {
              const rawOffset = ((i - active + count + Math.floor(count / 2)) % count) - Math.floor(count / 2);
              const offset = rawOffset;
              const isActive = i === active;
              const hiddenFar = Math.abs(offset) > 1;
              const transition =
                reduceMotion || hiddenFar ? "none" : `transform ${SLIDE_DURATION} ${SLIDE_EASE}`;
              const title = TITLES[i] ?? img.alt;
              const src = toOriginalSrc(img.src);

              return (
                <div
                  key={img.src}
                  aria-hidden={!isActive}
                  style={{
                    position: "absolute",
                    inset: 0,
                    transform: `translateY(${offset * 100}%)`,
                    transition,
                    willChange: reduceMotion ? undefined : "transform",
                    pointerEvents: isActive ? "auto" : "none",
                  }}
                >
                  {/* Blurred backdrop derived from the same photo — fills the whole slide. */}
                  <Image
                    src={src}
                    alt=""
                    aria-hidden
                    width={img.width}
                    height={img.height}
                    draggable={false}
                    sizes="(max-width: 960px) calc(100vw - 40px), 920px"
                    style={{
                      position: "absolute",
                      top: "-10%",
                      left: "-10%",
                      width: "120%",
                      height: "120%",
                      maxWidth: "none",
                      maxHeight: "none",
                      objectFit: "cover",
                      objectPosition: "center",
                      filter: "blur(24px) brightness(.5)",
                      pointerEvents: "none",
                    }}
                  />

                  {/* Foreground photo — fills the frame without cropping. */}
                  <Image
                    src={src}
                    alt={img.alt || title}
                    width={img.width}
                    height={img.height}
                    draggable={false}
                    sizes="(max-width: 960px) calc(100vw - 40px), 920px"
                    priority={i < 2}
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      maxWidth: "none",
                      maxHeight: "none",
                      objectFit: "contain",
                      objectPosition: "center",
                      display: "block",
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Minimal navigation controls */}
          <div
            style={{
              marginTop: "0.9rem",
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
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
                  width: "38px",
                  height: "38px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontSize: "1rem",
                  lineHeight: 1,
                }}
              >
                ↑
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
                  width: "38px",
                  height: "38px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontSize: "1rem",
                  lineHeight: 1,
                }}
              >
                ↓
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span
                className="font-body"
                style={{
                  fontSize: "0.75rem",
                  letterSpacing: "0.12em",
                  color: "rgba(255,255,255,0.55)",
                  minWidth: "52px",
                  textAlign: "center",
                }}
                aria-label={`Photo ${active + 1} of ${count}`}
              >
                {String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
