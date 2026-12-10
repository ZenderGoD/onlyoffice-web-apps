# SPDX-License-Identifier: AGPL-3.0-only
# Copyright (c) 2026 IMAI Studio Inc.
# TUNED variant of ../Dockerfile (the baseline is not changed). Same pinned toolchain, same sources, same patches; the only
# differences are the two build arguments below and the two overlay scripts (tuned/overlay/), see tuned/README.md.
# Reproducible build of ONLYOFFICE x2t (document converter) to WebAssembly.
# Our own recipe: see README.md. Source: ONLYOFFICE/core tag v9.4.0.129 (the pinned editor build).
# Stage `base` = pinned toolchain. Later stages are added as each part is proven on the build machine.

# Ubuntu 22.04, pinned by digest (resolved 10 Dec 2026 with `docker pull ubuntu:22.04`).
FROM ubuntu:22.04@sha256:b000e69a50ff940390233025e7a337fb8469b509e2334fa4d018ac30f3e18cdb AS base
SHELL ["/bin/bash", "-euxo", "pipefail", "-c"]
ENV DEBIAN_FRONTEND=noninteractive LANG=C.UTF-8 LC_ALL=C.UTF-8 TZ=UTC SOURCE_DATE_EPOCH=1764547200

# Packages: Ubuntu's own archive. (A dated snapshot, https://snapshot.ubuntu.com/ubuntu/<timestamp>, would pin them
# exactly, but on 10 Dec 2026 it served about 40 bytes/s from our build machine, so it is not used. The exact versions
# that were installed are written to /apt-versions.txt and copied to the build output: that is the record.)
# The bare image has no CA bundle, which only matters for https downloads later (emsdk, git); nothing from it is built in.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      autoconf automake build-essential brotli ca-certificates cmake curl git libtool lbzip2 \
      patch pkg-config python-is-python3 python3 qt6-base-dev unzip wget xz-utils zip \
 && rm -rf /var/lib/apt/lists/* \
 && dpkg-query -W -f='${Package}=${Version}\n' | sort > /apt-versions.txt

# Emscripten SDK 4.0.11 (emsdk tag 4.0.11 = d49219d03a41cd12f95a33ba84273c20d41fd350).
ARG EMSDK_COMMIT="d49219d03a41cd12f95a33ba84273c20d41fd350"
ARG EMSDK_VERSION=4.0.11
RUN git clone https://github.com/emscripten-core/emsdk.git /emsdk \
 && git -C /emsdk checkout "$EMSDK_COMMIT" \
 && /emsdk/emsdk install "$EMSDK_VERSION" \
 && /emsdk/emsdk activate "$EMSDK_VERSION"
ENV EMSDK=/emsdk PATH=/emsdk:/emsdk/upstream/emscripten:/emsdk/node/current/bin:$PATH
# qmake only writes Makefiles; the compiler is overridden to emcc/em++ in tools/embuild.sh.
RUN ln -s "$(command -v qmake6)" /usr/local/bin/qmake \
 && emcc --version | head -1 > /emcc-version.txt && cat /emcc-version.txt

# ---------------------------------------------------------------------------------------------------------
# Sources and our changes. build_tools is only used for its small fetch scripts (third-party libraries).
FROM base AS build
ARG JOBS=8
# X2T_LTO=1: compile everything with -flto and link with LTO.  X2T_DROP='<regex>': leave these static libraries out of the link.
ARG X2T_LTO=0
ARG X2T_DROP=
ENV REPO=/repo JOBS=${JOBS} OUT=/out X2T_LTO=${X2T_LTO} X2T_DROP=${X2T_DROP}
COPY tools /repo/tools
# the two scripts below replace the baseline's embuild.sh and link-x2t.sh (same files plus the two switches above)
COPY tuned/overlay /repo/tools
COPY wasm-src /repo/wasm-src
COPY PATCHES /repo/PATCHES
RUN /repo/tools/fetch-sources.sh /work
RUN /repo/tools/apply-patches.sh /work/core
WORKDIR /work/core
# One long step: the log is kept (gzip) next to the output; on failure its last 200 lines are printed.
RUN mkdir -p /out \
 && printf 'X2T_LTO=%s\nX2T_DROP=%s\n' "$X2T_LTO" "$X2T_DROP" > /out/TUNE.txt \
 && ( /repo/tools/build-all.sh > /tmp/build.log 2>&1 || { tail -n 200 /tmp/build.log; exit 1; } ) \
 && gzip -9n -c /tmp/build.log > /out/BUILD-LOG.txt.gz \
 && grep -E '^########|^skip|^== |ports:INFO|boost archive|built lib|openssl .* commit|error:' /tmp/build.log > /out/BUILD-LOG-summary.txt || true

FROM scratch AS output
COPY --from=build /out/ /
