(() => {
  'use strict';

  // =========================================================
  // 1. DOM ELEMENTS
  // =========================================================
  const body = document.body;
  const openingGate = document.getElementById('opening-gate');
  const palaceVideo = document.getElementById('palace-video');
  const revealVideo = document.getElementById('reveal-video');
  const tapEnterBtn = document.getElementById('tap-enter-btn');
  const invitationMain = document.getElementById('invitation-main');
  const heroStage = document.querySelector('.hero-stage');
  const musicToggle = document.getElementById('music-toggle');
  const bgMusic = document.getElementById('bg-music');

  let hasEntered = false;
  let startedRevealVideo = false;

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
  // 3. OPENING PALACE DOORS -> ANIMATION VIDEO -> HERO REVEAL
  // =========================================================
  function prepareHeroTextAnimation() {
    let charIndex = 0;
    const charTargets = document.querySelectorAll('[data-animate-chars="true"]');
    charTargets.forEach((el) => {
      const text = el.textContent.trim();
      el.textContent = '';
      const words = text.split(/\s+/);

      words.forEach((word, wIdx) => {
        const wordWrap = document.createElement('span');
        wordWrap.style.display = 'inline-block';
        wordWrap.style.whiteSpace = 'nowrap';

        for (const ch of word) {
          const span = document.createElement('span');
          span.className = 'anim-char';
          span.textContent = ch;
          span.style.animationDelay = `${charIndex * 42}ms`;
          charIndex += 1;
          wordWrap.appendChild(span);
        }

        el.appendChild(wordWrap);
        if (wIdx < words.length - 1) {
          el.appendChild(document.createTextNode(' '));
          charIndex += 1;
        }
      });
    });

    const para = document.querySelector('[data-animate-words="true"]');
    if (para) {
      const baseDelayMs = Math.max(950, charIndex * 36);
      const words = para.textContent.trim().split(/\s+/);
      para.textContent = '';
      words.forEach((word, idx) => {
        const span = document.createElement('span');
        span.className = 'anim-word';
        span.textContent = word;
        span.style.animationDelay = `${baseDelayMs + idx * 65}ms`;
        para.appendChild(span);
        if (idx < words.length - 1) {
          para.appendChild(document.createTextNode(' '));
        }
      });
    }
  }

  prepareHeroTextAnimation();

  function enterSite() {
    if (hasEntered) return;
    hasEntered = true;

    openingGate.classList.add('fade-out');
    invitationMain.classList.add('entered');
    invitationMain.setAttribute('aria-hidden', 'false');
    body.classList.remove('locked');
    musicToggle.classList.remove('hidden');

    if (heroStage) {
      requestAnimationFrame(() => {
        heroStage.classList.add('animate-text');
      });
    }

    initGoldParticles();
    initRoyalScroll();
    initScrollReveal();

    setTimeout(() => {
      openingGate.classList.add('hidden');
    }, 1050);
  }

  async function playRevealVideo() {
    if (startedRevealVideo || hasEntered) return;
    startedRevealVideo = true;

    if (!revealVideo) {
      enterSite();
      return;
    }

    revealVideo.classList.add('active');
    try {
      await revealVideo.play();
    } catch {
      enterSite();
      return;
    }

    const onRevealTimeUpdate = () => {
      if (revealVideo.duration && revealVideo.duration - revealVideo.currentTime <= 0.2) {
        revealVideo.removeEventListener('timeupdate', onRevealTimeUpdate);
        enterSite();
      }
    };

    revealVideo.addEventListener('timeupdate', onRevealTimeUpdate);
    revealVideo.addEventListener('ended', enterSite, { once: true });
  }

  if (palaceVideo) {
    palaceVideo.pause();
    palaceVideo.currentTime = 0;
  }
  if (revealVideo) {
    revealVideo.pause();
    revealVideo.currentTime = 0;
  }

  tapEnterBtn.addEventListener('click', async () => {
    openingGate.classList.add('playing');
    AudioController.play();

    if (!palaceVideo) {
      playRevealVideo();
      return;
    }

    try {
      await palaceVideo.play();
    } catch {
      playRevealVideo();
      return;
    }

    const onPalaceTimeUpdate = () => {
      if (palaceVideo.duration && palaceVideo.duration - palaceVideo.currentTime <= 0.18) {
        palaceVideo.removeEventListener('timeupdate', onPalaceTimeUpdate);
        playRevealVideo();
      }
    };

    palaceVideo.addEventListener('timeupdate', onPalaceTimeUpdate);
    palaceVideo.addEventListener('ended', playRevealVideo, { once: true });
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
  // 5. ROYAL RED & GOLD UNROLLING SCROLL
  // =========================================================
  let scrollInitialized = false;
  let isScrollUnrolled = false;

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
        color: Math.random() > 0.3 ? '#E9CE79' : '#FFF8E7',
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

  function initRoyalScroll() {
    if (scrollInitialized) return;
    scrollInitialized = true;

    const royalScroll = document.getElementById('royal-scroll');
    const parchment = document.getElementById('scroll-parchment');
    const bottomRoller = document.getElementById('scroll-bottom-roller');
    const unrollBtn = document.getElementById('unroll-btn');
    const addCalBtn = document.getElementById('add-calendar-btn');
    const sparkleCanvas = document.getElementById('sparkle-canvas');

    if (!royalScroll || !parchment) return;

    const BASE_HEIGHT = 40;
    const OPEN_HEIGHT = 318;

    function unrollScroll() {
      if (isScrollUnrolled) return;
      isScrollUnrolled = true;
      royalScroll.classList.remove('is-dragging');
      parchment.style.height = '';
      royalScroll.classList.add('is-unrolled');
      royalScroll.setAttribute('data-unrolled', 'true');

      if (unrollBtn) {
        unrollBtn.setAttribute('aria-expanded', 'true');
        unrollBtn.classList.add('hidden');
      }
      if (addCalBtn) {
        addCalBtn.classList.remove('hidden');
      }

      setTimeout(() => {
        triggerSparkleBurst(sparkleCanvas);
      }, 420);
    }

    function attachDragTarget(targetEl) {
      if (!targetEl) return;
      let startY = null;
      let dragged = false;

      targetEl.addEventListener('pointerdown', (e) => {
        if (isScrollUnrolled) return;
        startY = e.clientY;
        dragged = false;
        royalScroll.classList.add('is-dragging');
        if (targetEl.setPointerCapture) {
          try {
            targetEl.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors
          }
        }
      });

      targetEl.addEventListener('pointermove', (e) => {
        if (startY === null || isScrollUnrolled) return;
        const dy = Math.max(0, e.clientY - startY);
        if (dy > 6) dragged = true;
        const nextHeight = Math.min(OPEN_HEIGHT, BASE_HEIGHT + dy * 1.35);
        parchment.style.height = `${nextHeight}px`;

        if (dy >= 52) {
          startY = null;
          unrollScroll();
        }
      });

      const endDrag = () => {
        if (startY === null) return;
        startY = null;
        royalScroll.classList.remove('is-dragging');
        if (!isScrollUnrolled) {
          parchment.style.height = '';
        }
      };

      targetEl.addEventListener('pointerup', endDrag);
      targetEl.addEventListener('pointercancel', endDrag);

      targetEl.addEventListener('click', () => {
        if (!dragged && !isScrollUnrolled) {
          unrollScroll();
        }
      });
    }

    attachDragTarget(bottomRoller);
    attachDragTarget(unrollBtn);

    // Also unroll when tapping anywhere on the rolled scroll / golden thread
    royalScroll.addEventListener('click', () => {
      if (!isScrollUnrolled) {
        unrollScroll();
      }
    });
  }

  // =========================================================
  // 6. SHARE INVITATION
  // =========================================================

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
