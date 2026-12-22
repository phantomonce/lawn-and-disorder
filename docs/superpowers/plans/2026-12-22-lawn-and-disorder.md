# Lawn & Disorder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Installable camera FPS web app, per the approved design.
**Architecture:** Static ES modules, no build step. Pure logic (rules, targeting) is separate from browser code and tested with node.
**Tech Stack:** HTML/CSS/JS, MediaPipe tasks-vision (vendored), PeerJS, Firebase, node:test, Playwright.
**Spec:** docs/superpowers/specs/2026-12-22-camera-fps-design.md

## Global Constraints
R0 only. GitHub Pages under a sub-path, so all URLs are relative. Android + iPhone. Numbers come from src/config.js, copied from the spec. Camera pictures never leave the phone.

## Review Focus
- Camera or motion permission refused: a clear message, not a black screen.
- Portrait-locked phone held sideways: HUD rotated, detection still upright.
- App switched or screen locked: timers do not jump; camera resumes.
- Fire held or tapped during reload / while down: no shot, no ammo lost.
- First load on slow data: loading state until the detector is ready.

## Stages (each published for a phone test)
1. Solo: config, rules (tested), targeting (tested), camera, detector, viewmodel, HUD, sound, install files.
2. Connections: interface join/send/onMessage/leave; PeerJS, Firebase, offline QR; rooms and lobby.
3. Colour scan, teams, free-for-all, teammate heal, results.
4. Co-op drones, armour pickups (floating and QR card).
Stages 2-4 get their task detail when the stage before has been tested on a phone.

## Stage 1 interfaces
- rules.js: createPlayer(now), tryFire(p,now)->bool, startReload(p,now), startMedkit(p,now), applyDamage(p,amount,now), heal(p,amount), addArmor(p,amount), tick(p,now,dt)
- targeting.js: cropRect(videoW,videoH,zoom)->{x,y,size}; isHit(boxes,size)->box|null, boxes {x,y,w,h} in crop pixels
- detector.js: createDetector()->{detect(video,portrait,time)->{boxes,size}}
