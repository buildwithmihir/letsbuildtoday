"use client";

import Link from "next/link";
import { motion } from "framer-motion";

type Variant = "primary" | "outline" | "ghost";

type Props = {
  children: React.ReactNode;
  href?: string;
  variant?: Variant;
  arrow?: boolean;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
};

const base =
  "group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-bold transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand text-white shadow-[0_10px_30px_-10px_rgba(242,107,29,0.7)] hover:bg-brand-dark",
  outline:
    "border border-foreground/80 bg-transparent text-foreground hover:bg-foreground hover:text-background",
  ghost: "text-foreground hover:text-brand",
};

function Arrow() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
    >
      <path
        d="M3 11L11 3M11 3H4.5M11 3V9.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Button({
  children,
  href,
  variant = "primary",
  arrow = false,
  className = "",
  type = "button",
  disabled,
  onClick,
}: Props) {
  const classes = `${base} ${variants[variant]} ${className}`;
  const content = (
    <>
      {children}
      {arrow && <Arrow />}
    </>
  );

  return (
    <motion.span
      className="inline-block"
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 22 }}
    >
      {href ? (
        <Link href={href} className={classes}>
          {content}
        </Link>
      ) : (
        <button
          type={type}
          className={classes}
          disabled={disabled}
          onClick={onClick}
        >
          {content}
        </button>
      )}
    </motion.span>
  );
}