export function getAvatarVariants(scorePercent: number) {
  const isDeflate = scorePercent < 60;

  const initial = isDeflate
    ? { scale: 1, rotate: 0, opacity: 0, y: -10 }
    : { scale: 0, rotate: -18, opacity: 0 };

  const animate = isDeflate
    ? { scale: [1, 1, 0.92, 0.88], rotate: [0, 0, -4, -6], opacity: 1, y: [-10, 0, 0, 8] }
    : { scale: 1, rotate: 0, opacity: 1 };

  const transition = isDeflate
    ? { duration: 1.0, delay: 0.15, times: [0, 0.2, 0.6, 1], ease: "easeOut" as const }
    : { delay: 0.1, type: "spring" as const, stiffness: 280, damping: 18 };

  return { initial, animate, transition, isDeflate };
}
