# CITY DRIVE 3D

A browser based, free roam driving game built with Three.js. The city, vehicle, traffic, road markings, and lighting are generated in code. Three.js is vendored in `vendor/` so the core game does not need a CDN connection.

## Run locally

Requires Node.js 18 or newer.

```sh
npm run dev
```

Open `http://localhost:4173`.

## Controls

- **W / ↑** accelerate, **S / ↓** brake, **A / ←** steer left, **D / →** steer right
- **Space** handbrake, **R** reverse, **C** camera, **H** horn, **Esc** pause
- On touch devices, hold the on-screen pedals and steering buttons.
- To use tilt steering, open Settings and press **Start Tilt Controls**. Motion access must be granted on supported iOS devices. Touch steering remains available as a fallback.
- A collision, leaving the city boundary, or holding the throttle while unable to move for 7 seconds ends the drive and opens Game Over. Restart or return to the main menu from that screen.

## Project modules

- `GameEngine.js` — renderer, scene, frame loop, graphics settings
- `CityEnvironment.js` — procedural city blocks, streets, roundabouts, flyover, traffic, weather, and lighting
- `VehicleController.js` — car model, driving dynamics, collision response, wheels, and lights
- `CameraController.js` — chase, cockpit, and front views
- `MissionSystem.js` / `Progression.js` — mission routes, XP, levels, credits, and saved discoveries
- `HUDController.js` / `TiltController.js` / `AudioManager.js` — dashboard, map, motion input, and synthesized audio
