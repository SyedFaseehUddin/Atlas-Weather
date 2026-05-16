export function AuroraBackground() {
  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
      <div className="absolute inset-0" style={{ background: "var(--gradient-radial)" }} />
      <div className="absolute -top-1/4 -left-1/4 w-[80vw] h-[80vw] rounded-full opacity-30 blur-3xl animate-aurora"
        style={{ background: "radial-gradient(circle, oklch(0.55 0.2 200 / 70%), transparent 60%)" }} />
      <div className="absolute -bottom-1/3 -right-1/4 w-[70vw] h-[70vw] rounded-full opacity-25 blur-3xl animate-aurora"
        style={{ background: "radial-gradient(circle, oklch(0.55 0.22 320 / 70%), transparent 60%)", animationDelay: "-6s" }} />
      <div className="absolute top-1/3 right-1/4 w-[40vw] h-[40vw] rounded-full opacity-20 blur-3xl animate-aurora"
        style={{ background: "radial-gradient(circle, oklch(0.7 0.18 140 / 60%), transparent 60%)", animationDelay: "-12s" }} />
      {/* Starfield — covers whole viewport */}
      <div className="absolute inset-0 opacity-90"
        style={{
          backgroundImage: [
            "radial-gradient(1px 1px at 12% 18%, white, transparent 60%)",
            "radial-gradient(1px 1px at 27% 72%, white, transparent 60%)",
            "radial-gradient(1.2px 1.2px at 41% 33%, white, transparent 60%)",
            "radial-gradient(1px 1px at 58% 84%, white, transparent 60%)",
            "radial-gradient(1px 1px at 73% 22%, white, transparent 60%)",
            "radial-gradient(1.4px 1.4px at 84% 58%, white, transparent 60%)",
            "radial-gradient(1px 1px at 9% 92%, white, transparent 60%)",
            "radial-gradient(1px 1px at 92% 9%, white, transparent 60%)",
            "radial-gradient(1px 1px at 33% 6%, white, transparent 60%)",
            "radial-gradient(1px 1px at 65% 49%, white, transparent 60%)",
            "radial-gradient(1.2px 1.2px at 19% 47%, white, transparent 60%)",
            "radial-gradient(1px 1px at 49% 95%, white, transparent 60%)",
          ].join(","),
          backgroundSize: "520px 520px",
          backgroundRepeat: "repeat",
          animation: "twinkle 6s ease-in-out infinite",
        }} />
      <div className="absolute inset-0 opacity-60"
        style={{
          backgroundImage: [
            "radial-gradient(1px 1px at 7% 31%, white, transparent 60%)",
            "radial-gradient(1px 1px at 24% 14%, white, transparent 60%)",
            "radial-gradient(1px 1px at 38% 68%, white, transparent 60%)",
            "radial-gradient(1px 1px at 55% 11%, white, transparent 60%)",
            "radial-gradient(1px 1px at 71% 77%, white, transparent 60%)",
            "radial-gradient(1px 1px at 88% 36%, white, transparent 60%)",
            "radial-gradient(1px 1px at 95% 82%, white, transparent 60%)",
          ].join(","),
          backgroundSize: "340px 340px",
          backgroundRepeat: "repeat",
          animation: "twinkle 4s ease-in-out infinite",
          animationDelay: "-2s",
        }} />
      {/* Subtle grain */}
      <div className="absolute inset-0 opacity-[0.04] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.5'/></svg>\")",
        }} />
    </div>
  );
}
