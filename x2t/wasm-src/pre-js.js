// Runs before the emscripten runtime starts (linked with --pre-js).
// The browser worker calls Module.ccall('main1', ...) itself, once per conversion, with files in the in-memory file
// system; so do not run main() at start-up and do not shut the runtime down when a call returns.
// Copyright (c) 2026 IMAI Studio Inc. SPDX-License-Identifier: AGPL-3.0-only
Module.noInitialRun = true;
Module.noExitRuntime = true;
