import { motion } from "framer-motion";
import type { CSSProperties } from "react";

export function VictoryBurst() {
  return (
    <>
      {/* Destello inicial que cubre toda la pantalla */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(circle at 50% 42%, #fff8e6 0%, var(--color-eclipse-gold) 35%, transparent 70%)" }}
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 1.4, ease: "easeOut" }}
      />

      {/* Ondas expansivas doradas repetidas */}
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="onda onda-centro absolute left-1/2 top-[38%] rounded-full border"
          style={{ width: "180vw", height: "180vw", borderColor: "var(--color-eclipse-gold)", "--dur": "3.2s", "--delay": `${i * 0.9}s` } as CSSProperties}
        />
      ))}

      {/* Confeti / chispas doradas cayendo */}
      {Array.from({ length: 34 }, (_, i) => {
        const left = Math.random() * 100;
        const dur = 4 + Math.random() * 4;
        const delay = Math.random() * 4;
        const size = 3 + Math.random() * 4;
        const golden = i % 3 !== 0;
        return (
          <motion.span
            key={i}
            className="pointer-events-none absolute"
            style={{
              left: `${left}%`,
              top: "-5%",
              width: size,
              height: size * (golden ? 1 : 2.2),
              background: golden ? "var(--color-eclipse-gold)" : "var(--celestial-bright)",
              boxShadow: `0 0 6px ${golden ? "var(--color-eclipse-gold)" : "var(--celestial-bright)"}`,
            }}
            initial={{ y: 0, x: 0, rotate: 0, opacity: 0 }}
            animate={{ y: "110vh", x: [0, 30, -20, 15, 0], rotate: [0, 300, 620], opacity: [0, 1, 1, 0] }}
            transition={{ duration: dur, delay, repeat: Infinity, ease: "linear" }}
          />
        );
      })}
    </>
  );
}
