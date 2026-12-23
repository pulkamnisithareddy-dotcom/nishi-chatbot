import { useState } from "react";

interface NishiAvatarProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const AVATAR_SRC = "/src/assets/images/nishi_avatar_1797931183412.jpg";

const SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-10 w-10 rounded-xl",
  lg: "h-20 w-20 rounded-2xl",
};

export function NishiAvatar({ size = "md", className = "" }: NishiAvatarProps) {
  const [failed, setFailed] = useState(false);
  const sizeClass = SIZE_CLASSES[size];

  if (failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 flex items-center justify-center bg-[#FFD6E7] border border-[#EB8DB6] text-[#C92A76] font-bold select-none ${className}`}
        style={{ fontFamily: "var(--font-display)" }}
        aria-label="Nishi"
      >
        <span className={size === "lg" ? "text-3xl" : size === "md" ? "text-lg" : "text-sm"}>
          N
        </span>
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 overflow-hidden bg-[#FFE8F2] border border-[#EB8DB6] ${className}`}
    >
      <img
        src={AVATAR_SRC}
        alt="Nishi avatar"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover scale-[1.35] object-[50%_40%]"
      />
    </div>
  );
}
