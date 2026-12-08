import type { NextConfig } from "next";

const config: NextConfig = {
  // Stops `next dev` writing an AGENTS.md; CLAUDE.md is the guide for this repo.
  agentRules: false,
};

export default config;
