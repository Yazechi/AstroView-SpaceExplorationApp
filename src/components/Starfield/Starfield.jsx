import { useEffect, useRef } from 'react';
import './Starfield.css';

const STAR_LAYERS = [
  { count: 140, radius: [0.5, 1.1], alpha: [0.22, 0.55], parallax: 0.04, speed: [0.35, 0.85] },
  { count: 75, radius: [0.9, 1.6], alpha: [0.38, 0.78], parallax: 0.09, speed: [0.45, 1.1] },
  { count: 28, radius: [1.3, 2.2], alpha: [0.55, 0.96], parallax: 0.16, speed: [0.6, 1.35] },
];

// Subtle astronomical color temperatures: blue-white, neutral white, warm amber
const STAR_COLORS = [
  [210, 228, 255],
  [234, 242, 255],
  [186, 218, 255],
  [248, 250, 252],
  [255, 226, 184],
];

function createStars(width, height) {
  const stars = [];
  for (const layer of STAR_LAYERS) {
    for (let i = 0; i < layer.count; i += 1) {
      const color = STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)];
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: layer.radius[0] + Math.random() * (layer.radius[1] - layer.radius[0]),
        baseAlpha: layer.alpha[0] + Math.random() * (layer.alpha[1] - layer.alpha[0]),
        parallax: layer.parallax,
        twinkleSpeed: layer.speed[0] + Math.random() * (layer.speed[1] - layer.speed[0]),
        phase: Math.random() * Math.PI * 2,
        color,
      });
    }
  }
  return stars;
}

function drawMilkyWayBand(ctx, width, height) {
  ctx.save();
  ctx.translate(width * 0.5, height * 0.45);
  ctx.rotate(-0.42);
  const bandRadius = Math.max(width, height) * 0.95;
  const bandHeight = Math.max(height * 0.34, 220);

  const grad = ctx.createLinearGradient(0, -bandHeight, 0, bandHeight);
  grad.addColorStop(0, 'rgba(14, 116, 144, 0)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.025)');
  grad.addColorStop(0.5, 'rgba(186, 222, 255, 0.055)');
  grad.addColorStop(0.65, 'rgba(245, 166, 35, 0.018)');
  grad.addColorStop(1, 'rgba(14, 116, 144, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(-bandRadius, -bandHeight, bandRadius * 2, bandHeight * 2);
  ctx.restore();
}

function Starfield() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let stars = [];
    let scrollY = window.scrollY;
    let scrollDirty = true;
    let rafId = null;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = createStars(width, height);
      scrollDirty = true;
    };

    const renderFrame = (timeSec) => {
      ctx.clearRect(0, 0, width, height);
      drawMilkyWayBand(ctx, width, height);

      const offsetY = scrollY;
      for (let i = 0; i < stars.length; i += 1) {
        const star = stars[i];
        let y = (star.y - offsetY * star.parallax) % height;
        if (y < 0) y += height;

        const twinkle = reducedMotion
          ? 1
          : 0.7 + 0.3 * Math.sin(timeSec * star.twinkleSpeed + star.phase);
        const alpha = star.baseAlpha * twinkle;
        const [r, g, b] = star.color;

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(star.x, y, star.r, 0, Math.PI * 2);
        ctx.fill();

        if (star.r > 1.75) {
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(star.x, y, star.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      scrollDirty = false;
    };

    const loop = (now) => {
      renderFrame(now * 0.001);
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    };

    const scheduleStaticDraw = () => {
      if (reducedMotion && rafId === null && scrollDirty) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          renderFrame(0);
        });
      }
    };

    const handleScroll = () => {
      scrollY = window.scrollY;
      scrollDirty = true;
      scheduleStaticDraw();
    };

    const handleResize = () => {
      resize();
      if (reducedMotion) {
        renderFrame(0);
      }
    };

    const handleMotionChange = (event) => {
      reducedMotion = event.matches;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (reducedMotion) {
        renderFrame(0);
      } else {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    resize();
    if (reducedMotion) {
      renderFrame(0);
    } else {
      rafId = window.requestAnimationFrame(loop);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener('change', handleMotionChange);
    } else {
      motionQuery.addListener(handleMotionChange);
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (motionQuery.removeEventListener) {
        motionQuery.removeEventListener('change', handleMotionChange);
      } else {
        motionQuery.removeListener(handleMotionChange);
      }
    };
  }, []);

  return <canvas ref={canvasRef} className="starfield" aria-hidden="true" />;
}

export default Starfield;
