import type { NextConfig } from "next"
import { PHASE_PRODUCTION_BUILD } from "next/constants"

// fallow-ignore-next-line unused-export -- Next.js loads this configuration by convention.
export default function config(phase: string): NextConfig {
  return {
    output: "export",
    // Keep the development cache separate from the Docker export.
    distDir: phase === PHASE_PRODUCTION_BUILD ? "dist" : ".next",
    devIndicators: false,
    agentRules: false,
    experimental: { agentUpgrade: false },
  }
}
