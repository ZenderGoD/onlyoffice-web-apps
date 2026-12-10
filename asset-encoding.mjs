// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 IMAI Studio Inc.
export function encodingWeights(value = '') {
  const weights = new Map();
  for (const token of value.toLowerCase().split(',')) {
    const [encoding, quality] = token.trim().split(/\s*;\s*q\s*=\s*/);
    const q = quality === undefined ? 1 : Number(quality);
    if (q >= 0 && q <= 1) weights.set(encoding, q);
  }
  return {
    br: weights.get('br') ?? weights.get('*') ?? 0,
    identity: weights.get('identity') ?? (weights.get('*') === 0 ? 0 : 1),
  };
}
