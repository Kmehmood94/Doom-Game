# Doom-Style Arena

A browser-based first-person shooter using a classic raycasting engine (Doom/Wolfenstein-style 2.5D).

## How to play

1. Open `index.html` in a modern browser (Chrome, Firefox, Edge), or run a local server:
   ```bash
   npx serve .
   ```
   Then visit http://localhost:3000

2. Click **ENTER THE ARENA** to lock the mouse and start.

3. **Controls**
   - **WASD** — Move
   - **Mouse** — Look around
   - **Left click** — Shoot

4. Red orbs are enemies; they move toward you and deal damage if they get close. Shoot them for +100 score and +10 ammo. Avoid them to keep your health up.

5. Press **Esc** to release the mouse cursor.

## Files

- `index.html` — Page structure and HUD
- `styles.css` — Layout and Doom-style UI
- `game.js` — Raycasting engine, map, player, enemies, and game loop

No build step required; open the HTML file or serve the folder to play.
