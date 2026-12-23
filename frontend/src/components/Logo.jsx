import logo from "@/assets/policypilot-logo.png";

export function Logo({ size = 36, withText = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <img
        src={logo}
        alt="PolicyPilot"
        width={size}
        height={size}
        className="rounded-lg"
        style={{ width: size, height: size }}
      />
      {withText && (
        <span className="font-display text-xl font-bold tracking-tight">
          Policy<span className="gradient-text">Pilot</span>
        </span>
      )}
    </div>
  );
}
