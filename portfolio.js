/* ==========================================================================
   DOM ELEMENTS & SYSTEM STATE
   ========================================================================== */
const navbar = document.getElementById("navbar");
const navMenu = document.getElementById("navMenu");
const hamburger = document.getElementById("hamburger");
const navLinks = document.querySelectorAll(".nav-link");
const themeToggle = document.getElementById("themeToggle");
const typewriterElement = document.getElementById("typewriter");

// Form elements
const contactForm = document.getElementById("contactForm");
const contactSubmitBtn = document.getElementById("contactSubmitBtn");
const feedbackAlert = document.getElementById("feedbackAlert");
const toastContainer = document.getElementById("toastContainer");

// Resume button
// (Selected via class download-resume-btn in event listeners)

// System state parameters
let currentTheme = localStorage.getItem("portfolio-theme") || "dark";
let mouse = { x: null, y: null, radius: 120 };

/* ==========================================================================
   WEB AUDIO API SYNTHESIZER
   ========================================================================== */
let audioCtx = null;
let masterGain = null;

function initAudio() {
    if (audioCtx) return;
    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContextClass();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(0.04, audioCtx.currentTime); // Soft volume
        masterGain.connect(audioCtx.destination);
    } catch (e) {
        console.warn("Web Audio API is not supported on this browser.");
    }
}

function playSuccessChime() {
    initAudio();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    try {
        const now = audioCtx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // Arpeggio C5 - E5 - G5 - C6

        notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);

            gainNode.gain.setValueAtTime(0, now + idx * 0.08);
            gainNode.gain.linearRampToValueAtTime(0.08, now + idx * 0.08 + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.5);

            osc.connect(gainNode);
            gainNode.connect(masterGain);

            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.6);
        });
    } catch (err) {
        console.warn("Chime synth failed:", err);
    }
}

function playClickSound() {
    initAudio();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.exponentialRampToValueAtTime(35, now + 0.08);

        gainNode.gain.setValueAtTime(0.12, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        osc.connect(gainNode);
        gainNode.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.1);
    } catch (err) {
        console.warn("Click synth failed:", err);
    }
}

/* ==========================================================================
   THEME TOGGLING CONTROL
   ========================================================================== */
function applyTheme(theme) {
    if (theme === "light") {
        document.body.classList.remove("dark-theme");
        document.body.classList.add("light-theme");
    } else {
        document.body.classList.remove("light-theme");
        document.body.classList.add("dark-theme");
    }
    localStorage.setItem("portfolio-theme", theme);
}

// Initial theme application
applyTheme(currentTheme);

themeToggle.addEventListener("click", () => {
    playClickSound();
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    applyTheme(currentTheme);
    showToast(currentTheme === "dark" ? "Dark theme active." : "Light theme active.");
});

/* ==========================================================================
   MOBILE HAMBURGER MENU DRAWER
   ========================================================================== */
hamburger.addEventListener("click", () => {
    playClickSound();
    hamburger.classList.toggle("active");
    navMenu.classList.toggle("active");
});

navLinks.forEach(link => {
    link.addEventListener("click", () => {
        hamburger.classList.remove("active");
        navMenu.classList.remove("active");
    });
});

/* ==========================================================================
   SUBTLE CANVAS TECH BACKGROUND (Connected nodes mesh)
   ========================================================================== */
const canvas = document.getElementById("techCanvas");
const ctx = canvas.getContext("2d");

let nodesArray = [];
const densityLimit = 120;

window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

window.addEventListener("mouseleave", () => {
    mouse.x = null;
    mouse.y = null;
});

class TechNode {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 1.5 + 0.8;
        this.speedX = Math.random() * 0.3 - 0.15;
        this.speedY = Math.random() * 0.3 - 0.15;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        // Wrap boundaries
        if (this.x < 0) this.x = canvas.width;
        if (this.x > canvas.width) this.x = 0;
        if (this.y < 0) this.y = canvas.height;
        if (this.y > canvas.height) this.y = 0;

        // Mouse displacement
        if (mouse.x !== null && mouse.y !== null) {
            const dx = mouse.x - this.x;
            const dy = mouse.y - this.y;
            const dist = Math.hypot(dx, dy);

            if (dist < mouse.radius) {
                const force = (mouse.radius - dist) / mouse.radius;
                const dirX = dx / dist;
                const dirY = dy / dist;

                this.x -= dirX * force * 1.3;
                this.y -= dirY * force * 1.3;
            }
        }
    }

    draw() {
        ctx.fillStyle = currentTheme === "dark" ? "rgba(6, 182, 212, 0.4)" : "rgba(2, 132, 199, 0.25)";
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function initCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    nodesArray = [];

    const nodesCount = Math.floor((canvas.width * canvas.height) / (densityLimit * densityLimit));
    for (let i = 0; i < Math.min(nodesCount, 120); i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        nodesArray.push(new TechNode(x, y));
    }
}

function connectNodes() {
    const maxLinkDist = 120;
    const maxLinkDistSq = maxLinkDist * maxLinkDist;
    for (let i = 0; i < nodesArray.length; i++) {
        for (let j = i + 1; j < nodesArray.length; j++) {
            const dx = nodesArray[i].x - nodesArray[j].x;
            const dy = nodesArray[i].y - nodesArray[j].y;
            const distSq = dx * dx + dy * dy;

            if (distSq < maxLinkDistSq) {
                const dist = Math.sqrt(distSq);
                const lineAlpha = (maxLinkDist - dist) / maxLinkDist * 0.08;
                ctx.strokeStyle = currentTheme === "dark" 
                    ? `rgba(6, 182, 212, ${lineAlpha})` 
                    : `rgba(2, 132, 199, ${lineAlpha * 0.6})`;
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.moveTo(nodesArray[i].x, nodesArray[i].y);
                ctx.lineTo(nodesArray[j].x, nodesArray[j].y);
                ctx.stroke();
            }
        }
    }
}

function animateCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    nodesArray.forEach(node => {
        node.update();
        node.draw();
    });
    
    connectNodes();
    requestAnimationFrame(animateCanvas);
}

initCanvas();
animateCanvas();
window.addEventListener("resize", initCanvas);

/* ==========================================================================
   DEVELOPER TYPEWRITER HERO SUBTITLE
   ========================================================================== */
const devRoles = [
    "Full-Stack Developer",
    "Flutter Mobile Specialist",
    "Creative Programmer",
    "Problem Solver"
];

let roleIdx = 0;
let charIdx = 0;
let isDeleting = false;
let typingDelay = 110;

function runTypewriter() {
    const activeText = devRoles[roleIdx];
    
    if (isDeleting) {
        typewriterElement.textContent = activeText.substring(0, charIdx - 1);
        charIdx--;
        typingDelay = 55;
    } else {
        typewriterElement.textContent = activeText.substring(0, charIdx + 1);
        charIdx++;
        typingDelay = 110;
    }

    if (!isDeleting && charIdx === activeText.length) {
        isDeleting = true;
        typingDelay = 2200; // Pause at end of text
    } else if (isDeleting && charIdx === 0) {
        isDeleting = false;
        roleIdx = (roleIdx + 1) % devRoles.length;
        typingDelay = 350; // Pause before typing new word
    }

    setTimeout(runTypewriter, typingDelay);
}

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(runTypewriter, 1000);
});

/* ==========================================================================
   SCROLL SPY NAVBAR HIGH-LIGHTS
   ========================================================================== */
const sections = document.querySelectorAll("section");

window.addEventListener("scroll", () => {
    // 1. Shifting navbar shrink class on scroll
    if (window.scrollY > 50) {
        navbar.classList.add("scrolled");
    } else {
        navbar.classList.remove("scrolled");
    }

    // 2. Section spy highlights
    let currentScroll = window.scrollY + 220;

    sections.forEach(sec => {
        const top = sec.offsetTop;
        const height = sec.offsetHeight;
        const secId = sec.getAttribute("id");

        if (currentScroll >= top && currentScroll < top + height) {
            navLinks.forEach(link => {
                link.classList.remove("active");
                if (link.getAttribute("data-section") === secId) {
                    link.classList.add("active");
                }
            });
        }
    });
});

/* ==========================================================================
   INTERSECTION OBSERVER FOR SKILLS FILL ANIMATION
   ========================================================================== */
const skillsSection = document.querySelector(".skills-section");

if (skillsSection) {
    const skillsObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                skillsSection.classList.add("animated");
                skillsObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });

    skillsObserver.observe(skillsSection);
}

/* ==========================================================================
   FORM SUBMISSION ENGINE & VALIDATIONS (No Subject)
   ========================================================================== */
function isEmailPattern(email) {
    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return pattern.test(String(email).toLowerCase());
}

function handleFormSubmit(event) {
    event.preventDefault();
    playClickSound();

    const nameInput = document.getElementById("contactName");
    const emailInput = document.getElementById("contactEmail");
    const messageInput = document.getElementById("contactMessage");

    let isFormValid = true;

    // Validate Name
    if (nameInput.value.trim() === "") {
        nameInput.parentElement.classList.add("invalid");
        isFormValid = false;
    } else {
        nameInput.parentElement.classList.remove("invalid");
    }

    // Validate Email
    if (!isEmailPattern(emailInput.value.trim())) {
        emailInput.parentElement.classList.add("invalid");
        isFormValid = false;
    } else {
        emailInput.parentElement.classList.remove("invalid");
    }

    // Validate Message
    if (messageInput.value.trim() === "") {
        messageInput.parentElement.classList.add("invalid");
        isFormValid = false;
    } else {
        messageInput.parentElement.classList.remove("invalid");
    }

    if (!isFormValid) {
        showToast("Please fix the validation errors in the form.");
        return;
    }

    // Toggle button loader states
    const btnSpan = contactSubmitBtn.querySelector("span");
    const spinnerElement = contactSubmitBtn.querySelector(".spinner");

    contactSubmitBtn.disabled = true;
    btnSpan.textContent = "Dispatched...";
    spinnerElement.classList.remove("hidden");
    feedbackAlert.className = "feedback-alert hidden";

    setTimeout(() => {
        contactSubmitBtn.disabled = false;
        btnSpan.textContent = "Send Message";
        spinnerElement.classList.add("hidden");

        playSuccessChime();

        feedbackAlert.textContent = "Message sent successfully! Sujal's carrier pigeon has taken flight.";
        feedbackAlert.className = "feedback-alert success";

        contactForm.reset();
        showToast("Letter dispatched.");

        setTimeout(() => {
            feedbackAlert.className = "feedback-alert hidden";
        }, 5000);
    }, 1500);
}
window.handleFormSubmit = handleFormSubmit;

// Live clear of invalid error styles on typing
const formFields = contactForm.querySelectorAll("input, textarea");
formFields.forEach(field => {
    field.addEventListener("input", () => {
        field.parentElement.classList.remove("invalid");
    });
});

/* ==========================================================================
   RESUME EVENT TRACKING
   ========================================================================== */
const resumeBtns = document.querySelectorAll(".download-resume-btn");
resumeBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        playClickSound();
        showToast("Opening Resume Scroll...");
        setTimeout(() => {
            playSuccessChime();
            showToast("Scroll fetched successfully.");
        }, 850);
    });
});

/* ==========================================================================
   TOAST NOTIFICATION INJECTOR
   ========================================================================== */
function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3100);
}
