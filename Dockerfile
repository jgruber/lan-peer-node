# syntax=docker/dockerfile:1.6
#
# Containerized manual-test client for lan-peer-node. Serves the
# signaling relay + a tiny two-tab test page so you can open a board
# and a player against the same room and watch the WebRTC data
# channel come up.
#
#   docker run --rm -p 4100:4100 ghcr.io/jgruber/lan-peer-node:latest
#
# This image is NOT a game — it's intended for interactive
# verification of the signaling + browser JS.

FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY browser ./browser
COPY server ./server
COPY test-client ./test-client

ENV PORT=4100
EXPOSE 4100
USER node
CMD ["node", "test-client/server.js"]
