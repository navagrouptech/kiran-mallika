(() => {
  'use strict';

  // =========================================================
  // 1. DOM ELEMENTS
  // =========================================================
  const body = document.body;
  const openingGate = document.getElementById('opening-gate');
  const palaceVideo = document.getElementById('palace-video');
  const tapEnterBtn = document.getElementById('tap-enter-btn');
  const skipIntroBtn = document.getElementById('skip-intro-btn');
  const invitationMain = document.getElementById('invitation-main');
  const musicToggle = document.getElementById('music-toggle');
  const bgMusic = document.getElementById('bg-music');

  let hasEntered = false;

  // =========================================================
  // 2. AUDIO MANAGER (Ready for music.mp3 + soft Web Audio fallback)
  // =========================================================
  const AudioController = (() => {
    let isPlaying = false;
    let useFallback = false;
    let fadeTimer = null;

    let audioCtx = null;
    let masterGain = null;

    function fadeElementVolume(audioEl, targetVol, durationMs, onComplete) {
      if (fadeTimer) clearInterval(fadeTimer);
      const steps = 24;
      const stepTime = durationMs / steps;
      const startVol = audioEl.volume;
      const delta = (targetVol - startVol) / steps;
      let count = 0;

      fadeTimer = setInterval(() => {
        count += 1;
        audioEl.volume = Math.min(1, Math.max(0, startVol + delta * count));
        if (count >= steps) {
          clearInterval(fadeTimer);
          fadeTimer = null;
          if (onComplete) onComplete();
        }
      }, stepTime);
    }

    function startFallbackDrone() {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;

      if (!audioCtx) {
        audioCtx = new AudioContextClass();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(500, audioCtx.currentTime);

        masterGain.connect(filter);
        filter.connect(audioCtx.destination);

        const freqs = [130.81, 196.0, 261.63];
        freqs.forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const oscGain = audioCtx.createGain();
          osc.type = idx === 1 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
          oscGain.gain.setValueAtTime(idx === 0 ? 0.32 : 0.18, audioCtx.currentTime);
          osc.connect(oscGain);
          oscGain.connect(masterGain);
          osc.start();
        });
      }

      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.linearRampToValueAtTime(0.08, now + 1.8);
      return true;
    }

    function stopFallbackDrone() {
      if (!audioCtx || !masterGain) return;
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.5);
    }

    function updateToggleUI(playing) {
      isPlaying = playing;
      musicToggle.classList.toggle('is-playing', playing);
      musicToggle.setAttribute('aria-pressed', String(playing));
    }

    async function play() {
      if (isPlaying) return;

      if (!useFallback && bgMusic) {
        try {
          bgMusic.volume = 0;
          await bgMusic.play();
          fadeElementVolume(bgMusic, 0.55, 1800);
          updateToggleUI(true);
          return;
        } catch {
          useFallback = true;
        }
      }

      if (startFallbackDrone()) {
        updateToggleUI(true);
      }
    }

    function pause() {
      if (!isPlaying) return;
      if (!useFallback && bgMusic && !bgMusic.paused) {
        fadeElementVolume(bgMusic, 0, 450, () => {
          bgMusic.pause();
        });
      } else {
        stopFallbackDrone();
      }
      updateToggleUI(false);
    }

    function toggle() {
      if (isPlaying) pause();
      else play();
    }

    return { play, pause, toggle };
  })();

  musicToggle.addEventListener('click', () => {
    AudioController.toggle();
  });

  // =========================================================
  // 3. OPENING PALACE DOORS TRANSITION
  // =========================================================
  function enterSite() {
    if (hasEntered) return;
    hasEntered = true;

    openingGate.classList.add('fade-out');
    invitationMain.classList.add('entered');
    invitationMain.setAttribute('aria-hidden', 'false');
    body.classList.remove('locked');
    musicToggle.classList.remove('hidden');

    initGoldParticles();
    initScratchCard();
    initScrollReveal();

    setTimeout(() => {
      openingGate.classList.add('hidden');
    }, 1050);
  }

  if (palaceVideo) {
    palaceVideo.pause();
    palaceVideo.currentTime = 0;
  }

  tapEnterBtn.addEventListener('click', async () => {
    openingGate.classList.add('playing');
    skipIntroBtn.classList.remove('hidden');
    AudioController.play();

    if (!palaceVideo) {
      enterSite();
      return;
    }

    try {
      await palaceVideo.play();
    } catch {
      enterSite();
      return;
    }

    const onTimeUpdate = () => {
      if (palaceVideo.duration && palaceVideo.duration - palaceVideo.currentTime <= 0.35) {
        palaceVideo.removeEventListener('timeupdate', onTimeUpdate);
        enterSite();
      }
    };

    palaceVideo.addEventListener('timeupdate', onTimeUpdate);
    palaceVideo.addEventListener('ended', enterSite, { once: true });
  });

  skipIntroBtn.addEventListener('click', () => {
    if (palaceVideo) palaceVideo.pause();
    enterSite();
  });

  // =========================================================
  // 4. FLOATING CHAMPAGNE-GOLD DUST PARTICLES
  // =========================================================
  function initGoldParticles() {
    const canvas = document.getElementById('gold-particles');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const particles = Array.from({ length: 26 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.2,
      vy: -0.18 - Math.random() * 0.32,
      vx: (Math.random() - 0.5) * 0.25,
      alpha: 0.22 + Math.random() * 0.42,
    }));

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);

    function tick() {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(212, 175, 55, ${p.alpha})`;
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    tick();
  }

  // =========================================================
  // 5. GOLD FOIL SCRATCH CARD + SPARKLE BURST
  // =========================================================
  let scratchInitialized = false;
  let isCardRevealed = false;

  function triggerSparkleBurst(sparkleCanvas) {
    if (!sparkleCanvas) return;
    const rect = sparkleCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    sparkleCanvas.width = rect.width * dpr;
    sparkleCanvas.height = rect.height * dpr;
    const sCtx = sparkleCanvas.getContext('2d');
    sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const sparks = Array.from({ length: 42 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.8 + Math.random() * 4.5;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 2 + Math.random() * 3,
        life: 1,
        color: Math.random() > 0.35 ? '#D4AF37' : '#3B0B14',
      };
    });

    function animateSparks() {
      sCtx.clearRect(0, 0, rect.width, rect.height);
      let alive = false;
      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.12;
        s.life -= 0.022;
        if (s.life > 0) {
          alive = true;
          sCtx.globalAlpha = Math.max(0, s.life);
          sCtx.fillStyle = s.color;
          sCtx.beginPath();
          sCtx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          sCtx.fill();
        }
      }
      if (alive) requestAnimationFrame(animateSparks);
      else sCtx.clearRect(0, 0, rect.width, rect.height);
    }
    animateSparks();
  }

  function initScratchCard() {
    if (scratchInitialized) return;
    scratchInitialized = true;

    const card = document.getElementById('scratch-card');
    const canvas = document.getElementById('scratch-canvas');
    const sparkleCanvas = document.getElementById('sparkle-canvas');
    const statusText = document.getElementById('scratch-status');
    const fallbackBtn = document.getElementById('reveal-fallback-btn');

    if (!card || !canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    let isDrawing = false;
    let strokeCount = 0;

    function drawFoil() {
      const rect = card.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
      grad.addColorStop(0, '#b38822');
      grad.addColorStop(0.28, '#f0da92');
      grad.addColorStop(0.5, '#d4af37');
      grad.addColorStop(0.75, '#f5e2a4');
      grad.addColorStop(1, '#9a7118');

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      ctx.strokeStyle = 'rgba(59, 11, 20, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(10, 10, rect.width - 20, rect.height - 20);

      ctx.fillStyle = '#3b0b14';
      ctx.textAlign = 'center';
      ctx.font = '600 13px "Cinzel", Georgia, serif';
      ctx.fillText('SCRATCH TO REVEAL', rect.width / 2, rect.height / 2 - 8);

      ctx.font = '400 15px "Noto Serif Telugu", serif';
      ctx.fillText('శుభ దినం', rect.width / 2, rect.height / 2 + 18);
    }

    function completeReveal() {
      if (isCardRevealed) return;
      isCardRevealed = true;
      canvas.classList.add('revealed');
      triggerSparkleBurst(sparkleCanvas);
      if (statusText) {
        statusText.textContent = '23 December 2026 — Save the date!';
      }
      if (fallbackBtn) {
        fallbackBtn.classList.add('hidden');
      }
    }

    function checkRevealProgress() {
      if (isCardRevealed) return;
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparent = 0;
      const total = pixels.length / 4;
      for (let i = 3; i < pixels.length; i += 32) {
        if (pixels[i] < 128) transparent += 8;
      }
      if (transparent / total >= 0.42) {
        completeReveal();
      }
    }

    function getPoint(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: clientX - rect.left, y: clientY - rect.top };
    }

    function scratchAt(point) {
      if (isCardRevealed) return;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 24, 0, Math.PI * 2);
      ctx.fill();

      strokeCount += 1;
      if (strokeCount % 10 === 0) checkRevealProgress();
    }

    canvas.addEventListener('pointerdown', (e) => {
      isDrawing = true;
      scratchAt(getPoint(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      if (isDrawing) scratchAt(getPoint(e));
    });
    window.addEventListener('pointerup', () => {
      if (isDrawing) {
        isDrawing = false;
        checkRevealProgress();
      }
    });

    canvas.addEventListener(
      'touchstart',
      (e) => {
        isDrawing = true;
        scratchAt(getPoint(e));
      },
      { passive: true }
    );
    canvas.addEventListener(
      'touchmove',
      (e) => {
        if (!isDrawing) return;
        e.preventDefault();
        scratchAt(getPoint(e));
      },
      { passive: false }
    );
    canvas.addEventListener('touchend', () => {
      if (isDrawing) {
        isDrawing = false;
        checkRevealProgress();
      }
    });

    if (fallbackBtn) {
      fallbackBtn.addEventListener('click', completeReveal);
    }

    drawFoil();
    window.addEventListener('resize', () => {
      if (!isCardRevealed) drawFoil();
    });
  }

  // =========================================================
  // 6. ADD TO CALENDAR (.ics) & SHARE INVITATION
  // =========================================================
  const addCalBtn = document.getElementById('add-calendar-btn');
  if (addCalBtn) {
    addCalBtn.addEventListener('click', () => {
      const icsLines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Yuva Kiran & Sree Naga Malleshwari//Wedding//EN',
        'BEGIN:VEVENT',
        'DTSTART:20261223T133000Z',
        'DTEND:20261223T173000Z',
        'SUMMARY:Wedding of Yuva Kiran & Sree Naga Malleshwari',
        'DESCRIPTION:Dinner: 7:00 PM onwards | Subha Muhurtham: 7:46 PM | Dress Code: Traditional Indian attire - Red & Gold',
        'LOCATION:Sri Krishna Convention Hall, 11-55, Eluru - Jangareddygudem Rd, Gangannagudem, Akkireddigudem, Andhra Pradesh 534450',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');

      const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Yuva-Kiran-and-Sree-Naga-Malleshwari-Wedding.ics';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    });
  }

  const shareBtn = document.getElementById('share-invite-btn');
  const shareLabel = document.getElementById('share-btn-label');
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      const shareData = {
        title: 'Yuva Kiran & Sree Naga Malleshwari — Wedding Invitation',
        text: 'You are cordially invited to the wedding of Yuva Kiran & Sree Naga Malleshwari on 23 December 2026 (Muhurat 7:46 PM) at Sri Krishna Convention Hall.',
        url: window.location.href,
      };

      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch {
          // User cancelled or unsupported
        }
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(window.location.href);
          if (shareLabel) {
            shareLabel.textContent = 'Link Copied!';
            setTimeout(() => {
              shareLabel.textContent = 'Share Invitation';
            }, 2200);
          }
        } catch {
          // Ignore clipboard errors
        }
      }
    });
  }

  // =========================================================
  // 7. LIVE COUNTDOWN (23 December 2026, 7:46 PM IST)
  // =========================================================
  const targetTime = new Date('2026-12-23T19:46:00+05:30').getTime();
  const cdDays = document.getElementById('cd-days');
  const cdHours = document.getElementById('cd-hours');
  const cdMinutes = document.getElementById('cd-minutes');
  const cdSeconds = document.getElementById('cd-seconds');

  function pad(num) {
    return String(Math.max(0, num)).padStart(2, '0');
  }

  function updateCountdown() {
    const diff = targetTime - Date.now();
    if (diff <= 0) {
      cdDays.textContent = '00';
      cdHours.textContent = '00';
      cdMinutes.textContent = '00';
      cdSeconds.textContent = '00';
      return;
    }

    cdDays.textContent = pad(Math.floor(diff / (1000 * 60 * 60 * 24)));
    cdHours.textContent = pad(Math.floor((diff / (1000 * 60 * 60)) % 24));
    cdMinutes.textContent = pad(Math.floor((diff / (1000 * 60)) % 60));
    cdSeconds.textContent = pad(Math.floor((diff / 1000) % 60));
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);

  // =========================================================
  // 8. SCROLL REVEAL ANIMATIONS
  // =========================================================
  function initScrollReveal() {
    const revealEls = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -30px 0px' }
    );

    revealEls.forEach((el) => observer.observe(el));
  }
})();
