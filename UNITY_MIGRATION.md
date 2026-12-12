# ZERO DAY migration plan

- Keep the original browser implementation in the repository as a reference and playable fallback.
- New Unity project lives in UnityProject/; migrate mechanics from engine.js/logistics.js into C# incrementally.
- Use Unity URP and Web build, with a standalone Windows build as the primary performance target.
- The first component loads OSM building locations. It is a prototype only and not yet validated in Unity Editor.
- For world-scale terrain and geospatial tiles, evaluate Cesium for Unity separately; its Web builds require platform-specific validation.
- Preserve third-party MIT code license and attribution in vendor/open-world/LICENSE.
