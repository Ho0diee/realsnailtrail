// Minimap globals
var minimapCanvas = null;
var minimapCtx = null;
var ARENA_RADIUS = 2000; // Confirmed in code as 0x7d0 (2000)
// var ARENA_ACTUAL_RADIUS = null; // Removed

// Known game color palette (extracted from game code)
var GAME_PALETTE = [
    '#8dbdff', '#e4dcf1', '#f77f00', '#1a936f', '#8f974a', '#524b24', 
    '#3b5998', '#2a4d69', '#4b86b4', '#64a1f4', '#c68642', '#f1c27d', 
    '#ffdbac', '#a7adba', '#c6dabf', '#68b0ab', '#4b692f', '#8a6f30', 
    '#fe4a49', '#ed6a5a', '#ff3377', '#b23a48', '#fcb9b2'
];

function getMinimap() {
    if (!minimapCtx) {
        minimapCanvas = document.getElementById("minimap");
        if (minimapCanvas) minimapCtx = minimapCanvas.getContext("2d");
    }
    return minimapCtx;
}

// Helper: Map game coordinates to minimap coordinates
function mapCoord(x, y, arenaRadius) {
    var mapW = minimapCanvas.width;
    var mapH = minimapCanvas.height;
    var centerX = mapW / 2;
    var centerY = mapH / 2;
    var radius = mapW / 2;
    
    // ARENA_RADIUS is the full size (2000), coordinates from -1000 to 1000, center at 0,0
    var size = ARENA_RADIUS;
    var halfSize = size / 2;
    var centerGameX = 0;
    var centerGameY = 0;
    
    // Normalize coordinates to -1 to 1 range centered at (0,0)
    var nx_game = (x - centerGameX) / halfSize;
    var ny_game = (y - centerGameY) / halfSize;
    
    // Rotate 90 degrees clockwise to match user feedback
    // Game Top (0, -1) -> Minimap Right (1, 0)
    var nx = -ny_game;
    var ny = nx_game;
    
    // Map to minimap (center + normalized * radius)
    var mx = centerX + (nx * radius);
    var my = centerY + (ny * radius);
    
    return { x: mx, y: my };
}

// Helper: Generate color from string (for fallback)
function stringToColor(str) {
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    var c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + "00000".substring(0, 6 - c.length) + c;
}

// Helper: Recursively find a color string in an object
function findColorRecursive(obj, depth, maxDepth, usePalette) {
    if (depth > maxDepth) return null;
    if (!obj || typeof obj !== 'object') return null;

    // 0. Check priority keys first
    var priorityKeys = ['color', 'main', 'base', 'fill', 'stroke', 'hex', 'pathColor', 'landColor', 'baseColor'];
    for (var i = 0; i < priorityKeys.length; i++) {
        var key = priorityKeys[i];
        try {
            var val = obj[key];
            if (typeof val === 'string') {
                if (usePalette) {
                    if (GAME_PALETTE.includes(val.toLowerCase()) || GAME_PALETTE.includes(val)) return val;
                } else {
                    if (val.match(/^#[0-9A-Fa-f]{6}/) || val.startsWith('rgb') || val.startsWith('hsl')) {
                        return val;
                    }
                }
            } else if (typeof val === 'object' && val && val.main) {
                 if (typeof val.main === 'string') {
                    if (usePalette) {
                        if (GAME_PALETTE.includes(val.main.toLowerCase()) || GAME_PALETTE.includes(val.main)) return val.main;
                    } else {
                        return val.main;
                    }
                 }
            }
        } catch (e) {}
    }

    // 1. Scan all properties
    for (var key in obj) {
        if (key === 'parent' || key === 'owner' || key === 'game' || key === 'layer') continue;
        
        try {
            var val = obj[key];
            if (typeof val === 'string') {
                if (usePalette) {
                    if (GAME_PALETTE.includes(val.toLowerCase()) || GAME_PALETTE.includes(val)) return val;
                } else {
                    if (val.match(/^#[0-9A-Fa-f]{6}/) || val.startsWith('rgb') || val.startsWith('hsl')) {
                        return val;
                    }
                }
            }
        } catch (e) {}
    }

    // 2. Recurse
    for (var key in obj) {
        if (key === 'parent' || key === 'owner' || key === 'game' || key === 'layer') continue;
        try {
            var val = obj[key];
            if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
                var c = findColorRecursive(val, depth + 1, maxDepth, usePalette);
                if (c) return c;
            }
        } catch (e) {}
    }
    return null;
}

// Hook clearRect to clear minimap
var originalClearRect = CanvasRenderingContext2D.prototype.clearRect;
CanvasRenderingContext2D.prototype.clearRect = function(x, y, w, h) {
    originalClearRect.apply(this, arguments);

    // Check if this is the main game canvas
    if (this.canvas.id === "view") {
        var ctx = getMinimap();
        if (ctx) {
            ctx.clearRect(0, 0, minimapCanvas.width, minimapCanvas.height);

            // Draw circular background (world boundary)
            var centerX = minimapCanvas.width / 2;
            var centerY = minimapCanvas.height / 2;
            var radius = minimapCanvas.width / 2;
            
            ctx.save();
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            ctx.clip();
            
            // Semi-transparent background
            ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
            ctx.fillRect(0, 0, minimapCanvas.width, minimapCanvas.height);
            
            ctx.restore();
            
            // Draw world border circle
            ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius - 1, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
};

var hasLoggedOwner = false;
var hasPatchedGame = false;
var cachedLandProp = null;
var drawCallCount = 0;

window.drawPlayerBody = function(ctx, p, owner) {
    drawCallCount++;
    if (drawCallCount % 300 === 0) {
        // console.log("drawPlayerBody alive. Owner:", owner);
    }

    // --- GAME LOGIC PATCHING ---
    if (owner) {
        // 1. Identify Land Property (if not yet found)
        if (!cachedLandProp) {
             var candidates = [];
             for (var key in owner) {
                 try {
                     var val = owner[key];
                     // Check for standard Array
                     if (Array.isArray(val) && val.length > 0) {
                         // Check for point objects {x,y}
                         if (val[0] && (typeof val[0].x === 'number' || typeof val[0][0] === 'number')) {
                             candidates.push({key: key, len: val.length, type: 'array'});
                         }
                     } 
                     // Check for custom array-like objects (some obfuscators do this)
                     else if (val && typeof val === 'object' && typeof val.length === 'number' && val.length > 0) {
                         if (val[0] && (typeof val[0].x === 'number')) {
                             candidates.push({key: key, len: val.length, type: 'object'});
                         }
                     }
                 } catch(e) {}
             }
             
             // Sort by length (Territory is usually larger than trail)
             candidates.sort(function(a,b){ return b.len - a.len; });
             
             if (candidates.length > 0) {
                 // Prefer 'polygon' first
                 for(var i=0; i<candidates.length; i++) {
                     var k = candidates[i].key.toLowerCase();
                     if (k === 'polygon') {
                         cachedLandProp = candidates[i].key;
                         break;
                     }
                 }
                 // Then look for 'land' or 'poly' or 'points'
                 if (!cachedLandProp) {
                     for(var i=0; i<candidates.length; i++) {
                         var k = candidates[i].key.toLowerCase();
                         if (k.match(/land|poly|own|point/)) {
                             cachedLandProp = candidates[i].key;
                             break;
                         }
                     }
                 }
                 // If no name match, take the largest array that looks like points
                 if (!cachedLandProp) cachedLandProp = candidates[0].key;
                 console.log("Land property identified:", cachedLandProp, "Type:", typeof owner[cachedLandProp], "Length:", owner[cachedLandProp] ? owner[cachedLandProp].length : 0, "Candidates:", candidates.map(function(c){ return c.key + ":" + c.len; }));
             }
             
             // If still not found, manually check for object properties
             if (!cachedLandProp) {
                 if (owner.polygon) {
                     console.log("Found owner.polygon object. Properties:", Object.keys(owner.polygon));
                 }
                 if (owner.polyline) {
                     console.log("Found owner.polyline object. Properties:", Object.keys(owner.polyline));
                 }
             }
        }

        // 2. Patch Game Logic (Kill Function)
        if (!hasPatchedGame && cachedLandProp) {
            try {
                var proto = Object.getPrototypeOf(owner);
                var targetObj = proto || owner;
                
                // Try to find 'kill' function
                var patchName = "kill";
                // Check if handleEnemyIntersect exists
                if (!targetObj[patchName] && targetObj.handleEnemyIntersect) patchName = "handleEnemyIntersect";
                
                // If we can't find it by name, look for the function signature?
                // No, that's too hard.
                
                if (targetObj[patchName]) {
                    console.log("Patching " + patchName + "...");
                    var original = targetObj[patchName];
                    
                    targetObj[patchName] = function(arg1, arg2) {
                        // Determine victim based on function name
                        var victim = null;
                        if (patchName === "kill") victim = arg1;
                        else if (patchName === "handleEnemyIntersect") victim = arg1; // arg1 is enemy

                        // Steal Land Logic
                        // Handle nested properties like polygon.points
                        var stolen = null;
                        if (victim) {
                            if (cachedLandProp.includes('.')) {
                                var parts = cachedLandProp.split('.');
                                var ref = victim;
                                for(var p=0; p<parts.length; p++) {
                                    if (ref) ref = ref[parts[p]];
                                }
                                stolen = ref;
                            } else {
                                stolen = victim[cachedLandProp];
                            }
                        }

                        if (stolen) {
                            // Handle array-like
                            var stolenList = [];
                            if (Array.isArray(stolen)) stolenList = stolen;
                            else if (stolen && stolen.length) {
                                for(var k=0; k<stolen.length; k++) stolenList.push(stolen[k]);
                            }

                            // Target array
                            var myLand = null;
                            if (cachedLandProp.includes('.')) {
                                var parts = cachedLandProp.split('.');
                                var ref = this;
                                for(var p=0; p<parts.length; p++) {
                                    if (ref) ref = ref[parts[p]];
                                }
                                myLand = ref;
                            } else {
                                myLand = this[cachedLandProp];
                            }

                            if (stolenList.length > 0 && myLand) {
                                console.log("Stealing " + stolenList.length + " land cells!");
                                // Clone and push
                                for (var i=0; i<stolenList.length; i++) {
                                    var pt = stolenList[i];
                                    var newPt = {x: pt.x, y: pt.y};
                                    if (myLand.push) {
                                        myLand.push(newPt);
                                    }
                                }
                            }
                        }
                        return original.apply(this, arguments);
                    };
                    hasPatchedGame = true;
                }
            } catch(e) { console.error("Patch failed:", e); }
        }
    }
    // --- END PATCHING ---

    if (!hasLoggedOwner && owner) {
        hasLoggedOwner = true;
        // console.log("Owner Object:", owner);
    }

    try {
        ctx.save();
        // Fix orientation: Flip 180 from previous (which was 90), so 270 (or -90).
        ctx.rotate(Math.PI * 1.5);
        // Scale down to 1/4 size
        ctx.scale(0.25, 0.25);


        var x = 0;
        var y = 0;
        var angle = 0;

        // Try to find color
        var mainColor = "#e74c3c";
        var strokeColor = "#c0392b";
        var colorSource = null;

        // Strategy A: Check for explicit palette color in owner
        colorSource = findColorRecursive(owner, 0, 2, true);

        // Strategy B: Check for explicit palette color in skin props
        if (!colorSource) colorSource = findColorRecursive(p, 0, 2, true);

        // Strategy C: Check for ANY color in owner
        if (!colorSource) colorSource = findColorRecursive(owner, 0, 2, false);

        // Strategy D: Check for ANY color in skin props
        if (!colorSource) colorSource = findColorRecursive(p, 0, 2, false);

        if (colorSource) {
            mainColor = colorSource;
            strokeColor = colorSource; 
        } else {
            // Fallback: Map ID/Name to Game Palette
            var idVal = (owner && owner.id) ? owner.id : (p && p.name ? p.name : null);
            
            if (idVal !== null) {
                // Try to map ID to palette
                var numId = parseInt(idVal);
                if (!isNaN(numId)) {
                    mainColor = GAME_PALETTE[numId % GAME_PALETTE.length];
                } else {
                    // String ID -> Hash -> Palette
                    var hash = 0;
                    var str = String(idVal);
                    for (var i = 0; i < str.length; i++) {
                        hash = str.charCodeAt(i) + ((hash << 5) - hash);
                    }
                    mainColor = GAME_PALETTE[Math.abs(hash) % GAME_PALETTE.length];
                }
            } else {
                 mainColor = "#FF0000"; // Absolute fallback
            }
            strokeColor = mainColor;
        }

        // Mock p structure for the drawing function
        var player = {
            x: x,
            y: y,
            angle: angle,
            color: {
                main: mainColor,
                stroke: strokeColor
            },
            rank: (owner && owner.rank) || (p && p.rank) || 0,
            name: (owner && owner.name) || (p && p.name) || ""
        };

        var PLAYER_RADIUS = 20;

        // --- Drawing Snail Skin ---
        // Shadow
        ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
        ctx.shadowBlur = 15;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 3;

        // Tail
        ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
        ctx.beginPath();
        ctx.moveTo(-PLAYER_RADIUS, PLAYER_RADIUS * 0.4);
        ctx.quadraticCurveTo(-PLAYER_RADIUS * 1.7, PLAYER_RADIUS * 0.25, -PLAYER_RADIUS * 1.9, 0);
        ctx.quadraticCurveTo(-PLAYER_RADIUS * 1.7, -PLAYER_RADIUS * 0.25, -PLAYER_RADIUS, -PLAYER_RADIUS * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = player.color.stroke;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Shell
        ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = player.color.main;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(-PLAYER_RADIUS, -PLAYER_RADIUS, PLAYER_RADIUS * 2, PLAYER_RADIUS * 2, 5);
        } else {
            ctx.rect(-PLAYER_RADIUS, -PLAYER_RADIUS, PLAYER_RADIUS * 2, PLAYER_RADIUS * 2);
        }
        ctx.fill();

        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.lineWidth = 3;
        ctx.strokeStyle = player.color.stroke;
        ctx.stroke();

        // Spiral
        ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER_RADIUS * 0.6, 0, Math.PI * 1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER_RADIUS * 0.3, 0, Math.PI * 1.8);
        ctx.stroke();

        // Body
        ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
        ctx.beginPath();
        ctx.ellipse(PLAYER_RADIUS * 0.7, 0, PLAYER_RADIUS * 0.6, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = player.color.stroke;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Eyes
        ctx.strokeStyle = "rgba(100, 80, 80, 0.8)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(PLAYER_RADIUS * 0.7, -PLAYER_RADIUS * 0.2);
        ctx.lineTo(PLAYER_RADIUS * 1.1, -PLAYER_RADIUS * 0.5);
        ctx.moveTo(PLAYER_RADIUS * 0.7, PLAYER_RADIUS * 0.2);
        ctx.lineTo(PLAYER_RADIUS * 1.1, PLAYER_RADIUS * 0.5);
        ctx.stroke();

        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.arc(PLAYER_RADIUS * 1.1, -PLAYER_RADIUS * 0.5, 2, 0, Math.PI * 2);
        ctx.arc(PLAYER_RADIUS * 1.1, PLAYER_RADIUS * 0.5, 2, 0, Math.PI * 2);
        ctx.fill();

        // Crown
        if (player.rank === 1) {
            ctx.save();
            ctx.translate(0, -PLAYER_RADIUS * 1.5);
            ctx.fillStyle = "#fbbf24";
            ctx.strokeStyle = "#b45309";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-10, 0);
            ctx.lineTo(-10, -10);
            ctx.lineTo(-5, -5);
            ctx.lineTo(0, -15);
            ctx.lineTo(5, -5);
            ctx.lineTo(10, -10);
            ctx.lineTo(10, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // --- Minimap Logic ---
        var mCtx = getMinimap();
        if (mCtx && owner) {
            var px = owner.x;
            var py = owner.y;

            if (px === undefined && owner.position) {
                px = owner.position.x;
                py = owner.position.y;
            }

            if (px !== undefined && py !== undefined) {
                console.log("Player coords: x=" + px + ", y=" + py);
                var mc = mapCoord(px, py, ARENA_RADIUS);
                var mx = mc.x;
                var my = mc.y;
                console.log("Minimap coords: mx=" + mx + ", my=" + my);

                // Identify "Me"
                var isMe = false;
                if (owner.isPlayer) isMe = true;
                if (owner.user) isMe = true; 

                // Draw Territory (if identified)
                var land = null;
                if (cachedLandProp) {
                    if (cachedLandProp.includes('.')) {
                        var parts = cachedLandProp.split('.');
                        var ref = owner;
                        for(var p=0; p<parts.length; p++) {
                            if (ref) ref = ref[parts[p]];
                        }
                        land = ref;
                    } else {
                        land = owner[cachedLandProp];
                    }
                }

                if (land) {
                    // Handle array-like
                    var points = [];
                    if (Array.isArray(land)) points = land;
                    else if (land.length) {
                        for(var k=0; k<land.length; k++) points.push(land[k]);
                    }

                    if (points.length > 0) {
                        mCtx.beginPath();
                        var start = mapCoord(points[0].x, points[0].y, ARENA_RADIUS);
                        mCtx.moveTo(start.x, start.y);
                        for (var i = 1; i < points.length; i++) {
                            var pt = points[i];
                            var pm = mapCoord(pt.x, pt.y, ARENA_RADIUS);
                            mCtx.lineTo(pm.x, pm.y);
                        }
                        mCtx.closePath();
                        mCtx.fillStyle = mainColor;
                        mCtx.globalAlpha = 0.4;
                        mCtx.fill();
                        mCtx.globalAlpha = 1.0;
                    }
                }

                mCtx.beginPath();
                if (isMe) {
                    // Draw Me: White circle with black border
                    mCtx.fillStyle = "#FFFFFF";
                    mCtx.arc(mx, my, 5, 0, Math.PI * 2);
                    mCtx.fill();
                    mCtx.lineWidth = 2;
                    mCtx.strokeStyle = "#000000";
                    mCtx.stroke();
                } else {
                    // Draw Others: Colored dot
                    mCtx.fillStyle = mainColor;
                    mCtx.arc(mx, my, 3, 0, Math.PI * 2);
                    mCtx.fill();
                }
            }
        }

    } catch (e) {
        console.error("Error drawing snail:", e);
    } finally {
        ctx.restore();
    }
}
