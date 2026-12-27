# syntax=docker.io/docker/dockerfile:1@sha256:4edf897a3ffa55b89f906fc8cc78afdb3f1834cc9c7083565e611a8a7d5fe99e
# The release log monitor as an hourly ECS task (docs/RUNBOOK.md "Release log
# monitor"). Not root, and its root file system can be read-only: it writes to
# /work alone, a scratch volume for the clone.
#   docker buildx build --platform linux/arm64 -t release-log-monitor scripts/release-log-monitor

FROM --platform=$BUILDPLATFORM docker.io/library/golang:1.26.12-alpine3.24@sha256:f473c015711368d851c672cbbffac9492ca04923772cac4ca142e41a1c18f183 AS build
ARG TARGETOS
ARG TARGETARCH
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download && go mod verify
COPY *.go ./
# The same commit gives the same binary anywhere (CI builds it a second time,
# outside this image, and compares). -c=1: with several threads in one package
# Go 1.26.12's compiler gave another binary in about 1 of 12 builds (measured
# 2026-12-27).
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -buildvcs=false -gcflags=all=-c=1 -ldflags "-s -w -buildid=" -o /release-log-monitor .

FROM docker.io/library/alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
RUN apk add --no-cache ca-certificates-bundle git \
 && mkdir /work && chown 65532:65532 /work
COPY --from=build /release-log-monitor /release-log-monitor
# Declared, so that a volume mounted there has this owner on Fargate too.
VOLUME /work
USER 65532:65532
ENTRYPOINT ["/release-log-monitor", "-host", "aws", "-clone", "-fetch", "-repo", "/work/vettid.org"]
