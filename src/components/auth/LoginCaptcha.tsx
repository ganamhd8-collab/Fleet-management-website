"use client";

import React, { useEffect, useRef } from "react";
import { timingSafeEqual } from "@/lib/security";

// Unambiguous uppercase alphanumeric characters (excludes 0/O, 1/I/L, 2/Z, 5/S).
const CAPTCHA_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXY346789";
export const CAPTCHA_LENGTH = 6;

const CANVAS_WIDTH = 220;
const CANVAS_HEIGHT = 44;

function randomIndex(max: number): number {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    const buffer = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    let value = 0;
    do {
      globalThis.crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

function randomFloat(): number {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    const buffer = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buffer);
    return buffer[0] / 0x100000000;
  }
  return Math.random();
}

export function generateCaptchaCode(): string {
  let code = "";
  for (let i = 0; i < CAPTCHA_LENGTH; i += 1) {
    code += CAPTCHA_ALPHABET[randomIndex(CAPTCHA_ALPHABET.length)];
  }
  return code;
}

export function verifyCaptchaCode(input: string, expected: string): boolean {
  const normalizedInput = input.trim().toUpperCase();
  const normalizedExpected = expected.trim().toUpperCase();
  if (!normalizedInput || normalizedExpected.length !== CAPTCHA_LENGTH) {
    return false;
  }
  return timingSafeEqual(normalizedInput, normalizedExpected);
}

interface LoginCaptchaProps {
  code: string;
  value: string;
  error?: string;
  disabled?: boolean;
  label: string;
  placeholder: string;
  refreshLabel: string;
  imageAlt: string;
  inputClassName: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onRefresh: () => void;
}

export default function LoginCaptcha({
  code,
  value,
  error,
  disabled = false,
  label,
  placeholder,
  refreshLabel,
  imageAlt,
  inputClassName,
  inputRef,
  onChange,
  onRefresh,
}: LoginCaptchaProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !code) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CANVAS_WIDTH * dpr;
    canvas.height = CANVAS_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dark translucent gradient matching the login panel aesthetic
    const bg = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    bg.addColorStop(0, "#0b1a30");
    bg.addColorStop(0.5, "#112848");
    bg.addColorStop(1, "#0b1e38");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle background interference arcs/lines
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(125, 211, 252, ${0.14 + randomFloat() * 0.14})`;
      ctx.lineWidth = 1 + randomFloat() * 0.8;
      ctx.moveTo(randomFloat() * 40, randomFloat() * CANVAS_HEIGHT);
      ctx.bezierCurveTo(
        CANVAS_WIDTH * 0.3,
        randomFloat() * CANVAS_HEIGHT,
        CANVAS_WIDTH * 0.7,
        randomFloat() * CANVAS_HEIGHT,
        CANVAS_WIDTH - randomFloat() * 25,
        randomFloat() * CANVAS_HEIGHT
      );
      ctx.stroke();
    }

    // Subtle noise dots
    for (let i = 0; i < 36; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.12 + randomFloat() * 0.18})`;
      ctx.beginPath();
      ctx.arc(
        randomFloat() * CANVAS_WIDTH,
        randomFloat() * CANVAS_HEIGHT,
        0.7 + randomFloat() * 1.1,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Render each character with slight rotation and vertical offset
    const palette = ["#ffffff", "#e0f2fe", "#bae6fd", "#f1f5f9"];
    const stepX = (CANVAS_WIDTH - 28) / code.length;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    for (let i = 0; i < code.length; i += 1) {
      const char = code[i];
      const x = 18 + stepX * i + stepX * 0.45 + (randomFloat() - 0.5) * 4;
      const y = CANVAS_HEIGHT / 2 + (randomFloat() - 0.5) * 8;
      const angle = (randomFloat() - 0.5) * 0.34;
      const fontSize = 23 + Math.floor(randomFloat() * 4);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillText(char, 0, 0);
      ctx.restore();
    }
  }, [code]);

  return (
    <div>
      <label
        htmlFor="login-captcha"
        className="mb-1.5 block text-xs font-medium text-white/90 sm:text-sm"
      >
        {label}
      </label>

      <div className="mb-2 flex items-center gap-2.5">
        <div className="relative flex h-[44px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-white/[0.16] bg-navy-950/60 select-none">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            role="img"
            aria-label={imageAlt}
            className="h-[44px] w-full max-w-[220px]"
          />
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={disabled}
          aria-label={refreshLabel}
          title={refreshLabel}
          className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/[0.16] bg-white/[0.08] text-white/80 transition-colors hover:border-sky/60 hover:bg-white/[0.14] hover:text-white disabled:pointer-events-none disabled:opacity-50"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-5 w-5"
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>

      <input
        ref={inputRef}
        id="login-captcha"
        name="captcha"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        maxLength={CAPTCHA_LENGTH}
        dir="ltr"
        required
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\s+/g, "").toUpperCase())}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "login-captcha-error" : undefined}
        className={`${inputClassName} font-mono uppercase tracking-[0.2em]`}
      />

      {error && (
        <p
          id="login-captcha-error"
          role="alert"
          className="mt-1.5 text-sm font-medium text-red-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}
