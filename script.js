/* ==========================================================================
   DOM ELEMENTS & SYSTEM STATE
   ========================================================================== */
const themeToggle = document.getElementById("themeToggle");
const audioToggle = document.getElementById("audioToggle");
const canvas = document.getElementById("particleCanvas");
const ctx = canvas.getContext("2d");

const contentWindow = document.getElementById("contentWindow");
const boards = document.querySelectorAll(".board");
const panels = document.querySelectorAll(".panel");

const contactForm = document.getElementById("contactForm");
const formFeedback = document.getElementById("formFeedback");
const toastContainer = document.getElementById("toastContainer");
const downloadResume = document.getElementById("downloadResume");

let isNight = false;
let audioEnabled = false;

// Mouse coordinates for particle interaction
let mouse = { x: null, y: null, radius: 150 };

window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

window.addEventListener("mouseleave", () => {
    mouse.x = null;
    mouse.y = null;
});

/* ==========================================================================
   WEB AUDIO SYNTHESIS SYSTEM (No external dependencies, 100% reliable)
   ========================================================================== */
let audioCtx = null;
let masterGain = null;
let windBufferSource = null;
let windFilter = null;
let ambientInterval = null;

/**
 * Initializes the synthesis graph upon first user click (Autoplay policy friendly)
 */
function initAudio() {
    if (audioCtx) return;

    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContextClass();

        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(0.04, audioCtx.currentTime); // Soft background level
        masterGain.connect(audioCtx.destination);

        setupWindSynth();
        startAmbianceScheduling();
    } catch (e) {
        console.error("Web Audio API synthesis failed to start:", e);
    }
}

/**
 * Creates dynamic gusting wind noise
 */
function setupWindSynth() {
    if (!audioCtx) return;

    // Generate white noise buffer
    const sampleRate = audioCtx.sampleRate;
    const bufferSize = sampleRate * 2; // 2 seconds of noise
    const buffer = audioCtx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    windBufferSource = audioCtx.createBufferSource();
    windBufferSource.buffer = buffer;
    windBufferSource.loop = true;

    // Lowpass filter for deep wind whistle
    windFilter = audioCtx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.setValueAtTime(280, audioCtx.currentTime);
    windFilter.Q.setValueAtTime(1.5, audioCtx.currentTime);

    // Slow oscillator for wind gust modulation
    const gustModulator = audioCtx.createOscillator();
    gustModulator.type = "triangle";
    gustModulator.frequency.setValueAtTime(0.06, audioCtx.currentTime); // ~16s gusts

    const gustGain = audioCtx.createGain();
    gustGain.gain.setValueAtTime(140, audioCtx.currentTime); // swing 140Hz up/down

    gustModulator.connect(gustGain);
    gustGain.connect(windFilter.frequency);

    windBufferSource.connect(windFilter);
    windFilter.connect(masterGain);

    gustModulator.start();
    windBufferSource.start();
}

/**
 * Synthesizes a wood knock/creak click sound
 */
function playWoodClickSound() {
    if (!audioEnabled) return;
    initAudio();
    if (audioCtx.state === "suspended") audioCtx.resume();

    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const thudGain = audioCtx.createGain();

        osc.type = "triangle";
        // Decays quickly from low-mid to deep bass frequency
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);

        thudGain.gain.setValueAtTime(0.35, now);
        thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(thudGain);
        thudGain.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.14);
    } catch (e) {
        console.warn("Wood thud click synth failed:", e);
    }
}

/**
 * Synthesizes a delicate success bell/wind-chime sound
 */
function playSuccessBell() {
    if (!audioEnabled) return;
    initAudio();
    if (audioCtx.state === "suspended") audioCtx.resume();

    try {
        const now = audioCtx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5 - E5 - G5 - C6 arpeggio

        notes.forEach((freq, i) => {
            const osc = audioCtx.createOscillator();
            const bellGain = audioCtx.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + i * 0.08);

            bellGain.gain.setValueAtTime(0, now + i * 0.08);
            bellGain.gain.linearRampToValueAtTime(0.12, now + i * 0.08 + 0.01);
            bellGain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.6);

            osc.connect(bellGain);
            bellGain.connect(masterGain);

            osc.start(now + i * 0.08);
            osc.stop(now + i * 0.08 + 0.7);
        });
    } catch (e) {
        console.warn("Bell chime synth failed:", e);
    }
}

/**
 * Synthesizes a bird chirp (day mode forest ambiance)
 */
function playSyntheticBirdChirp() {
    if (!audioEnabled || isNight || !audioCtx) return;

    try {
        const now = audioCtx.currentTime;
        const chirpCount = Math.floor(Math.random() * 2) + 2; // 2-3 chirps sequence
        let timeOffset = 0;

        for (let i = 0; i < chirpCount; i++) {
            const osc = audioCtx.createOscillator();
            const chirpGain = audioCtx.createGain();

            osc.type = "sine";
            const startFreq = 2800 + Math.random() * 1200;
            const endFreq = startFreq + 1500;

            osc.frequency.setValueAtTime(startFreq, now + timeOffset);
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + timeOffset + 0.05);

            chirpGain.gain.setValueAtTime(0, now + timeOffset);
            chirpGain.gain.linearRampToValueAtTime(0.15, now + timeOffset + 0.01);
            chirpGain.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.05);

            osc.connect(chirpGain);
            chirpGain.connect(masterGain);

            osc.start(now + timeOffset);
            osc.stop(now + timeOffset + 0.06);

            timeOffset += 0.1;
        }
    } catch (e) {
        console.warn("Bird chirp synth failed:", e);
    }
}

/**
 * Synthesizes a periodic cricket chirp trill (night mode ambiance)
 */
function playSyntheticCricketTrill() {
    if (!audioEnabled || !isNight || !audioCtx) return;

    try {
        const now = audioCtx.currentTime;
        const pulseCount = 6;
        let timeOffset = 0;

        for (let i = 0; i < pulseCount; i++) {
            const osc = audioCtx.createOscillator();
            const cricketGain = audioCtx.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(4800 + Math.random() * 150, now + timeOffset);

            cricketGain.gain.setValueAtTime(0, now + timeOffset);
            cricketGain.gain.linearRampToValueAtTime(0.08, now + timeOffset + 0.01);
            cricketGain.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.03);

            osc.connect(cricketGain);
            cricketGain.connect(masterGain);

            osc.start(now + timeOffset);
            osc.stop(now + timeOffset + 0.04);

            timeOffset += 0.05;
        }
    } catch (e) {
        console.warn("Cricket trill synth failed:", e);
    }
}

/**
 * Starts periodic ambiance playback loop
 */
function startAmbianceScheduling() {
    if (ambientInterval) clearInterval(ambientInterval);

    ambientInterval = setInterval(() => {
        if (!audioEnabled) return;

        // Random chance to trigger respective forest sound
        if (Math.random() < 0.4) {
            if (isNight) {
                playSyntheticCricketTrill();
            } else {
                playSyntheticBirdChirp();
            }
        }
    }, 2000);
}

// Set up event listener for Audio toggle button
audioToggle.addEventListener("click", () => {
    audioEnabled = !audioEnabled;

    if (audioEnabled) {
        initAudio();
        if (audioCtx && audioCtx.state === "suspended") {
            audioCtx.resume();
        }
        audioToggle.classList.add("active");
        audioToggle.querySelector(".icon").textContent = "🔊";
        audioToggle.querySelector(".label").textContent = "Ambiance On";
        showToast("Forest ambiance generated.");
        playWoodClickSound();
    } else {
        audioToggle.classList.remove("active");
        audioToggle.querySelector(".icon").textContent = "🔇";
        audioToggle.querySelector(".label").textContent = "Ambiance Off";
        showToast("Forest ambiance muted.");
    }
});

/* ==========================================================================
   HIGH-PERFORMANCE CANVAS PARTICLE SYSTEM
   ========================================================================== */
let particlesArray = [];



/**
 * Represents a Falling Leaf during the day (falls occasionally with delays)
 */
class Leaf {
    constructor() {
        this.fadeAlpha = 1;
        this.isFadingOut = false;
        this.isFadingIn = false;
        this.reset(true);
    }

    reset(initiallyOnScreen = false) {
        this.x = Math.random() * canvas.width;
        this.y = initiallyOnScreen ? Math.random() * canvas.height : -20;
        this.size = Math.random() * 12 + 8;
        this.speedY = Math.random() * 1.2 + 0.8;
        this.speedX = Math.random() * 0.8 - 0.4;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = Math.random() * 0.02 - 0.01;
        this.swaySpeed = Math.random() * 0.02 + 0.01;
        this.swayOffset = Math.random() * Math.PI;

        // Dynamic leaf color palettes (greens, golds, orange tints)
        const types = [
            "rgba(143, 188, 143, 0.7)",  // Dark green
            "rgba(46, 139, 87, 0.65)",   // Sea green
            "rgba(218, 165, 32, 0.7)",   // Gold
            "rgba(205, 133, 63, 0.65)"   // Peru orange-brown
        ];
        this.color = types[Math.floor(Math.random() * types.length)];
        this.opacity = Math.random() * 0.5 + 0.4;

        // Delay before starting to fall
        this.delay = initiallyOnScreen ? 0 : Math.floor(Math.random() * 120);
    }

    update() {
        if (this.delay > 0) {
            this.delay--;
            return;
        }
        this.y += this.speedY;
        this.x += this.speedX + Math.sin(this.y * this.swaySpeed + this.swayOffset) * 0.5;
        this.rotation += this.rotationSpeed;

        if (this.y > canvas.height + 20 || this.x < -20 || this.x > canvas.width + 20) {
            this.reset(false);
        }
    }

    draw() {
        if (this.delay > 0) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.fillStyle = this.color;

        // Render stylized bezier curved leaf outline
        ctx.beginPath();
        ctx.moveTo(0, -this.size);
        ctx.quadraticCurveTo(this.size * 0.5, 0, 0, this.size);
        ctx.quadraticCurveTo(-this.size * 0.5, 0, 0, -this.size);
        ctx.closePath();
        ctx.fill();

        // Center spine vein
        ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -this.size);
        ctx.lineTo(0, this.size);
        ctx.stroke();

        ctx.restore();
    }
}

/**
 * Represents a Bird flying across the screen during the day
 */
class Bird {
    constructor() {
        this.fadeAlpha = 1;
        this.isFadingOut = false;
        this.isFadingIn = false;
        this.reset(true);
    }

    reset(initiallyOnScreen = false) {
        this.size = Math.random() * 6 + 10;
        this.speedX = Math.random() * 1.5 + 1.2;
        this.flapSpeed = Math.random() * 0.08 + 0.12;
        this.flap = Math.random() * Math.PI * 2;

        // Spawn off-screen left, or randomly on screen if initiallyOnScreen
        this.x = initiallyOnScreen ? Math.random() * canvas.width : -50;
        this.y = Math.random() * (canvas.height * 0.4) + 50; // Fly in the upper 40% of screen

        this.waveSpeed = Math.random() * 0.02 + 0.01;
        this.waveOffset = Math.random() * Math.PI;

        this.delay = initiallyOnScreen ? 0 : Math.floor(Math.random() * 150 + 50);
    }

    update() {
        if (this.delay > 0) {
            this.delay--;
            return;
        }
        this.x += this.speedX;
        this.y += Math.sin(this.x * this.waveSpeed + this.waveOffset) * 0.4;
        this.flap += this.flapSpeed;

        if (this.x > canvas.width + 50) {
            this.reset(false);
        }
    }

    draw() {
        if (this.delay > 0) return;
        ctx.save();
        ctx.translate(this.x, this.y);

        ctx.strokeStyle = "rgba(20, 35, 20, 0.65)";
        ctx.lineWidth = 1.8;

        // Flap motion
        let wingY = Math.sin(this.flap) * (this.size * 0.5);

        ctx.beginPath();
        // Left Wing
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-this.size * 0.5, -this.size * 0.4 + wingY, -this.size, wingY);
        // Right Wing
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(this.size * 0.5, -this.size * 0.4 + wingY, this.size, wingY);

        ctx.stroke();
        ctx.restore();
    }
}

/**
 * Represents a Glowing Firefly during the night
 */
class Firefly {
    constructor() {
        this.fadeAlpha = 1;
        this.isFadingOut = false;
        this.isFadingIn = false;
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 4 + 2;
        this.speedX = Math.random() * 0.6 - 0.3;
        this.speedY = Math.random() * 0.6 - 0.3;
        this.angle = Math.random() * Math.PI * 2;
        this.angleSpeed = Math.random() * 0.05 - 0.025;

        // Glow pulse variables
        this.opacity = Math.random() * 0.4 + 0.3;
        this.pulseSpeed = Math.random() * 0.03 + 0.01;
        this.pulseDir = Math.random() > 0.5 ? 1 : -1;
    }

    update() {
        this.angle += this.angleSpeed;
        this.x += this.speedX + Math.sin(this.angle) * 0.2;
        this.y += this.speedY + Math.cos(this.angle) * 0.2;

        // Pulse opacity
        this.opacity += this.pulseSpeed * this.pulseDir;
        if (this.opacity >= 0.85) {
            this.opacity = 0.85;
            this.pulseDir = -1;
        } else if (this.opacity <= 0.15) {
            this.opacity = 0.15;
            this.pulseDir = 1;
        }

        // Mouse avoidance check
        if (mouse.x !== null && mouse.y !== null) {
            const dx = mouse.x - this.x;
            const dy = mouse.y - this.y;
            const distance = Math.hypot(dx, dy);

            if (distance < mouse.radius) {
                // Drift away from cursor path
                const force = (mouse.radius - distance) / mouse.radius;
                const forceX = (dx / distance) * force * 1.5;
                const forceY = (dy / distance) * force * 1.5;
                this.x -= forceX;
                this.y -= forceY;
            }
        }

        // Wrap boundaries
        if (this.x < -10) this.x = canvas.width + 10;
        else if (this.x > canvas.width + 10) this.x = -10;

        if (this.y < -10) this.y = canvas.height + 10;
        else if (this.y > canvas.height + 10) this.y = -10;
    }

    draw() {
        ctx.save();

        // Radial gradient glow styling
        const gradient = ctx.createRadialGradient(
            this.x, this.y, 0,
            this.x, this.y, this.size * 3.5
        );
        gradient.addColorStop(0, `rgba(255, 220, 80, ${this.opacity})`);
        gradient.addColorStop(0.3, `rgba(255, 200, 50, ${this.opacity * 0.4})`);
        gradient.addColorStop(1, "rgba(255, 200, 50, 0)");

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 3.5, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }
}

/**
 * Represents a Twinkling Star at night (stays in place, pulses/glows)
 */
class Star {
    constructor() {
        this.fadeAlpha = 1;
        this.isFadingOut = false;
        this.isFadingIn = false;
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * (canvas.height * 0.6); // Stars in upper 60%
        this.size = Math.random() * 1.2 + 0.6;

        this.opacity = Math.random() * 0.5 + 0.2;
        this.twinkleSpeed = Math.random() * 0.015 + 0.008;
        this.twinkleDir = Math.random() > 0.5 ? 1 : -1;
    }

    update() {
        this.opacity += this.twinkleSpeed * this.twinkleDir;
        if (this.opacity >= 0.9) {
            this.opacity = 0.9;
            this.twinkleDir = -1;
        } else if (this.opacity <= 0.1) {
            this.opacity = 0.1;
            this.twinkleDir = 1;
        }
    }

    draw() {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;

        // Draw standard small twinkling star cross glow
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();

        // Draw subtle star flare when glowing bright
        if (this.opacity > 0.7) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${(this.opacity - 0.7) * 2})`;
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(this.x - 3, this.y);
            ctx.lineTo(this.x + 3, this.y);
            ctx.moveTo(this.x, this.y - 3);
            ctx.lineTo(this.x, this.y + 3);
            ctx.stroke();
        }

        ctx.restore();
    }
}

/**
 * Represents a Butterfly flying erratically at night
 */
class Butterfly {
    constructor() {
        this.fadeAlpha = 1;
        this.isFadingOut = false;
        this.isFadingIn = false;
        this.reset(true);
    }

    reset(initiallyOnScreen = false) {
        this.x = initiallyOnScreen ? Math.random() * canvas.width : -30;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 4 + 5;
        this.speedX = Math.random() * 0.8 + 0.6;
        this.speedY = Math.random() * 0.8 - 0.4;

        this.flap = Math.random() * Math.PI * 2;
        this.flapSpeed = Math.random() * 0.15 + 0.25;
        this.angle = Math.random() * 0.4 - 0.2;

        // Erratic flight path variables
        this.waveTimer = Math.random() * 100;

        // Neon colors that stand out in night mode
        const neonColors = ["#4ade80", "#06b6d4", "#a78bfa", "#f472b6", "#fbbf24"];
        this.color = neonColors[Math.floor(Math.random() * neonColors.length)];

        this.delay = initiallyOnScreen ? 0 : Math.floor(Math.random() * 500);
    }

    update() {
        if (this.delay > 0) {
            this.delay--;
            return;
        }

        this.waveTimer += 0.05;
        // Erratic zig-zag / flutter motion
        this.x += this.speedX + Math.sin(this.waveTimer) * 0.4;
        this.y += this.speedY + Math.cos(this.waveTimer * 1.5) * 0.6;
        this.flap += this.flapSpeed;

        if (this.x > canvas.width + 30 || this.y < -30 || this.y > canvas.height + 30) {
            this.reset(false);
        }
    }

    draw() {
        if (this.delay > 0) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // Flap scales wing width horizontally to simulate 3D flapping
        let flapScale = Math.abs(Math.sin(this.flap));

        // Neon Wing glow
        ctx.shadowBlur = 8;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;

        // Draw Left Wing (double ellipses)
        ctx.beginPath();
        ctx.ellipse(-this.size * 0.6 * flapScale, -this.size * 0.3, this.size * 0.6 * flapScale, this.size * 0.4, -0.2, 0, Math.PI * 2);
        ctx.ellipse(-this.size * 0.5 * flapScale, this.size * 0.3, this.size * 0.4 * flapScale, this.size * 0.3, 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Draw Right Wing
        ctx.beginPath();
        ctx.ellipse(this.size * 0.6 * flapScale, -this.size * 0.3, this.size * 0.6 * flapScale, this.size * 0.4, 0.2, 0, Math.PI * 2);
        ctx.ellipse(this.size * 0.5 * flapScale, this.size * 0.3, this.size * 0.4 * flapScale, this.size * 0.3, -0.2, 0, Math.PI * 2);
        ctx.fill();

        // Butterfly Body
        ctx.fillStyle = "rgba(20, 20, 20, 0.9)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.2, this.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}



/**
 * Represents a Blinking Owl sitting on a left tree branch
 */
class Owl {
    constructor(x, y, direction = 1, isNightTheme = true) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.isNightTheme = isNightTheme;
        this.blinkTimer = 0;
        this.isBlinking = false;
        this.headTurn = 0;
        this.headTurnTimer = 0;
        this.fadeAlpha = 1;
        this.isFadingOut = false;
        this.isFadingIn = false;
    }

    update() {
        this.blinkTimer++;
        if (this.isBlinking) {
            if (this.blinkTimer > 12) {
                this.isBlinking = false;
                this.blinkTimer = 0;
            }
        } else {
            // Blink every 3-6 seconds
            if (this.blinkTimer > Math.random() * 200 + 180) {
                this.isBlinking = true;
                this.blinkTimer = 0;
            }
        }

        this.headTurnTimer++;
        if (this.headTurnTimer > 300) {
            // Look slightly left or right occasionally
            this.headTurn = Math.random() > 0.5 ? (Math.random() * 3 - 1.5) : 0;
            this.headTurnTimer = 0;
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(this.direction, 1); // Face towards center of screen

        let bodyColor = this.isNightTheme ? "#1e293b" : "#e5e7eb"; // light silver-grey in day
        let chestColor = this.isNightTheme ? "#475569" : "#ffffff"; // clean white chest
        let faceColor = this.isNightTheme ? "#334155" : "#f3f4f6"; // soft face disk
        let wingColor = this.isNightTheme ? "#0f172a" : "#9ca3af"; // darker grey wings

        // Body silhouette (Majestic large size)
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 24, 0, 0, Math.PI * 2); // Body
        ctx.fill();

        // Chest patch
        ctx.fillStyle = chestColor;
        ctx.beginPath();
        ctx.ellipse(0, 5, 11.5, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // Left & Right Wings (folded)
        ctx.fillStyle = wingColor;
        ctx.beginPath();
        ctx.ellipse(-15.5, 1, 5, 17, 0.1, 0, Math.PI * 2);
        ctx.ellipse(15.5, 1, 5, 17, -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Head (rotates slightly)
        ctx.save();
        ctx.translate(0, -20);
        ctx.rotate(this.headTurn * Math.PI / 180);

        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14.5, 12, 0, 0, Math.PI * 2); // Head
        ctx.fill();

        // Ears/Tufts
        ctx.beginPath();
        ctx.moveTo(-10.5, -9); ctx.lineTo(-8, -15); ctx.lineTo(-4, -12);
        ctx.moveTo(10.5, -9); ctx.lineTo(8, -15); ctx.lineTo(4, -12);
        ctx.fill();

        // Face plates (behind eyes)
        ctx.fillStyle = faceColor;
        ctx.beginPath();
        ctx.arc(-5.5, -1.5, 4.5, 0, Math.PI * 2);
        ctx.arc(5.5, -1.5, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        if (this.isBlinking) {
            ctx.strokeStyle = this.isNightTheme ? "#ffeb3b" : "#1e293b";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-8, -1.5); ctx.lineTo(-3, -1.5);
            ctx.moveTo(3, -1.5); ctx.lineTo(8, -1.5);
            ctx.stroke();
        } else {
            // Glowing round eyes at night, soft yellow/orange in day
            ctx.fillStyle = this.isNightTheme ? "#ffeb3b" : "#ffb000";
            ctx.beginPath();
            ctx.arc(-5.5, -1.5, 3.2, 0, Math.PI * 2);
            ctx.arc(5.5, -1.5, 3.2, 0, Math.PI * 2);
            ctx.fill();

            // Pupils
            ctx.fillStyle = "#000";
            ctx.beginPath();
            ctx.arc(-5.5, -1.5, 1.2, 0, Math.PI * 2);
            ctx.arc(5.5, -1.5, 1.2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Beak (orange triangle)
        ctx.fillStyle = "#ff9800";
        ctx.beginPath();
        ctx.moveTo(-1.5, 2);
        ctx.lineTo(1.5, 2);
        ctx.lineTo(0, 5.5);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
        ctx.restore();
    }
}

/**
 * Feeds initial layout particle array sets
 */
function initParticles() {
    particlesArray = [];
    if (isNight) {
        // Night mode particles: stars, fireflies, butterflies, and owls
        for (let i = 0; i < 25; i++) {
            particlesArray.push(new Star());
        }
        for (let i = 0; i < 20; i++) {
            particlesArray.push(new Firefly());
        }
        for (let i = 0; i < 5; i++) {
            particlesArray.push(new Butterfly());
        }
        // Add 2 Owls sitting on left and right tree branches (only in Night mode)
        particlesArray.push(new Owl(canvas.width * 0.12, canvas.height * 0.22, 1));
        particlesArray.push(new Owl(canvas.width * 0.88, canvas.height * 0.22, -1));
    } else {
        // Day mode particles: delayed leaves, birds
        for (let i = 0; i < 24; i++) {
            particlesArray.push(new Leaf());
        }
        for (let i = 0; i < 6; i++) {
            particlesArray.push(new Bird());
        }
    }
}
// Set initial canvas dimension bounds
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    // Re-initialize particles to distribute them over the new dimensions
    initParticles();
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

/**
 * Endless loop updates & draws particles on canvas
 */
function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Loop backwards so we can safely splice elements during fade-out
    for (let i = particlesArray.length - 1; i >= 0; i--) {
        const p = particlesArray[i];
        p.update();

        // Handle fading
        if (p.isFadingOut) {
            p.fadeAlpha -= 0.015; // smooth fade-out over ~1s
            if (p.fadeAlpha <= 0) {
                particlesArray.splice(i, 1);
                continue;
            }
        } else if (p.isFadingIn) {
            p.fadeAlpha += 0.015; // smooth fade-in over ~1s
            if (p.fadeAlpha >= 1) {
                p.fadeAlpha = 1;
                p.isFadingIn = false;
            }
        }

        ctx.save();
        ctx.globalAlpha = p.fadeAlpha;
        p.draw();
        ctx.restore();
    }

    requestAnimationFrame(animateParticles);
}
animateParticles();

/**
 * Fades out current particles and seeds new array during theme transitions
 */
function handleThemeParticleTransition() {
    // 1. Set all active particles to fade out
    particlesArray.forEach(p => {
        p.isFadingOut = true;
        p.isFadingIn = false;
    });

    // 2. Spawn new particles starting at fadeAlpha = 0
    const newParticles = [];
    if (isNight) {
        // Night mode particles: stars, fireflies, butterflies, and owls
        for (let i = 0; i < 25; i++) {
            const p = new Star();
            p.fadeAlpha = 0;
            p.isFadingIn = true;
            newParticles.push(p);
        }
        for (let i = 0; i < 20; i++) {
            const p = new Firefly();
            p.fadeAlpha = 0;
            p.isFadingIn = true;
            newParticles.push(p);
        }
        for (let i = 0; i < 5; i++) {
            const p = new Butterfly();
            p.fadeAlpha = 0;
            p.isFadingIn = true;
            newParticles.push(p);
        }
        // Add 2 Owls sitting on left and right tree branches (only in Night mode)
        const owlLeft = new Owl(canvas.width * 0.12, canvas.height * 0.22, 1, true);
        owlLeft.fadeAlpha = 0;
        owlLeft.isFadingIn = true;
        newParticles.push(owlLeft);

        const owlRight = new Owl(canvas.width * 0.88, canvas.height * 0.22, -1, true);
        owlRight.fadeAlpha = 0;
        owlRight.isFadingIn = true;
        newParticles.push(owlRight);
    } else {
        // Day mode particles: delayed leaves, birds
        for (let i = 0; i < 24; i++) {
            const p = new Leaf();
            p.fadeAlpha = 0;
            p.isFadingIn = true;
            newParticles.push(p);
        }
        for (let i = 0; i < 6; i++) {
            const p = new Bird();
            p.fadeAlpha = 0;
            p.isFadingIn = true;
            newParticles.push(p);
        }
    }

    // Combine them
    particlesArray = particlesArray.concat(newParticles);
}

/* ==========================================================================
   NAVIGATION ROUTING SYSTEM (Swaps central panels directly)
   ========================================================================= */

const panelOrder = ["home", "about", "skills", "project", "resume", "contact"];
let currentPanelIndex = 0;
let scrollCooldown = false;
let wasAtBottom = false;
let wasAtTop = false;
let bottomReachedTime = 0;
let topReachedTime = 0;

/**
 * Core panel router (globally accessible)
 * @param {string} panelId - The target panel suffix name (e.g. 'home', 'about', 'skills')
 */
function openPanel(panelId) {
    wasAtBottom = false;
    wasAtTop = false;
    bottomReachedTime = 0;
    topReachedTime = 0;
    const targetPanel = document.getElementById(`panel-${panelId}`);
    if (!targetPanel) return;

    playWoodClickSound();

    // Synchronize current index when boards are clicked
    const targetIndex = panelOrder.indexOf(panelId);
    if (targetIndex !== -1) {
        currentPanelIndex = targetIndex;
    }

    // Outgoing panel transition triggers (fade/slide out upwards)
    const currentActive = document.querySelector(".panel.active");
    if (currentActive && currentActive !== targetPanel) {
        currentActive.classList.remove("active");
        currentActive.classList.add("leaving");

        // Remove the leaving class after animation concludes
        setTimeout(() => {
            currentActive.classList.remove("leaving");
        }, 500);
    }

    // Select the correct board
    const clickedBoard = document.querySelector(`.board[data-panel="${panelId}"]`);

    // Remove active styles from other boards/panels
    boards.forEach(b => b.classList.remove("selected"));

    // Activate the new board and panel
    if (clickedBoard) {
        clickedBoard.classList.add("selected");
    }
    targetPanel.classList.add("active");

    // Scroll the panel body back to the top
    const panelBody = targetPanel.querySelector(".panel-body");
    if (panelBody) {
        panelBody.scrollTop = 0;
    }
}

// Setup navigation event handles on boards
boards.forEach(board => {
    board.addEventListener("click", () => {
        const panelId = board.getAttribute("data-panel");
        openPanel(panelId);
    });
});

/**
 * Logic swaps panel if scroll is at top/bottom boundary
 */
function handleScrollTransition(deltaY, isWheel = true) {
    if (scrollCooldown) return;

    const activePanel = document.querySelector(".panel.active");
    if (!activePanel) return;

    const panelBody = activePanel.querySelector(".panel-body");

    if (panelBody) {
        const isScrollable = panelBody.scrollHeight > panelBody.clientHeight;
        if (isScrollable) {
            if (deltaY > 0) {
                // Scroll down: check if already at bottom (with 10px buffer for subpixel zoom scales)
                const isAtBottom = panelBody.scrollHeight - panelBody.scrollTop <= panelBody.clientHeight + 10;
                if (isAtBottom) {
                    if (isWheel) {
                        if (!wasAtBottom) {
                            wasAtBottom = true;
                            bottomReachedTime = Date.now();
                            return; // Lock first event to prevent immediate skip
                        }
                        if (Date.now() - bottomReachedTime > 350) { // Enforce 350ms delay
                            wasAtBottom = false;
                            if (currentPanelIndex < panelOrder.length - 1) {
                                currentPanelIndex++;
                                openPanel(panelOrder[currentPanelIndex]);
                                triggerScrollCooldown();
                            }
                        }
                    } else {
                        // Touch swipe: transition immediately
                        if (currentPanelIndex < panelOrder.length - 1) {
                            currentPanelIndex++;
                            openPanel(panelOrder[currentPanelIndex]);
                            triggerScrollCooldown();
                        }
                    }
                } else {
                    wasAtBottom = false;
                }
            } else if (deltaY < 0) {
                // Scroll up: check if already at top
                const isAtTop = panelBody.scrollTop <= 6;
                if (isAtTop) {
                    if (isWheel) {
                        if (!wasAtTop) {
                            wasAtTop = true;
                            topReachedTime = Date.now();
                            return; // Lock first event to prevent immediate skip
                        }
                        if (Date.now() - topReachedTime > 350) { // Enforce 350ms delay
                            wasAtTop = false;
                            if (currentPanelIndex > 0) {
                                currentPanelIndex--;
                                openPanel(panelOrder[currentPanelIndex]);
                                triggerScrollCooldown();
                            }
                        }
                    } else {
                        // Touch swipe: transition immediately
                        if (currentPanelIndex > 0) {
                            currentPanelIndex--;
                            openPanel(panelOrder[currentPanelIndex]);
                            triggerScrollCooldown();
                        }
                    }
                } else {
                    wasAtTop = false;
                }
            }
        } else {
            // Not scrollable - transition immediately
            if (deltaY > 0) {
                if (currentPanelIndex < panelOrder.length - 1) {
                    currentPanelIndex++;
                    openPanel(panelOrder[currentPanelIndex]);
                    triggerScrollCooldown();
                }
            } else if (deltaY < 0) {
                if (currentPanelIndex > 0) {
                    currentPanelIndex--;
                    openPanel(panelOrder[currentPanelIndex]);
                    triggerScrollCooldown();
                }
            }
        }
    } else {
        // No panel body - transition immediately
        if (deltaY > 0) {
            if (currentPanelIndex < panelOrder.length - 1) {
                currentPanelIndex++;
                openPanel(panelOrder[currentPanelIndex]);
                triggerScrollCooldown();
            }
        } else if (deltaY < 0) {
            if (currentPanelIndex > 0) {
                currentPanelIndex--;
                openPanel(panelOrder[currentPanelIndex]);
                triggerScrollCooldown();
            }
        }
    }
}

function triggerScrollCooldown() {
    scrollCooldown = true;
    setTimeout(() => {
        scrollCooldown = false;
    }, 800); // 800ms lock
}

// Register scroll wheel events
window.addEventListener("wheel", (e) => {
    handleScrollTransition(e.deltaY, true);
}, { passive: true });

// Register touch swipe events for mobile devices
let touchStartY = 0;
window.addEventListener("touchstart", (e) => {
    touchStartY = e.touches[0].clientY;
}, { passive: true });

window.addEventListener("touchend", (e) => {
    const touchEndY = e.changedTouches[0].clientY;
    const diffY = touchStartY - touchEndY; // positive: swipe up (scroll down)

    if (Math.abs(diffY) > 55) { // 55px threshold
        handleScrollTransition(diffY, false);
    }
}, { passive: true });

// Expose openPanel function globally so it can be called from buttons (Home CTA)
window.openPanel = openPanel;

/* ==========================================================================
   DAY / NIGHT STATE CONTROLLER
   ========================================================================== */
themeToggle.addEventListener("click", () => {
    isNight = !isNight;
    playWoodClickSound();

    if (isNight) {
        document.body.classList.add("night");
        themeToggle.innerHTML = "☀️";
        themeToggle.setAttribute("aria-label", "Toggle Day Mode");
        showToast("Midnight settles over the grove.");
    } else {
        document.body.classList.remove("night");
        themeToggle.innerHTML = "🌙";
        themeToggle.setAttribute("aria-label", "Toggle Night Mode");
        showToast("Sunlight pierces through the foliage.");
    }

    handleThemeParticleTransition();
});

/* ==========================================================================
   FORM CONTROLS & DOWNLOAD UTILITIES
   ========================================================================== */

/**
 * Form Submission simulator (globally accessible)
 */
function handleContactSubmit(event) {
    event.preventDefault();
    playWoodClickSound();

    const submitBtn = contactForm.querySelector(".submit-btn");
    const originalText = submitBtn.textContent;

    // Disable inputs and toggle simulated processing indicator
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending Bird... ✉️";
    formFeedback.className = "form-feedback hidden";

    setTimeout(() => {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;

        // Synthesis chime
        playSuccessBell();

        // Show feed success container
        formFeedback.textContent = "Message sent successfully! Sujal's carrier pigeon has taken flight.";
        formFeedback.className = "form-feedback success";

        contactForm.reset();
        showToast("Letter dispatched.");

        // Fade feedback out after a while
        setTimeout(() => {
            formFeedback.className = "form-feedback hidden";
        }, 5000);
    }, 1500);
}
window.handleContactSubmit = handleContactSubmit;

// Mock Resume click logger
downloadResume.addEventListener("click", (e) => {
    playWoodClickSound();
    showToast("Opening Resume Scroll...");

    setTimeout(() => {
        playSuccessBell();
        showToast("Scroll fetched successfully.");
    }, 800);
});

/* ==========================================================================
   TOAST SYSTEM NOTIFICATIONS
   ========================================================================== */
function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;

    toastContainer.appendChild(toast);

    // Auto purge toast after anim concludes
    setTimeout(() => {
        toast.remove();
    }, 3400);
}