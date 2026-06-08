// Slide Navigation
const slides = document.querySelectorAll('.slide');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const currentSlideNum = document.getElementById('current-slide-num');
const totalSlidesNum = document.getElementById('total-slides-num');
const navControls = document.getElementById('nav-controls');

// Set total slide count dynamically
if (totalSlidesNum) totalSlidesNum.textContent = slides.length;

let activeSlideIndex = 0;

function showSlide(index) {
    slides[activeSlideIndex].classList.remove('active');
    activeSlideIndex = (index + slides.length) % slides.length;
    slides[activeSlideIndex].classList.add('active');
    currentSlideNum.textContent = activeSlideIndex + 1;

    // Folie 5 (Index 4) = Kernspaltungs-Simulation
    if (activeSlideIndex === 4) {
        initFissionSim();
    } else {
        stopFissionSim();
    }

    // Folie 7 (Index 6) = Kettenreaktions-Simulation
    if (activeSlideIndex === 6) {
        initChainSim();
    } else {
        stopChainSim();
    }

    // Bei Folienwechsel Nav kurz einblenden
    showNav();
}

btnPrev.addEventListener('click', () => showSlide(activeSlideIndex - 1));
btnNext.addEventListener('click', () => showSlide(activeSlideIndex + 1));

document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'Space' || e.key === 'PageDown') {
        showSlide(activeSlideIndex + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        showSlide(activeSlideIndex - 1);
    } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
    }
});

// ==========================================
// TOUCH / SWIPE SUPPORT (iPad)
// ==========================================
let touchStartX = 0;
let touchStartY = 0;

document.addEventListener('touchstart', (e) => {
    // Wenn das Event auf einem interaktiven Element startet, ignorieren wir Swipe
    if (e.target.closest('button, input, canvas, .sim-container, .nav-controls')) {
        touchStartX = 0;
        touchStartY = 0;
        return;
    }
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    showNav();
}, { passive: true });

document.addEventListener('touchend', (e) => {
    if (touchStartX === 0 && touchStartY === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    // Nur horizontale Swipes mit mindestens 50px Bewegung
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
        if (dx < 0) {
            showSlide(activeSlideIndex + 1); // Swipe links = nächste Folie
        } else {
            showSlide(activeSlideIndex - 1); // Swipe rechts = vorherige Folie
        }
    }
}, { passive: true });

// ==========================================
// NAV AUTO-HIDE
// ==========================================
let navHideTimer = null;

// Nav startet sofort versteckt
navControls.classList.add('hidden');

function showNav() {
    navControls.classList.remove('hidden');
    clearTimeout(navHideTimer);
    navHideTimer = setTimeout(() => {
        navControls.classList.add('hidden');
    }, 3000);
}

// Mausbewegung zeigt Nav (Desktop)
document.addEventListener('mousemove', showNav);

// Hover auf der Nav selbst hält sie sichtbar
navControls.addEventListener('mouseenter', () => {
    clearTimeout(navHideTimer);
    navControls.classList.remove('hidden');
});
navControls.addEventListener('mouseleave', showNav);

// Tap auf Bildschirm zeigt Nav (iPad)
document.addEventListener('touchstart', () => showNav(), { passive: true });

// Start: Nav direkt verbergen (bereits oben gesetzt)
showNav();

// ==========================================
// SIMULATION 1: KERNSPALTUNG (FISSION)
// ==========================================
const fissionCanvas = document.getElementById('fissionCanvas');
const fCtx = fissionCanvas.getContext('2d');
const btnFireNeutron = document.getElementById('btn-fire-neutron');
const btnSlowmo = document.getElementById('btn-slowmo');
const btnResetFission = document.getElementById('btn-reset-fission');
const lblFissionNeutrons = document.getElementById('fission-neutrons-count');
const lblFissionEnergy = document.getElementById('fission-energy');

let fissionAnimId = null;
let fissionState = 'idle'; // 'idle', 'neutron-flying', 'vibrating', 'split', 'exploded'
let fissionNeutrons = [];
let fissionParticles = []; // For U-235 representation
let explosionRadius = 0;
let explosionAlpha = 1;
let subNuclei = [];
let isSlowMo = false;

class Particle {
    constructor(x, y, dx, dy, color, radius) {
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
        this.color = color;
        this.radius = radius;
        this.originalX = x;
        this.originalY = y;
    }
    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 6;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
    update() {
        this.x += this.dx;
        this.y += this.dy;
    }
}

function initFissionSim() {
    fissionState = 'idle';
    fissionNeutrons = [];
    fissionParticles = [];
    subNuclei = [];
    explosionRadius = 0;
    explosionAlpha = 1;
    
    lblFissionNeutrons.textContent = '0';
    lblFissionEnergy.textContent = '0 MeV';
    
    // Build U-235 Nucleus in the center
    const centerX = fissionCanvas.width / 2;
    const centerY = fissionCanvas.height / 2;
    
    // Create tightly packed proton/neutron clusters
    for (let i = 0; i < 35; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * 25;
        const x = centerX + Math.cos(angle) * dist;
        const y = centerY + Math.sin(angle) * dist;
        const isProton = Math.random() > 0.6;
        const color = isProton ? '#e74c3c' : '#3498db'; // Red = Proton, Blue = Neutron
        fissionParticles.push(new Particle(x, y, 0, 0, color, 6));
    }
    
    if (!fissionAnimId) {
        fissionLoop();
    }
}

function stopFissionSim() {
    if (fissionAnimId) {
        cancelAnimationFrame(fissionAnimId);
        fissionAnimId = null;
    }
}

btnFireNeutron.addEventListener('click', fireNeutron);
fissionCanvas.addEventListener('click', fireNeutron);

btnSlowmo.addEventListener('click', () => {
    isSlowMo = !isSlowMo;
    btnSlowmo.textContent = isSlowMo ? 'Slowmo: An' : 'Slowmo: Aus';
});

function fireNeutron() {
    if (fissionState !== 'idle') return;
    fissionState = 'neutron-flying';
    const speedMod = isSlowMo ? 0.25 : 1;
    // Single incident neutron starting from left
    fissionNeutrons.push(new Particle(20, fissionCanvas.height / 2, 4 * speedMod, 0, '#39ff14', 4));
    lblFissionNeutrons.textContent = '1';
}

btnResetFission.addEventListener('click', initFissionSim);

let vibrationTime = 0;

function fissionLoop() {
    fCtx.clearRect(0, 0, fissionCanvas.width, fissionCanvas.height);
    
    const speedMod = isSlowMo ? 0.25 : 1;
    
    // Draw U-235 label
    if (fissionState === 'idle' || fissionState === 'neutron-flying' || fissionState === 'vibrating') {
        fCtx.font = 'bold 12px Roboto Mono';
        fCtx.fillStyle = '#fff';
        fCtx.textAlign = 'center';
        fCtx.fillText('Uran-235 Kern', fissionCanvas.width / 2, fissionCanvas.height / 2 - 45);
    }
    
    // Draw Nucleus
    fissionParticles.forEach(p => {
        if (fissionState === 'vibrating') {
            // slower vibration in slowmo
            const vibRange = isSlowMo ? 2 : 6;
            p.x = p.originalX + (Math.random() - 0.5) * vibRange;
            p.y = p.originalY + (Math.random() - 0.5) * vibRange;
        }
        p.draw(fCtx);
    });
    
    // Update and Draw Incident Neutron
    if (fissionState === 'neutron-flying') {
        fissionNeutrons.forEach(n => {
            n.update();
            n.draw(fCtx);
            
            // Check collision with center nucleus
            const dist = Math.hypot(n.x - fissionCanvas.width/2, n.y - fissionCanvas.height/2);
            if (dist < 30) {
                fissionState = 'vibrating';
                vibrationTime = 0;
                // Remove incident neutron (absorbed)
                fissionNeutrons = [];
                lblFissionNeutrons.textContent = '0';
            }
        });
    }
    
    // Handle split & energy release
    if (fissionState === 'vibrating') {
        vibrationTime++;
        const maxVibTime = isSlowMo ? 120 : 45;
        if (vibrationTime > maxVibTime) {
            fissionState = 'exploded';
            fissionParticles = []; // U-235 splits
            
            // Create two fission products (Barium & Krypton)
            const cy = fissionCanvas.height / 2;
            const cx = fissionCanvas.width / 2;
            subNuclei.push(new Particle(cx, cy, -2 * speedMod, -0.5 * speedMod, '#9b59b6', 15)); // Barium
            subNuclei.push(new Particle(cx, cy, 2 * speedMod, 0.5 * speedMod, '#f1c40f', 12));  // Krypton
            
            // Release 3 free neutrons
            fissionNeutrons.push(new Particle(cx, cy, -3 * speedMod, -2 * speedMod, '#39ff14', 4));
            fissionNeutrons.push(new Particle(cx, cy, 3.5 * speedMod, -1 * speedMod, '#39ff14', 4));
            fissionNeutrons.push(new Particle(cx, cy, 1 * speedMod, 3 * speedMod, '#39ff14', 4));
            
            lblFissionNeutrons.textContent = '3';
            lblFissionEnergy.textContent = '~200 MeV';
        }
    }
    
    if (fissionState === 'exploded') {
        // Draw expanding explosion wave
        if (explosionAlpha > 0) {
            explosionRadius += 3 * speedMod;
            explosionAlpha -= 0.02 * speedMod;
            fCtx.beginPath();
            fCtx.arc(fissionCanvas.width/2, fissionCanvas.height/2, explosionRadius, 0, Math.PI*2);
            fCtx.fillStyle = `rgba(255, 240, 31, ${explosionAlpha})`;
            fCtx.shadowBlur = 20;
            fCtx.shadowColor = '#fff01f';
            fCtx.fill();
            fCtx.shadowBlur = 0;
        }
        
        // Draw and update Barium & Krypton
        subNuclei.forEach(sn => {
            sn.update();
            sn.draw(fCtx);
            // Label them
            fCtx.font = '9px Roboto Mono';
            fCtx.fillStyle = '#fff';
            fCtx.fillText(sn.radius > 13 ? 'Ba-144' : 'Kr-89', sn.x, sn.y - sn.radius - 5);
        });
        
        // Update and draw emitted neutrons
        fissionNeutrons.forEach(n => {
            n.update();
            n.draw(fCtx);
        });
    }
    
    fissionAnimId = requestAnimationFrame(fissionLoop);
}

// ==========================================
// SIMULATION 2: KETTENREAKTION (CHAIN REACTION)
// ==========================================
const chainCanvas = document.getElementById('chainCanvas');
const cCtx = chainCanvas.getContext('2d');
const densitySlider = document.getElementById('density-slider');
const densityVal = document.getElementById('density-val');
const moderatorSlider = document.getElementById('moderator-slider');
const moderatorVal = document.getElementById('moderator-val');
const btnStartChain = document.getElementById('btn-start-chain');
const btnResetChain = document.getElementById('btn-reset-chain');

const lblChainAtoms = document.getElementById('chain-atoms');
const lblChainNeutrons = document.getElementById('chain-neutrons');
const lblChainFissions = document.getElementById('chain-fissions');

let chainAnimId = null;
let chainAtoms = [];
let chainNeutrons = [];
let fissionCount = 0;
let chainExplosions = []; // Store visual explosions

class ChainAtom {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.r = 8;
        this.active = true;
    }
    draw(ctx) {
        if (!this.active) return;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.fillStyle = '#3498db';
        ctx.strokeStyle = '#2ecc71';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
    }
}

function initChainSim() {
    chainAtoms = [];
    chainNeutrons = [];
    chainExplosions = [];
    fissionCount = 0;
    
    const density = parseInt(densitySlider.value);
    densityVal.textContent = density;
    
    // Position atoms in a grid with random slight offsets
    const rows = Math.round(density / 10);
    const cols = 12;
    const xStep = chainCanvas.width / (cols + 1);
    const yStep = chainCanvas.height / (rows + 1);
    
    for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= cols; c++) {
            const x = c * xStep + (Math.random() - 0.5) * (xStep * 0.4);
            const y = r * yStep + (Math.random() - 0.5) * (yStep * 0.4);
            chainAtoms.push(new ChainAtom(x, y));
        }
    }
    
    updateChainStats();
    
    if (!chainAnimId) {
        chainLoop();
    }
}

function stopChainSim() {
    if (chainAnimId) {
        cancelAnimationFrame(chainAnimId);
        chainAnimId = null;
    }
}

densitySlider.addEventListener('input', () => {
    densityVal.textContent = densitySlider.value;
    initChainSim();
});

moderatorSlider.addEventListener('input', () => {
    moderatorVal.textContent = moderatorSlider.value;
});

btnStartChain.addEventListener('click', () => {
    // Fire the initial trigger neutron
    chainNeutrons.push({
        x: 10,
        y: chainCanvas.height / 2 + (Math.random() - 0.5) * 40,
        dx: 3.5,
        dy: (Math.random() - 0.5) * 1.5,
        radius: 3
    });
});

btnResetChain.addEventListener('click', initChainSim);

function updateChainStats() {
    lblChainAtoms.textContent = chainAtoms.filter(a => a.active).length;
    lblChainNeutrons.textContent = chainNeutrons.length;
    lblChainFissions.textContent = fissionCount;
}

function chainLoop() {
    cCtx.clearRect(0, 0, chainCanvas.width, chainCanvas.height);
    
    // Draw Moderator lines / rods representation if moderator is active
    const modValue = parseInt(moderatorSlider.value);
    if (modValue > 0) {
        cCtx.strokeStyle = `rgba(149, 165, 166, ${modValue / 100})`;
        cCtx.lineWidth = 4;
        cCtx.setLineDash([10, 15]);
        // Draw 3 vertical rods
        for (let i = 1; i <= 3; i++) {
            const rx = (chainCanvas.width / 4) * i;
            cCtx.beginPath();
            cCtx.moveTo(rx, 10);
            cCtx.lineTo(rx, chainCanvas.height - 10);
            cCtx.stroke();
        }
        cCtx.setLineDash([]);
    }
    
    // Draw Atoms
    chainAtoms.forEach(atom => atom.draw(cCtx));
    
    // Update and Draw Neutrons
    for (let i = chainNeutrons.length - 1; i >= 0; i--) {
        const n = chainNeutrons[i];
        n.x += n.dx;
        n.y += n.dy;
        
        // Draw neutron
        cCtx.beginPath();
        cCtx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        cCtx.fillStyle = '#39ff14';
        cCtx.fill();
        
        // Out of bounds check
        if (n.x < 0 || n.x > chainCanvas.width || n.y < 0 || n.y > chainCanvas.height) {
            chainNeutrons.splice(i, 1);
            continue;
        }
        
        // Moderator Absorption check
        if (modValue > 0) {
            // Check if neutron passes near vertical control rods
            for (let rodIdx = 1; rodIdx <= 3; rodIdx++) {
                const rx = (chainCanvas.width / 4) * rodIdx;
                if (Math.abs(n.x - rx) < 3) {
                    if (Math.random() * 100 < modValue) {
                        // Neutron gets absorbed
                        chainNeutrons.splice(i, 1);
                        break;
                    }
                }
            }
            // If sliced, move to next neutron
            if (chainNeutrons.length <= i && !chainNeutrons.includes(n)) continue;
        }
        
        // Collision with active atom
        for (let j = 0; j < chainAtoms.length; j++) {
            const atom = chainAtoms[j];
            if (atom.active) {
                const dist = Math.hypot(n.x - atom.x, n.y - atom.y);
                if (dist < atom.r + n.radius) {
                    // Trigger Fission!
                    atom.active = false;
                    fissionCount++;
                    
                    // Add explosion effect
                    chainExplosions.push({
                        x: atom.x,
                        y: atom.y,
                        radius: 8,
                        alpha: 1
                    });
                    
                    // Remove current neutron
                    chainNeutrons.splice(i, 1);
                    
                    // Spawn 3 new neutrons in random directions
                    for (let k = 0; k < 3; k++) {
                        const angle = Math.random() * Math.PI * 2;
                        const speed = 2 + Math.random() * 2;
                        chainNeutrons.push({
                            x: atom.x,
                            y: atom.y,
                            dx: Math.cos(angle) * speed,
                            dy: Math.sin(angle) * speed,
                            radius: 3
                        });
                    }
                    break; // stop checking other atoms for this neutron
                }
            }
        }
    }
    
    // Draw explosions
    for (let i = chainExplosions.length - 1; i >= 0; i--) {
        const exp = chainExplosions[i];
        exp.radius += 1.5;
        exp.alpha -= 0.05;
        
        if (exp.alpha <= 0) {
            chainExplosions.splice(i, 1);
        } else {
            cCtx.beginPath();
            cCtx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
            cCtx.fillStyle = `rgba(255, 76, 76, ${exp.alpha})`;
            cCtx.fill();
        }
    }
    
    updateChainStats();
    
    chainAnimId = requestAnimationFrame(chainLoop);
}

// Initial state setup
initFissionSim();
initChainSim();


// ==========================================
// FULLSCREEN MODE (iPad & Desktop)
// ==========================================
const btnFullscreen = document.getElementById('btn-fullscreen');

function toggleFullscreen() {
    if (!document.fullscreenElement &&
        !document.webkitFullscreenElement &&
        !document.mozFullScreenElement &&
        !document.msFullscreenElement) {
        // Enter fullscreen
        const elem = document.documentElement;
        if (elem.requestFullscreen) {
            elem.requestFullscreen();
        } else if (elem.webkitRequestFullscreen) { /* Safari / iPadOS */
            elem.webkitRequestFullscreen();
        } else if (elem.msRequestFullscreen) {
            elem.msRequestFullscreen();
        } else if (elem.mozRequestFullScreen) {
            elem.mozRequestFullScreen();
        }
    } else {
        // Exit fullscreen
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        } else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        } else if (document.mozCancelFullScreen) {
            document.mozCancelFullScreen();
        }
    }
}

if (btnFullscreen) {
    btnFullscreen.addEventListener('click', toggleFullscreen);
}

function updateFullscreenButton() {
    const isFullscreen = document.fullscreenElement ||
                         document.webkitFullscreenElement ||
                         document.mozFullScreenElement ||
                         document.msFullscreenElement;
    if (isFullscreen) {
        btnFullscreen.textContent = '❌';
        btnFullscreen.title = "Vollbild beenden";
    } else {
        btnFullscreen.textContent = '⛶';
        btnFullscreen.title = "Vollbildmodus";
    }
}

// Bind events for different browser engines
document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
document.addEventListener('mozfullscreenchange', updateFullscreenButton);
document.addEventListener('MSFullscreenChange', updateFullscreenButton);

