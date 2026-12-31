(() => {
  const stage = document.querySelector('.stage');
  const canvas = document.querySelector('.sky');
  const ctx = canvas.getContext('2d', { alpha: true });
  const intro = document.querySelector('.intro');
  const launchButton = document.querySelector('.launch-button');
  const launchRocket = document.querySelector('.launch-rocket');
  const titleLetters = document.querySelector('.title-letters');
  const yearLetters = document.querySelector('.year-letters');
  const firstMessage = document.querySelector('.first-message');
  const secondMessage = document.querySelector('.second-message');
  const replayButton = document.querySelector('.replay-button');
  const controlDock = document.querySelector('.control-dock');
  const controlsToggle = document.querySelector('.controls-toggle');
  const soundButton = document.querySelector('.sound-button');
  const soundLabel = document.querySelector('.sound-label');
  const fireworksButton = document.querySelector('.fireworks-button');
  const fireworksLabel = document.querySelector('.fireworks-label');
  const intensitySlider = document.querySelector('.intensity-slider');
  const intensityValue = document.querySelector('.intensity-value');
  const fullscreenButton = document.querySelector('.fullscreen-button');
  const fullscreenLabel = document.querySelector('.fullscreen-label');
  const openingActions = document.querySelector('.opening-actions');
  const skipAnimationButton = document.querySelector('.skip-animation-button');
  const quoteText = document.querySelector('.quote-text');
  const shockwave = document.querySelector('.shockwave');
  const status = document.querySelector('.celebration-status');

  const colors = ['#ffd66e', '#fff2c1', '#ff86b3', '#aa8aff', '#69d7ff', '#ffffff', '#ff9b63'];
  const rainbow = ['#ff6584', '#ffa94d', '#ffe16b', '#71efa7', '#67d8ff', '#9e92ff', '#ed83eb'];
  const quotes = [
    'New year, new hopes, new beginnings.',
    'May your dreams turn into reality.',
    'Keep smiling, keep believing, and keep moving forward.',
    'Every new beginning brings new possibilities.'
  ];
  const firstMessageCopy = 'May this new year bring you endless happiness, success, good health, and wonderful memories.';
  const secondMessageCopy = 'May every day give you a new reason to smile, a new dream to chase, and a new opportunity to shine.';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new Set();
  const particles = [];
  const rockets = [];
  let stars = [];
  let goldDust = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let phase = 'idle';
  let quoteInterval = null;
  let quoteIndex = 0;
  let fireworksEnabled = true;
  let intensity = Number(intensitySlider.value);
  let lastFrame = 0;
  let lastConfetti = 0;
  let lastPointerSparkle = 0;
  let lastRocketTrail = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let audioContext = null;
  let noiseBuffer = null;
  let soundEnabled = false;
  let rocketExploded = false;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const starCount = Math.min(1700, Math.max(600, Math.round(width * height / 850)));
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.05 + .16,
      phase: Math.random() * Math.PI * 2,
      rate: Math.random() * .0012 + .00022,
      color: Math.random() > .88 ? '#c5baff' : (Math.random() > .82 ? '#d6edff' : '#f5f5ff')
    }));
    goldDust = Array.from({ length: 38 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.7 + .45,
      phase: Math.random() * Math.PI * 2,
      drift: Math.random() * .42 + .1
    }));
  }

  function later(callback, delay) {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      callback();
    }, delay);
    timers.add(timer);
    return timer;
  }

  function cancelTimers() {
    timers.forEach(window.clearTimeout);
    timers.clear();
  }

  function clearQuoteCycle() {
    if (quoteInterval !== null) window.clearInterval(quoteInterval);
    quoteInterval = null;
  }

  function rotateQuote() {
    if (phase !== 'final') return;
    quoteIndex = (quoteIndex + 1) % quotes.length;
    quoteText.classList.remove('is-entering');
    quoteText.classList.add('is-leaving');
    later(() => {
      quoteText.textContent = quotes[quoteIndex];
      quoteText.classList.remove('is-leaving');
      quoteText.classList.add('is-entering');
    }, 330);
  }

  function startQuoteCycle() {
    clearQuoteCycle();
    quoteIndex = 0;
    quoteText.textContent = quotes[0];
    quoteText.classList.remove('is-entering', 'is-leaving');
    quoteInterval = window.setInterval(rotateQuote, 5000);
  }

  function makeLetters(container, text, delayStart = 0, delayStep = 78) {
    container.replaceChildren();
    let letterIndex = 0;
    text.split(' ').forEach((word) => {
      const wordGroup = document.createElement('span');
      wordGroup.className = 'letter-word';
      [...word].forEach((character) => {
        const letter = document.createElement('span');
        letter.className = 'char';
        letter.textContent = character;
        letter.style.setProperty('--delay', `${delayStart + letterIndex * delayStep}ms`);
        wordGroup.append(letter);
        letterIndex += 1;
      });
      container.append(wordGroup);
    });
  }

  function addParticle(x, y, options = {}) {
    const maxParticles = 850 + intensity * 520;
    if (particles.length >= maxParticles) return;
    const angle = options.angle ?? Math.random() * Math.PI * 2;
    const speed = options.speed ?? Math.random() * 7 + 2;
    const life = options.life ?? Math.random() * 58 + 46;
    particles.push({
      x, y, px: x, py: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      drag: options.drag ?? .985,
      gravity: options.gravity ?? .055,
      life, maxLife: life,
      size: options.size ?? Math.random() * 2.3 + .7,
      color: options.color ?? colors[Math.floor(Math.random() * colors.length)],
      kind: options.kind ?? 'spark',
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - .5) * .22
    });
  }

  function launchExplosion(x, y) {
    const amount = Math.round(330 * Math.min(1.2, intensity / 2));
    for (let index = 0; index < amount; index += 1) {
      const angle = index / amount * Math.PI * 2 + (Math.random() - .5) * .12;
      addParticle(x, y, {
        angle,
        speed: Math.random() * 12 + 3,
        life: Math.random() * 47 + 38,
        size: Math.random() * 3.1 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        drag: .975,
        gravity: .035
      });
    }
    for (let index = 0; index < 105; index += 1) {
      addParticle(x, y, { speed: Math.random() * 14 + 5, life: Math.random() * 65 + 32, size: Math.random() * 2.4 + .8, color: '#ffd477', gravity: .04 });
    }
  }

  function chooseShape() {
    const roll = Math.random();
    if (roll < .25) return 'gold';
    if (roll < .49) return 'rainbow';
    if (roll < .61) return 'heart';
    if (roll < .8) return 'double';
    return 'circle';
  }

  function burst(x, y, shape, baseColor, multiplier = 1) {
    const amount = Math.round((shape === 'heart' ? 92 : 72) * intensity * multiplier);
    const layers = shape === 'double' ? 2 : 1;
    for (let layer = 0; layer < layers; layer += 1) {
      const layerCount = shape === 'double' ? Math.ceil(amount * .64) : amount;
      for (let index = 0; index < layerCount; index += 1) {
        const angle = index / layerCount * Math.PI * 2 + (Math.random() - .5) * .055;
        let dx = Math.cos(angle);
        let dy = Math.sin(angle);
        if (shape === 'heart') {
          const t = index / layerCount * Math.PI * 2;
          dx = 16 * Math.pow(Math.sin(t), 3);
          dy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const length = Math.hypot(dx, dy) || 1;
          dx /= length;
          dy /= length;
        }
        const ringScale = shape === 'double' && layer === 1 ? .54 : 1;
        const speed = (3.6 + Math.random() * 4.6) * ringScale;
        let color = baseColor;
        if (shape === 'rainbow') color = rainbow[index % rainbow.length];
        else if (shape === 'gold' && Math.random() > .17) color = Math.random() > .7 ? '#fff0b4' : '#ffc85e';
        else if (Math.random() > .82) color = colors[Math.floor(Math.random() * colors.length)];
        addParticle(x, y, {
          angle: Math.atan2(dy, dx), speed,
          life: Math.random() * 63 + 49,
          size: Math.random() * 2.2 + .65,
          color, gravity: .047, drag: .987
        });
      }
    }
    addParticle(x, y, { speed: .3, life: 10, size: 8, color: '#fff5d6', gravity: 0, drag: .4 });
  }

  function playNoise(volume = .08, duration = .52, lowBoom = false) {
    if (!soundEnabled || !audioContext || !noiseBuffer) return;
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const now = audioContext.currentTime;
    const source = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    source.buffer = noiseBuffer;
    filter.type = lowBoom ? 'lowpass' : 'highpass';
    filter.frequency.setValueAtTime(lowBoom ? 720 : 2400, now);
    filter.frequency.exponentialRampToValueAtTime(lowBoom ? 105 : 580, now + duration);
    gain.gain.setValueAtTime(Math.max(.0001, volume), now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);
    source.start(now);
    source.stop(now + duration + .02);
    if (lowBoom) {
      const oscillator = audioContext.createOscillator();
      const subGain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(54, now);
      oscillator.frequency.exponentialRampToValueAtTime(25, now + .32);
      subGain.gain.setValueAtTime(.075, now);
      subGain.gain.exponentialRampToValueAtTime(.0001, now + .34);
      oscillator.connect(subGain);
      subGain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + .36);
    }
  }

  function prepareSound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    if (!audioContext) {
      audioContext = new AudioContextClass();
      const sampleRate = audioContext.sampleRate;
      noiseBuffer = audioContext.createBuffer(1, sampleRate, sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    }
    audioContext.resume().catch(() => {});
    return true;
  }

  function launchFirework(targetX, targetY, options = {}) {
    if (!fireworksEnabled || rockets.length >= 18) return;
    const mini = Boolean(options.mini);
    const x = targetX ?? Math.random() * width;
    const y = targetY ?? height * (.18 + Math.random() * .43);
    const color = colors[Math.floor(Math.random() * colors.length)];
    const shape = options.shape || chooseShape();
    const sideLaunch = !mini && Math.random() < .18;
    let startX = x + (Math.random() - .5) * width * .19;
    let startY = height + 12;
    let vx = (x - startX) * .016;
    let vy = -(7.4 + Math.random() * 2.2);
    if (sideLaunch) {
      const fromLeft = Math.random() > .5;
      startX = fromLeft ? -8 : width + 8;
      startY = height * (.48 + Math.random() * .28);
      vx = fromLeft ? 4.2 + Math.random() * 1.4 : -(4.2 + Math.random() * 1.4);
      vy = -(3.7 + Math.random() * 2.2);
    }
    rockets.push({ x: startX, y: startY, vx, vy, targetX: x, targetY: Math.min(y, height * .77), color, shape, mini, trail: [] });
    playNoise(.018, .28, false);
  }

  function openingVolley() {
    const marks = [
      [.13, .38], [.81, .3], [.52, .19], [.31, .5], [.7, .47], [.91, .57]
    ];
    marks.forEach(([x, y], index) => {
      later(() => launchFirework(width * x, height * y), index * 180);
    });
  }

  function drawBackground(now) {
    for (const star of stars) {
      const alpha = .16 + (Math.sin(now * star.rate + star.phase) + 1) * .28;
      const x = (star.x + parallaxX * .18 + width) % width;
      const y = (star.y + parallaxY * .18 + height) % height;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(x, y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const dust of goldDust) {
      const wave = Math.sin(now * .0007 + dust.phase);
      const travel = (now * .008 * dust.drift) % height;
      const y = (dust.y - travel + height) % height;
      ctx.globalAlpha = .17 + (wave + 1) * .19;
      ctx.fillStyle = '#ffd584';
      ctx.beginPath();
      ctx.arc(dust.x + Math.cos(now * .0003 + dust.phase) * 8, y, dust.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRockets(step) {
    for (let index = rockets.length - 1; index >= 0; index -= 1) {
      const rocket = rockets[index];
      rocket.trail.push({ x: rocket.x, y: rocket.y });
      if (rocket.trail.length > 9) rocket.trail.shift();
      rocket.x += rocket.vx * step;
      rocket.y += rocket.vy * step;
      rocket.vy += .045 * step;
      ctx.lineWidth = rocket.mini ? 1.5 : 2.1;
      ctx.strokeStyle = rocket.color;
      ctx.globalAlpha = .78;
      ctx.beginPath();
      rocket.trail.forEach((point, trailIndex) => {
        if (trailIndex === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.lineTo(rocket.x, rocket.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff9e2';
      ctx.shadowColor = rocket.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(rocket.x, rocket.y, rocket.mini ? 1.9 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      const arrived = rocket.y <= rocket.targetY || rocket.vy >= -.5 || (Math.abs(rocket.x - rocket.targetX) < 20 && rocket.y < height * .45);
      if (arrived) {
        burst(rocket.x, rocket.y, rocket.shape, rocket.color, rocket.mini ? .52 : 1);
        if (rocket.shape === 'double' && !rocket.mini) {
          const secondColor = colors[Math.floor(Math.random() * colors.length)];
          burst(rocket.x + (Math.random() - .5) * 22, rocket.y + 5, 'circle', secondColor, .44);
        }
        playNoise(rocket.mini ? .045 : .095, rocket.mini ? .3 : .62, true);
        rockets.splice(index, 1);
      }
    }
  }

  function drawParticles(step) {
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.px = particle.x;
      particle.py = particle.y;
      particle.x += particle.vx * step;
      particle.y += particle.vy * step;
      const friction = Math.pow(particle.drag, step);
      particle.vx *= friction;
      particle.vy = particle.vy * friction + particle.gravity * step;
      particle.rotation += particle.spin * step;
      particle.life -= step;
      if (particle.life <= 0 || particle.y > height + 100) {
        particles.splice(index, 1);
        continue;
      }
      const alpha = Math.min(1, particle.life / Math.min(25, particle.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.strokeStyle = particle.color;
      if (particle.kind === 'smoke') {
        const swell = 1 + (1 - particle.life / particle.maxLife) * 1.4;
        ctx.globalAlpha = alpha * .3;
        ctx.fillStyle = particle.color;
        ctx.shadowColor = particle.color;
        ctx.shadowBlur = particle.size * 1.5;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * swell, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else if (particle.kind === 'confetti') {
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rotation);
        ctx.fillRect(-particle.size, -particle.size * .48, particle.size * 2.2, particle.size * .92);
        ctx.restore();
      } else {
        ctx.lineWidth = Math.max(.65, particle.size * .7);
        ctx.beginPath();
        ctx.moveTo(particle.px, particle.py);
        ctx.lineTo(particle.x, particle.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * .47, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRocketTrail(now) {
    if (now - lastRocketTrail < 32) return;
    lastRocketTrail = now;
    const bounds = launchRocket.getBoundingClientRect();
    const x = bounds.left + bounds.width * .5;
    const y = bounds.top + bounds.height * .78;
    for (let index = 0; index < 2; index += 1) {
      addParticle(x + (Math.random() - .5) * 15, y + Math.random() * 8, {
        angle: Math.PI / 2 + (Math.random() - .5) * .9,
        speed: Math.random() * .7 + .35,
        life: Math.random() * 25 + 28,
        size: Math.random() * 5 + 4,
        color: Math.random() > .5 ? 'rgba(211, 214, 231, .7)' : 'rgba(255, 219, 169, .65)',
        kind: 'smoke', gravity: -.012, drag: .985
      });
    }
    for (let index = 0; index < 3; index += 1) {
      addParticle(x + (Math.random() - .5) * 10, y, {
        angle: Math.PI / 2 + (Math.random() - .5) * .62,
        speed: Math.random() * 2.4 + 1,
        life: Math.random() * 20 + 19,
        size: Math.random() * 2.5 + 1.2,
        color: Math.random() > .45 ? '#ffd474' : '#ff8c72',
        gravity: .025, drag: .97
      });
    }
  }

  function confettiBurst() {
    const count = 110 + intensity * 38;
    for (let index = 0; index < count; index += 1) {
      addParticle(Math.random() * width, -Math.random() * height * .35, {
        angle: Math.PI / 2 + (Math.random() - .5) * .85,
        speed: Math.random() * 3.1 + 1.1,
        life: Math.random() * 120 + 100,
        size: Math.random() * 5 + 2.8,
        color: colors[Math.floor(Math.random() * colors.length)],
        kind: 'confetti', gravity: .035, drag: .995
      });
    }
  }

  function animate(now) {
    const delta = Math.min(38, now - (lastFrame || now));
    const step = Math.max(.3, delta / 16.667);
    lastFrame = now;
    ctx.clearRect(0, 0, width, height);
    drawBackground(now);
    drawRockets(step);
    if (phase === 'rocket-flight') drawRocketTrail(now);
    drawParticles(step);

    if (fireworksEnabled && (phase === 'celebrating' || phase === 'final') && !reducedMotion.matches) {
      const chance = delta / (1800 / intensity);
      if (Math.random() < chance) {
        const targetY = height * (.16 + Math.random() * .43);
        launchFirework(Math.random() * width, targetY);
      }
      if (phase === 'final' && now - lastConfetti > 5200 / intensity) {
        confettiBurst();
        lastConfetti = now;
      }
    }
    window.requestAnimationFrame(animate);
  }

  function typeText(element, text, speed, complete) {
    let index = 0;
    element.textContent = '';
    function step() {
      if (index >= text.length) {
        element.classList.remove('is-typing');
        if (complete) complete();
        return;
      }
      element.classList.add('is-typing');
      element.textContent += text[index];
      const pause = /[,.;!]/.test(text[index]) ? speed * 5 : speed;
      index += 1;
      later(step, pause);
    }
    step();
  }

  function finishGreeting() {
    phase = 'final';
    stage.classList.add('greeting-live');
    status.textContent = 'Happy New Year 2027! Your greeting is ready.';
    confettiBurst();
    lastConfetti = performance.now();
    startQuoteCycle();
  }

  function beginMessages() {
    typeText(firstMessage, firstMessageCopy, 18, () => {
      typeText(secondMessage, secondMessageCopy, 18, finishGreeting);
    });
  }

  function triggerShockwave(x, y) {
    shockwave.classList.remove('is-active');
    shockwave.style.left = `${x}px`;
    shockwave.style.top = `${y}px`;
    shockwave.style.setProperty('--shock-scale', `${Math.max(width, height) / 15}`);
    void shockwave.offsetWidth;
    shockwave.classList.add('is-active');
  }

  function startCelebration() {
    if (phase !== 'idle') return;
    cancelTimers();
    clearQuoteCycle();
    const explosionX = width * .56;
    const explosionY = height * .14;
    const rocketBounds = launchRocket.getBoundingClientRect();
    const flightX = explosionX - (rocketBounds.left + rocketBounds.width / 2);
    const flightY = explosionY - (rocketBounds.top + rocketBounds.height / 2);
    launchRocket.style.setProperty('--rocket-flight-x', `${flightX}px`);
    launchRocket.style.setProperty('--rocket-flight-y', `${flightY}px`);
    launchRocket.style.setProperty('--rocket-mid-x', `${flightX * .68}px`);
    launchRocket.style.setProperty('--rocket-mid-y', `${flightY * .68}px`);
    phase = 'rocket-flight';
    rocketExploded = false;
    launchButton.disabled = true;
    stage.classList.add('has-launched', 'rocket-flight');
    launchRocket.classList.remove('is-flying', 'has-flown');
    void launchRocket.offsetWidth;
    launchRocket.classList.add('is-flying');
    intro.classList.add('is-launching');
    status.textContent = 'Your rocket is carrying a New Year wish into the sky.';
    playNoise(.035, .62, false);
    later(() => {
      rocketExploded = true;
      stage.classList.remove('rocket-flight');
      launchRocket.classList.remove('is-flying');
      launchRocket.classList.add('has-flown');
      triggerShockwave(explosionX, explosionY);
      launchExplosion(explosionX, explosionY);
      openingVolley();
      confettiBurst();
      playNoise(.14, .75, true);
      stage.classList.add('is-celebrating');
      phase = 'celebrating';
      status.textContent = 'The rocket burst into a sky full of color.';
      later(() => {
        stage.classList.add('show-reveal');
        status.textContent = 'Your Happy New Year greeting is opening.';
        later(beginMessages, 950);
      }, 750);
    }, reducedMotion.matches ? 100 : 2300);
  }

  function resetCelebration() {
    cancelTimers();
    clearQuoteCycle();
    particles.length = 0;
    rockets.length = 0;
    phase = 'idle';
    rocketExploded = false;
    stage.classList.remove('is-celebrating', 'show-reveal', 'greeting-live', 'has-launched', 'rocket-flight');
    intro.classList.remove('is-launching');
    launchRocket.classList.remove('is-flying', 'has-flown');
    shockwave.classList.remove('is-active');
    launchButton.disabled = false;
    firstMessage.textContent = '';
    secondMessage.textContent = '';
    firstMessage.classList.remove('is-typing');
    secondMessage.classList.remove('is-typing');
    quoteText.textContent = quotes[0];
    quoteText.classList.remove('is-entering', 'is-leaving');
    lastConfetti = 0;
    status.textContent = 'A special New Year greeting is waiting for you.';
  }

  function skipToFinale() {
    if (phase === 'final') return;
    if (phase === 'idle') startCelebration();
    cancelTimers();
    clearQuoteCycle();
    if (!rocketExploded) {
      const explosionX = width * .56;
      const explosionY = height * .14;
      rocketExploded = true;
      triggerShockwave(explosionX, explosionY);
      launchExplosion(explosionX, explosionY);
      openingVolley();
      confettiBurst();
      playNoise(.14, .75, true);
    }
    phase = 'final';
    stage.classList.remove('rocket-flight');
    stage.classList.add('is-celebrating', 'has-launched', 'show-reveal', 'greeting-live');
    intro.classList.add('is-launching');
    launchRocket.classList.remove('is-flying');
    launchRocket.classList.add('has-flown');
    launchButton.disabled = true;
    firstMessage.classList.remove('is-typing');
    secondMessage.classList.remove('is-typing');
    firstMessage.textContent = firstMessageCopy;
    secondMessage.textContent = secondMessageCopy;
    status.textContent = 'Your Happy New Year greeting is ready.';
    startQuoteCycle();
    lastConfetti = performance.now();
  }

  function toggleSound() {
    if (!soundEnabled) {
      const available = prepareSound();
      if (!available) {
        status.textContent = 'Sound is not available in this browser.';
        return;
      }
      soundEnabled = true;
      soundLabel.textContent = 'SOUND ON';
      soundButton.setAttribute('aria-label', 'Turn sound off');
      soundButton.setAttribute('aria-pressed', 'true');
      soundButton.classList.add('is-on');
      playNoise(.045, .28, false);
    } else {
      soundEnabled = false;
      soundLabel.textContent = 'SOUND OFF';
      soundButton.setAttribute('aria-label', 'Turn sound on');
      soundButton.setAttribute('aria-pressed', 'false');
      soundButton.classList.remove('is-on');
    }
  }

  function toggleFireworks() {
    fireworksEnabled = !fireworksEnabled;
    fireworksButton.classList.toggle('is-on', fireworksEnabled);
    fireworksButton.setAttribute('aria-pressed', String(fireworksEnabled));
    fireworksButton.setAttribute('aria-label', fireworksEnabled ? 'Turn fireworks off' : 'Turn fireworks on');
    fireworksButton.title = fireworksEnabled ? 'Turn fireworks off' : 'Turn fireworks on';
    fireworksLabel.textContent = fireworksEnabled ? 'FIREWORKS ON' : 'FIREWORKS OFF';
    if (!fireworksEnabled) rockets.length = 0;
    status.textContent = fireworksEnabled ? 'Fireworks are on.' : 'Fireworks are off.';
  }

  function toggleControls() {
    const showButtons = stage.classList.contains('buttons-hidden');
    stage.classList.toggle('buttons-hidden', !showButtons);
    [controlDock, openingActions, replayButton].forEach((element) => {
      element.inert = !showButtons;
      element.setAttribute('aria-hidden', String(!showButtons));
    });
    controlsToggle.setAttribute('aria-expanded', String(showButtons));
    controlsToggle.setAttribute('aria-label', showButtons ? 'Hide Buttons' : 'Show Buttons');
    controlsToggle.title = showButtons ? 'Hide Buttons' : 'Show Buttons';
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      status.textContent = 'Fullscreen is not available in this browser.';
    }
  }

  function updateFullscreenControl() {
    const isFullscreen = Boolean(document.fullscreenElement);
    fullscreenButton.setAttribute('aria-label', isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen');
    fullscreenButton.title = isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen';
    fullscreenLabel.textContent = isFullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
  }

  function targetIsControl(target) {
    return Boolean(target.closest('button, input, label, .control-dock'));
  }

  function handlePointerMove(event) {
    parallaxX = ((event.clientX / width) - .5) * 22;
    parallaxY = ((event.clientY / height) - .5) * 18;
    stage.style.setProperty('--parallax-x', `${parallaxX}px`);
    stage.style.setProperty('--parallax-y', `${parallaxY}px`);
    const now = performance.now();
    if (!targetIsControl(event.target) && now - lastPointerSparkle > 34) {
      lastPointerSparkle = now;
      addParticle(event.clientX, event.clientY, { angle: Math.random() * Math.PI * 2, speed: Math.random() * 1.2 + .3, life: 22 + Math.random() * 16, size: Math.random() * 1.8 + .7, color: Math.random() > .35 ? '#ffe5a3' : '#b9a2ff', gravity: 0, drag: .94 });
    }
  }

  function handlePointerDown(event) {
    if (targetIsControl(event.target) || event.button > 0) return;
    launchFirework(event.clientX, event.clientY, { mini: true, shape: 'circle' });
  }

  intensitySlider.addEventListener('input', () => {
    intensity = Number(intensitySlider.value);
    intensityValue.textContent = `${intensity}×`;
    status.textContent = `Fireworks intensity ${intensity} of 3.`;
  });
  launchButton.addEventListener('click', startCelebration);
  skipAnimationButton.addEventListener('click', skipToFinale);
  replayButton.addEventListener('click', resetCelebration);
  soundButton.addEventListener('click', toggleSound);
  fireworksButton.addEventListener('click', toggleFireworks);
  controlsToggle.addEventListener('click', toggleControls);
  fullscreenButton.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFullscreenControl);
  stage.addEventListener('pointermove', handlePointerMove, { passive: true });
  stage.addEventListener('pointerdown', handlePointerDown, { passive: true });
  window.addEventListener('resize', resize, { passive: true });

  makeLetters(titleLetters, 'HAPPY NEW YEAR', 0, 78);
  makeLetters(yearLetters, '2027!', 1240, 175);
  resize();
  window.requestAnimationFrame(animate);
})();
