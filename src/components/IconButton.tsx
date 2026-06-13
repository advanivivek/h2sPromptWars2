import type { ReactNode } from "react";

type IconButtonProps = {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
};

export function IconButton({ label, icon, onClick, active, disabled, className = "" }: IconButtonProps) {
  return (
    <button
      className={`iconButton ${active ? "isActive" : ""} ${className}`}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={typeof active === "boolean" ? active : undefined}
      data-tooltip={label}
    >
      {icon}
    </button>
  );
}
