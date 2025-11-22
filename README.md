# Paper.io 2 (Snail Trail Edition)

This project is a modified version of the popular "Paper.io 2" style game, featuring a custom "Snail" skin and enhanced minimap functionality. The game is a web-based implementation using HTML5 Canvas and JavaScript.

## Project Structure & Components

### Core Game Files
*   **`index.html`**: The main entry point of the application. It initializes the game environment, sets up the HTML5 Canvas elements (`view` for the game, `minimap` for the map), and loads all necessary scripts and styles. It also defines the DOM structure for the user interface (menus, scoreboards, etc.).
*   **`js/app-new-gm.js`**: The core game engine. This file contains the compiled and obfuscated logic for the game, including:
    *   Game loop and rendering.
    *   Player movement and physics.
    *   Bot AI and behavior.
    *   Collision detection and territory management.
*   **`js/snail_skin.js`**: A custom extension script developed for this project. It includes:
    *   **Custom Skin Rendering**: Implements the drawing logic for the "Snail" skin, including the shell, spiral, body, and dynamic coloring.
    *   **Minimap Logic**: Handles the rendering of the circular minimap, mapping the game's coordinate system (centered at 0,0 with a range of -1000 to 1000) to the minimap canvas.
    *   **Game Logic Patching**: Contains experimental logic to hook into the game's internal functions (like `kill` or `handleEnemyIntersect`) to implement features like "land stealing".
*   **`js/window.js`**: A utility script that handles window-level operations, specifically exporting APIs to the parent frame (`maeExportApis_`) and logging disclaimers about the single-player nature of the game.
*   **`js/loader.js`**: A standard library loader (Google Charts loader), used to manage external dependencies or specific UI components required by the game.
*   **`js/sdk.js`**: An SDK file, likely used for game monetization, analytics, or external platform integration.

### Styling & Assets
*   **`css/style3.css`**: The primary stylesheet. It controls the visual appearance of the game's UI, including the menu screens, buttons, overlays, and the positioning of the minimap.
*   **`css/fonts.css`**: Defines the custom web fonts used throughout the game interface.
*   **`images/`**: A directory containing image assets such as icons (`icon192.png`) and other graphical elements used in the UI.

### Configuration & Data
*   **`manifest.json`**: The Web App Manifest file. It provides metadata about the application (name, icons, theme color) to allow it to be installed as a Progressive Web App (PWA) on supported devices.
*   **`languages.json`**: A JSON file containing localization strings, enabling the game to support multiple languages (EN, RU, TR, SP, etc.).

### Development Tools
*   **`preview_skin.html`**: A standalone HTML file used for development. It allows for the isolated testing and previewing of the Snail skin rendering logic without needing to load the entire game engine.
*   **`find_string.py`**: A Python utility script. It is used to search for specific code patterns or strings within the obfuscated `js/app-new-gm.js` file, which is useful for reverse engineering and finding hook points for custom logic.

## Key Features
*   **Custom Snail Skin**: A unique, procedurally drawn skin for the player.
*   **Circular Minimap**: A custom-implemented minimap that accurately reflects the player's position within the circular game arena.
*   **Offline/Bot Mode**: The game is designed to run with bot opponents, simulating a multiplayer experience.

## Setup
To run the game, simply serve the root directory using a local web server (e.g., `python3 -m http.server` or VS Code's Live Server extension) and open `index.html` in your browser.
