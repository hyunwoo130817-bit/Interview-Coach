import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ScoreRingProps {
  score: number;
  label: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  colorClass?: string;
}

export function ScoreRing({ score, label, size = "md", className, colorClass = "text-primary" }: ScoreRingProps) {
  const radius = size === "sm" ? 30 : size === "md" ? 45 : 60;
  const stroke = size === "sm" ? 6 : size === "md" ? 8 : 10;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const sizeClass = {
    sm: "w-24 h-24",
    md: "w-32 h-32",
    lg: "w-48 h-48"
  }[size];

  const textClass = {
    sm: "text-xl",
    md: "text-3xl",
    lg: "text-5xl"
  }[size];

  const labelClass = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base"
  }[size];

  return (
    <div className={cn("flex flex-col items-center justify-center", className)}>
      <div className={cn("relative", sizeClass)}>
        <svg
          height={radius * 2}
          width={radius * 2}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90"
        >
          {/* Background circle */}
          <circle
            stroke="currentColor"
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
            className="text-muted/50"
          />
          {/* Progress circle */}
          <motion.circle
            stroke="currentColor"
            fill="transparent"
            strokeWidth={stroke}
            strokeDasharray={circumference + " " + circumference}
            style={{ strokeDashoffset }}
            strokeLinecap="round"
            r={normalizedRadius}
            cx={radius}
            cy={radius}
            className={colorClass}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.5, ease: "easeOut", delay: 0.2 }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span 
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            className={cn("font-display font-bold text-foreground", textClass)}
          >
            {score}
          </motion.span>
        </div>
      </div>
      <span className={cn("mt-2 font-medium text-muted-foreground", labelClass)}>{label}</span>
    </div>
  );
}
