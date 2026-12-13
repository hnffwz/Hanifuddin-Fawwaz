(() => {
    // 1. Konfigurasi 5 Agent (warna & jumlah kursor AI)
    const AGENT_COLORS = [
        '#d49400', '#38bdf8', '#34d399', '#fb7185', '#a78bfa'
    ];

    const TARGET_SELECTOR = [
        '.logo',
        '.nav-links a',
        '.nav-social a',
        '.tagline',
        '.hero-text h1',
        '.hero-text p',
        '.hero-text .btn',
        '.hero-photo img',
        '.stat-box',
        '.card > h2',
        '.card > h3',
        '.card > p',
        '.card > ul > li',
        '.skill-tag',
        '.project-item',
        'footer > h2',
        'footer > p',
        'footer .contact-links a'
    ].join(', ');

    // 2. Sisipkan CSS khusus animasi Swarm ke halaman
    const style = document.createElement('style');
    style.textContent = `
        .swarm-hidden {
            opacity: 0 !important;
            transform: translateY(12px);
        }
        .swarm-revealed {
            opacity: 1 !important;
            transform: translateY(0);
            transition: opacity 0.6s ease, transform 0.6s ease;
        }
        .swarm-layer {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 9990;
        }
        .swarm-box {
            position: absolute;
            border: 1.5px dashed;
            border-radius: 6px;
            pointer-events: none;
            transition: opacity 0.35s ease;
        }
        .swarm-tag {
            position: absolute;
            top: -18px;
            left: 0;
            font-family: monospace;
            font-size: 10px;
            font-weight: 700;
            padding: 1px 6px;
            border-radius: 4px;
            color: #09090b;
            white-space: nowrap;
        }
        .swarm-cursor {
            position: fixed;
            top: 0;
            left: 0;
            pointer-events: none;
            z-index: 9999;
            transition: transform 0.85s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease;
        }
        .swarm-cursor-label {
            margin-left: 14px;
            margin-top: -4px;
            font-family: monospace;
            font-size: 10px;
            font-weight: 700;
            padding: 1px 6px;
            border-radius: 999px;
            color: #09090b;
            display: inline-block;
        }
        .swarm-hud {
            position: fixed;
            bottom: 18px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 10000;
            background: rgba(15, 15, 18, 0.92);
            backdrop-filter: blur(10px);
            border: 1px solid #27272a;
            border-radius: 999px;
            padding: 8px 16px;
            display: flex;
            align-items: center;
            gap: 12px;
            font-family: 'Manrope', system-ui, sans-serif;
            font-size: 12px;
            color: #e4e4e7;
            box-shadow: 0 12px 30px rgba(0, 0, 0, 0.65);
            white-space: nowrap;
        }
        .swarm-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #d49400;
            animation: swarmPulse 1.2s infinite;
        }
        .swarm-dot.done {
            background: #34d399;
            animation: none;
        }
        @keyframes swarmPulse {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.4; transform: scale(0.8); }
        }
        .swarm-hud-btn {
            background: #27272a;
            color: #fdfdfe;
            border: 1px solid #3f3f46;
            border-radius: 999px;
            padding: 4px 10px;
            font-size: 11px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.2s, border-color 0.2s;
        }
        .swarm-hud-btn:hover {
            border-color: #d49400;
            background: #3f3f46;
        }
        .swarm-hud-btn.active {
            background: #d49400;
            color: #09090b;
            border-color: #d49400;
        }
    `;
    document.head.appendChild(style);

    // 3. Siapkan elemen target & simpan teks aslinya
    const targets = Array.from(document.querySelectorAll(TARGET_SELECTOR));
    const originalTexts = new Map();
    targets.forEach((el) => {
        if (el.children.length === 0 && el.textContent.trim().length > 0) {
            originalTexts.set(el, el.textContent);
        }
    });

    // Layer kotak seleksi
    const layer = document.createElement('div');
    layer.className = 'swarm-layer';
    document.body.appendChild(layer);

    // Panel kontrol bawah (HUD)
    const hud = document.createElement('div');
    hud.className = 'swarm-hud';
    hud.innerHTML = `
        <span class="swarm-dot" id="swarmDot"></span>
        <span id="swarmStatus">Swarming...</span>
        <span id="swarmCount" style="color:#d49400;font-weight:700;">0 / ${targets.length}</span>
        <span id="swarmTimer" style="color:#a1a1aa;font-family:monospace;">0s</span>
        <button class="swarm-hud-btn active" id="swarmTourBtn">Touring</button>
        <button class="swarm-hud-btn" id="swarmSpeedBtn">1x</button>
        <button class="swarm-hud-btn" id="swarmReplayBtn">Replay</button>
        <button class="swarm-hud-btn" id="swarmSkipBtn">Skip</button>
    `;
    document.body.appendChild(hud);

    const dotEl = document.getElementById('swarmDot');
    const statusEl = document.getElementById('swarmStatus');
    const countEl = document.getElementById('swarmCount');
    const timerEl = document.getElementById('swarmTimer');
    const tourBtn = document.getElementById('swarmTourBtn');
    const speedBtn = document.getElementById('swarmSpeedBtn');
    const replayBtn = document.getElementById('swarmReplayBtn');
    const skipBtn = document.getElementById('swarmSkipBtn');

    let speedMultiplier = 1;
    let autoTour = true;
    let currentRunId = 0;
    let cursors = [];
    let timerInterval = null;

    const wait = (ms) => new Promise((res) => setTimeout(res, ms / speedMultiplier));

    function stopTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    function createCursors() {
        cursors.forEach((c) => c.el.remove());
        cursors = AGENT_COLORS.map((color, idx) => {
            const el = document.createElement('div');
            el.className = 'swarm-cursor';
            el.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="${color}" stroke="#09090b" stroke-width="1.5">
                    <path d="M3 2l7 19 3-8 8-3z"/>
                </svg>
                <span class="swarm-cursor-label" style="background:${color};">A${idx + 1}</span>
            `;
            el.style.transform = `translate3d(${Math.random() * window.innerWidth}px, ${Math.random() * window.innerHeight}px, 0)`;
            document.body.appendChild(el);
            return { el, color, idx };
        });
    }

    function hideAllTargets() {
        targets.forEach((el) => {
            el.classList.remove('swarm-revealed');
            el.classList.add('swarm-hidden');
            if (originalTexts.has(el)) {
                el.textContent = '';
            }
        });
    }

    function revealAllImmediately() {
        currentRunId++;
        stopTimer();
        layer.innerHTML = '';
        cursors.forEach((c) => (c.el.style.opacity = '0'));
        targets.forEach((el) => {
            if (originalTexts.has(el)) {
                el.textContent = originalTexts.get(el);
            }
            el.classList.remove('swarm-hidden');
            el.classList.add('swarm-revealed');
        });
        dotEl.classList.add('done');
        statusEl.textContent = `${AGENT_COLORS.length} agents done`;
        countEl.textContent = `${targets.length} / ${targets.length}`;
    }

    async function animateElement(agent, el, runId) {
        if (runId !== currentRunId) return;

        // Scroll otomatis mengikuti progres jika Touring aktif
        const rectBefore = el.getBoundingClientRect();
        if (autoTour && (rectBefore.top < 70 || rectBefore.bottom > window.innerHeight - 90)) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            await wait(450);
        }
        if (runId !== currentRunId) return;

        const rect = el.getBoundingClientRect();
        const pageX = rect.left + window.scrollX;
        const pageY = rect.top + window.scrollY;

        // Gerakkan kursor agent perlahan menuju elemen target
        const viewX = Math.min(Math.max(rect.left + rect.width * 0.4, 20), window.innerWidth - 70);
        const viewY = Math.min(Math.max(rect.top + rect.height * 0.4, 20), window.innerHeight - 80);
        agent.el.style.opacity = '1';
        agent.el.style.transform = `translate3d(${viewX}px, ${viewY}px, 0)`;

        await wait(750);
        if (runId !== currentRunId) return;

        // Buat kotak seleksi di sekitar elemen
        const box = document.createElement('div');
        box.className = 'swarm-box';
        box.style.left = `${pageX - 4}px`;
        box.style.top = `${pageY - 4}px`;
        box.style.width = `${Math.max(rect.width + 8, 24)}px`;
        box.style.height = `${Math.max(rect.height + 8, 20)}px`;
        box.style.borderColor = agent.color;
        box.innerHTML = `<span class="swarm-tag" style="background:${agent.color};">&lt;${el.tagName.toLowerCase()}&gt;</span>`;
        layer.appendChild(box);

        await wait(550);
        if (runId !== currentRunId) { box.remove(); return; }

        // Munculkan elemen (+ efek ketik 1 huruf demi 1 huruf untuk teks polos)
        el.classList.remove('swarm-hidden');
        el.classList.add('swarm-revealed');

        if (originalTexts.has(el)) {
            const fullText = originalTexts.get(el);
            const charDelay = fullText.length > 90 ? 40 : 70;
            const step = fullText.length > 140 ? 2 : 1;
            for (let i = 0; i <= fullText.length; i += step) {
                if (runId !== currentRunId) { box.remove(); return; }
                el.textContent = fullText.slice(0, i);
                await wait(charDelay);
            }
            el.textContent = fullText;
            await wait(600);
        } else {
            await wait(1600);
        }

        box.style.opacity = '0';
        setTimeout(() => box.remove(), 350);
        await wait(450);
    }

    async function startSwarm() {
        const runId = ++currentRunId;
        stopTimer();
        const startTime = Date.now();
        timerEl.textContent = '0s';
        timerInterval = setInterval(() => {
            const secs = Math.floor((Date.now() - startTime) / 1000);
            timerEl.textContent = `${secs}s`;
        }, 500);

        layer.innerHTML = '';
        dotEl.classList.remove('done');
        statusEl.textContent = `${AGENT_COLORS.length} agents building`;
        countEl.textContent = `0 / ${targets.length}`;

        window.scrollTo({ top: 0, behavior: 'instant' });
        hideAllTargets();
        createCursors();

        let nextIndex = 0;
        let doneCount = 0;

        async function worker(agent) {
            // Beri jeda bertahap saat agent mulai terbang
            await wait(agent.idx * 350);
            while (nextIndex < targets.length && runId === currentRunId) {
                const index = nextIndex++;
                await animateElement(agent, targets[index], runId);
                if (runId !== currentRunId) return;
                doneCount++;
                countEl.textContent = `${doneCount} / ${targets.length}`;
            }
            agent.el.style.opacity = '0';
        }

        await Promise.all(cursors.map((agent) => worker(agent)));

        if (runId === currentRunId) {
            stopTimer();
            dotEl.classList.add('done');
            statusEl.textContent = `${AGENT_COLORS.length} agents done`;
        }
    }

    // Event tombol kontrol HUD
    tourBtn.addEventListener('click', () => {
        autoTour = !autoTour;
        tourBtn.classList.toggle('active', autoTour);
    });

    speedBtn.addEventListener('click', () => {
        speedMultiplier = speedMultiplier === 1 ? 2 : speedMultiplier === 2 ? 3 : 1;
        speedBtn.textContent = `${speedMultiplier}x`;
        speedBtn.classList.toggle('active', speedMultiplier > 1);
    });

    replayBtn.addEventListener('click', startSwarm);
    skipBtn.addEventListener('click', revealAllImmediately);

    window.addEventListener('load', startSwarm);
})();
