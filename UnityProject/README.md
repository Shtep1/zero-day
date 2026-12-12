# ZERO DAY Unity migration (experimental)

Unity editor project scaffold. The working HTML/Three.js version remains unchanged on Render.

1. Install Unity Hub and Unity 6.3 LTS (including Web Build Support) and open this folder as an existing project.
2. Create a 3D scene, camera, directional light, empty GameObject named World, and attach WorldStreaming.
3. Create a camera/pawn object, assign it to the WorldStreaming.player field, and press Play.
4. This prototype requests OSM buildings and displays simple rectangular bounding boxes; exact footprints, Cesium terrain, Overture, physics, multiplayer and gameplay port are not implemented.

Do not treat this as a completed game or a tested Unity build. The Overpass endpoint has rate limits; do not use as a production backend.
