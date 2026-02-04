"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface AnimatedPriceProps {
  value: number | null;
  publishTime?: number | null;
  currency?: string;
  className?: string;
}

export function AnimatedPrice({ value, publishTime, currency = "$", className }: AnimatedPriceProps) {
  const [direction, setDirection] = useState<"up" | "down" | "same" | null>(null);
  const [displayValue, setDisplayValue] = useState<number | null>(value);
  const directionRef = useRef<"up" | "down" | "same" | null>(null);
  const prevValueRef = useRef<number | null>(value);
  const prevPublishTimeRef = useRef<number | null>(publishTime || null);
  const colorTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (value === null || publishTime === null || publishTime === undefined) {
      prevValueRef.current = value;
      prevPublishTimeRef.current = publishTime || null;
      return;
    }

    // First load
    if (prevValueRef.current === null || prevPublishTimeRef.current === null) {
      prevValueRef.current = value;
      prevPublishTimeRef.current = publishTime;
      return;
    }

    // Check if oracle published a new update (publishTime changed)
    if (publishTime === prevPublishTimeRef.current) {
      return;
    }

    // Determine direction for color flash
    let dir: "up" | "down" | "same";
    if (value > prevValueRef.current) {
      dir = "up";
    } else if (value < prevValueRef.current) {
      dir = "down";
    } else {
      // Value is same but there was an oracle update
      dir = "same";
    }
    
    // Store direction in ref immediately so animations can access it
    directionRef.current = dir;
    
    // Update refs first to prevent re-triggering
    prevValueRef.current = value;
    prevPublishTimeRef.current = publishTime;
    
    // Set direction and display value (triggers both color and digit animations)
    setDirection(dir);
    setDisplayValue(value);

    // Clear existing timeout
    if (colorTimeoutRef.current) {
      clearTimeout(colorTimeoutRef.current);
    }

    // Reset color after showing (fade in + hold + fade out)
    colorTimeoutRef.current = setTimeout(() => {
      setDirection(null);
    }, 2500); // Color shows for a moment then smoothly fades out

    return () => {
      if (colorTimeoutRef.current) {
        clearTimeout(colorTimeoutRef.current);
      }
    };
  }, [value, publishTime]);

  if (displayValue === null) {
    return <span className={className}>--</span>;
  }

  const formattedValue = displayValue.toFixed(2);
  const chars = `${currency}${formattedValue}`.split("");
  
  // Capture current direction for animations
  const rollDirection = directionRef.current;

  const getColor = () => {
    if (direction === "up") return "rgb(22 163 74 / 0.7)";
    if (direction === "down") return "rgb(220 38 38 / 0.7)";
    if (direction === "same") return "hsl(var(--foreground) / 0.4)";
    return "hsl(var(--foreground))";
  };

  return (
    <div
      className={cn("inline-flex items-center whitespace-nowrap", className)}
      style={{
        color: getColor(),
        transition: "color 1400ms cubic-bezier(0.4, 0, 0.2, 1)",
      }}
    >
      {chars.map((char, index) => {
        const isDigit = /\d/.test(char);
        
        return (
          <span
            key={index}
            className="inline-block relative"
            style={{ 
              overflow: isDigit ? "hidden" : "visible",
              height: "1em",
              width: isDigit ? "0.6em" : "auto",
              lineHeight: 1
            }}
          >
            {isDigit ? (
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={`${index}-${char}`}
                  initial={{ 
                    y: rollDirection === "down" ? "-100%" : "100%" 
                  }}
                  animate={{ y: 0 }}
                  exit={{ 
                    y: rollDirection === "down" ? "100%" : "-100%" 
                  }}
                  transition={{
                    duration: 1.4,
                    ease: [0.16, 1, 0.3, 1],
                    delay: index * 0.02
                  }}
                  className="absolute inset-0 flex items-center justify-center"
                  style={{ lineHeight: 1 }}
                >
                  {char}
                </motion.span>
              </AnimatePresence>
            ) : (
              <span style={{ lineHeight: 1 }}>{char}</span>
            )}
          </span>
        );
      })}
    </div>
  );
}
