"use client";

import { useEffect, useRef, useState, useCallback } from "react";

interface Point {
  x: number;
  y: number;
}

interface Missile {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  active: boolean;
  isEnemy: boolean;
  trail: Point[];
  angle: number;
}

interface Explosion {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  active: boolean;
  alpha: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  active: boolean;
}

interface City {
  x: number;
  y: number;
  active: boolean;
  destroyed: boolean;
}

interface Base {
  x: number;
  y: number;
  active: boolean;
}

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
}

export default function DefconGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<"start" | "playing" | "gameover">("start");
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [citiesRemaining, setCitiesRemaining] = useState(6);
  const [screenShake, setScreenShake] = useState(0);
  const [flashAlpha, setFlashAlpha] = useState(0);

  const missilesRef = useRef<Missile[]>([]);
  const explosionsRef = useRef<Explosion[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const citiesRef = useRef<City[]>([]);
  const basesRef = useRef<Base[]>([]);
  const starsRef = useRef<Star[]>([]);
  const animationRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const waveTimerRef = useRef<number>(0);
  const enemiesSpawnedRef = useRef<number>(0);
  const enemiesPerWaveRef = useRef<number>(5);
  const scoreRef = useRef(0);
  const waveRef = useRef(1);
  const citiesRefState = useRef(6);
  const gameStateRef = useRef<"start" | "playing" | "gameover">("start");

  const CANVAS_WIDTH = 1200;
  const CANVAS_HEIGHT = 800;

  const initGame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.width;
    const height = canvas.height;

    // Initialize stars
    starsRef.current = Array.from({ length: 150 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 1.5 + 0.5,
      alpha: Math.random() * 0.8 + 0.2,
    }));

    // Initialize cities (6 cities at bottom)
    const citySpacing = width / 7;
    citiesRef.current = Array.from({ length: 6 }, (_, i) => ({
      x: citySpacing * (i + 1),
      y: height - 40,
      active: true,
      destroyed: false,
    }));

    // Initialize 3 missile bases
    const baseSpacing = width / 4;
    basesRef.current = [
      { x: baseSpacing, y: height - 30, active: true },
      { x: baseSpacing * 2, y: height - 30, active: true },
      { x: baseSpacing * 3, y: height - 30, active: true },
    ];

    missilesRef.current = [];
    explosionsRef.current = [];
    particlesRef.current = [];
    scoreRef.current = 0;
    waveRef.current = 1;
    citiesRefState.current = 6;
    enemiesSpawnedRef.current = 0;
    enemiesPerWaveRef.current = 5;
    waveTimerRef.current = 0;

    setScore(0);
    setWave(1);
    setCitiesRemaining(6);
    setGameState("playing");
    gameStateRef.current = "playing";
  }, []);

  const spawnEnemyMissile = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.width;
    const height = canvas.height;

    // Target either a city or a base
    const targets = [
      ...citiesRef.current.filter((c) => c.active).map((c) => ({ x: c.x, y: c.y })),
      ...basesRef.current.filter((b) => b.active).map((b) => ({ x: b.x, y: b.y })),
    ];

    if (targets.length === 0) return;

    const target = targets[Math.floor(Math.random() * targets.length)];
    const startX = Math.random() * width;
    const startY = -20;

    const angle = Math.atan2(target.y - startY, target.x - startX);
    const speed = 0.8 + waveRef.current * 0.15 + Math.random() * 0.3;

    missilesRef.current.push({
      x: startX,
      y: startY,
      targetX: target.x,
      targetY: target.y,
      speed,
      active: true,
      isEnemy: true,
      trail: [{ x: startX, y: startY }],
      angle,
    });

    enemiesSpawnedRef.current++;
  }, []);

  const launchCounterMissile = useCallback((targetX: number, targetY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || gameStateRef.current !== "playing") return;

    // Find nearest active base
    const activeBases = basesRef.current.filter((b) => b.active);
    if (activeBases.length === 0) return;

    let nearestBase = activeBases[0];
    let minDist = Math.hypot(nearestBase.x - targetX, nearestBase.y - targetY);

    for (const base of activeBases) {
      const dist = Math.hypot(base.x - targetX, base.y - targetY);
      if (dist < minDist) {
        minDist = dist;
        nearestBase = base;
      }
    }

    const angle = Math.atan2(targetY - nearestBase.y, targetX - nearestBase.x);
    const speed = 3 + Math.random() * 0.5;

    missilesRef.current.push({
      x: nearestBase.x,
      y: nearestBase.y,
      targetX,
      targetY,
      speed,
      active: true,
      isEnemy: false,
      trail: [{ x: nearestBase.x, y: nearestBase.y }],
      angle,
    });
  }, []);

  const createExplosion = useCallback((x: number, y: number, isBig: boolean = false) => {
    const maxRadius = isBig ? 120 : 80;
    const duration = isBig ? 1500 : 1000;

    explosionsRef.current.push({
      x,
      y,
      radius: 5,
      maxRadius,
      active: true,
      alpha: 1,
    });

    // Screen shake
    if (isBig) {
      setScreenShake(15);
      setFlashAlpha(0.3);
    } else {
      setScreenShake(8);
    }

    // Particle effects
    const particleCount = isBig ? 30 : 15;
    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount + Math.random() * 0.5;
      const speed = 2 + Math.random() * 4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        active: true,
      });
    }
  }, []);

  const checkCollisions = useCallback(() => {
    const explosions = explosionsRef.current;
    const missiles = missilesRef.current;

    for (const explosion of explosions) {
      if (!explosion.active) continue;

      for (const missile of missiles) {
        if (!missile.active || !missile.isEnemy) continue;

        const dist = Math.hypot(missile.x - explosion.x, missile.y - explosion.y);
        if (dist < explosion.radius + 10) {
          missile.active = false;
          scoreRef.current += 25;
          setScore(scoreRef.current);
          createExplosion(missile.x, missile.y, false);

          // Check for MIRV - split into 3 warheads
          if (Math.random() < 0.15 + waveRef.current * 0.03) {
            const targets = [
              ...citiesRef.current.filter((c) => c.active).map((c) => ({ x: c.x, y: c.y })),
              ...basesRef.current.filter((b) => b.active).map((b) => ({ x: b.x, y: b.y })),
            ];
            if (targets.length > 0) {
              for (let i = 0; i < 3; i++) {
                const target = targets[Math.floor(Math.random() * targets.length)];
                const angle = Math.atan2(target.y - missile.y, target.x - missile.x);
                const spreadAngle = angle + (Math.random() - 0.5) * 0.8;
                const speed = 1.2 + waveRef.current * 0.1;

                missiles.push({
                  x: missile.x,
                  y: missile.y,
                  targetX: target.x,
                  targetY: target.y,
                  speed,
                  active: true,
                  isEnemy: true,
                  trail: [{ x: missile.x, y: missile.y }],
                  angle: spreadAngle,
                });
              }
            }
          }
        }
      }
    }
  }, [createExplosion]);

  const updateGame = useCallback(
    (deltaTime: number) => {
      if (gameStateRef.current !== "playing") return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const width = canvas.width;
      const height = canvas.height;

      // Wave management
      waveTimerRef.current += deltaTime;
      const spawnInterval = Math.max(800, 2000 - waveRef.current * 150);

      if (waveTimerRef.current > spawnInterval && enemiesSpawnedRef.current < enemiesPerWaveRef.current) {
        spawnEnemyMissile();
        waveTimerRef.current = 0;
      }

      // Check if wave is complete
      if (enemiesSpawnedRef.current >= enemiesPerWaveRef.current && missilesRef.current.filter((m) => m.isEnemy && m.active).length === 0) {
        waveRef.current++;
        setWave(waveRef.current);
        enemiesSpawnedRef.current = 0;
        enemiesPerWaveRef.current = 5 + waveRef.current * 2;
        waveTimerRef.current = 0;
      }

      // Update missiles
      for (const missile of missilesRef.current) {
        if (!missile.active) continue;

        missile.trail.push({ x: missile.x, y: missile.y });
        if (missile.trail.length > 15) missile.trail.shift();

        missile.x += Math.cos(missile.angle) * missile.speed;
        missile.y += Math.sin(missile.angle) * missile.speed;

        // Check if enemy missile reached target
        if (missile.isEnemy) {
          const distToTarget = Math.hypot(missile.x - missile.targetX, missile.y - missile.targetY);
          if (distToTarget < 15) {
            missile.active = false;
            createExplosion(missile.x, missile.y, true);

            // Destroy city or base
            for (const city of citiesRef.current) {
              if (city.active && Math.hypot(city.x - missile.x, city.y - missile.y) < 30) {
                city.active = false;
                city.destroyed = true;
                citiesRefState.current--;
                setCitiesRemaining(citiesRefState.current);

                if (citiesRefState.current <= 0) {
                  gameStateRef.current = "gameover";
                  setGameState("gameover");
                }
                break;
              }
            }

            for (const base of basesRef.current) {
              if (base.active && Math.hypot(base.x - missile.x, base.y - missile.y) < 25) {
                base.active = false;
                createExplosion(base.x, base.y, true);
                break;
              }
            }
          }
        } else {
          // Counter-missile reached target area
          const distToTarget = Math.hypot(missile.x - missile.targetX, missile.y - missile.targetY);
          if (distToTarget < 10) {
            missile.active = false;
            createExplosion(missile.x, missile.y, true);
          }
        }
      }

      // Remove inactive missiles
      missilesRef.current = missilesRef.current.filter((m) => m.active || m.trail.length > 0);

      // Update explosions
      for (const explosion of explosionsRef.current) {
        if (!explosion.active) continue;

        const expansionRate = 2.5;
        explosion.radius += expansionRate;
        explosion.alpha = 1 - explosion.radius / explosion.maxRadius;

        if (explosion.radius >= explosion.maxRadius) {
          explosion.active = false;
        }
      }

      // Remove inactive explosions
      explosionsRef.current = explosionsRef.current.filter((e) => e.active);

      // Update particles
      for (const particle of particlesRef.current) {
        if (!particle.active) continue;

        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += 0.1; // gravity
        particle.alpha -= 0.02;

        if (particle.alpha <= 0) {
          particle.active = false;
        }
      }

      particlesRef.current = particlesRef.current.filter((p) => p.active);

      // Check collisions
      checkCollisions();

      // Decay screen shake
      if (screenShake > 0) {
        setScreenShake((prev) => Math.max(0, prev - 0.5));
      }

      // Decay flash
      if (flashAlpha > 0) {
        setFlashAlpha((prev) => Math.max(0, prev - 0.02));
      }
    },
    [checkCollisions, createExplosion, spawnEnemyMissile, screenShake, flashAlpha]
  );

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Apply screen shake
    ctx.save();
    if (screenShake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * screenShake * 2,
        (Math.random() - 0.5) * screenShake * 2
      );
    }

    // Clear and draw background
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);

    // Draw grid pattern (radar feel)
    ctx.strokeStyle = "rgba(0, 255, 0, 0.03)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Draw stars
    for (const star of starsRef.current) {
      ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw cities
    for (const city of citiesRef.current) {
      if (city.destroyed) continue;

      ctx.save();
      ctx.shadowColor = city.active ? "#0ff" : "#f00";
      ctx.shadowBlur = city.active ? 15 : 5;

      // City shape - geometric building silhouette
      ctx.fillStyle = city.active ? "#0ff" : "#f00";
      ctx.beginPath();
      // Main building
      ctx.rect(city.x - 15, city.y - 25, 30, 25);
      // Left tower
      ctx.rect(city.x - 20, city.y - 35, 10, 35);
      // Right tower
      ctx.rect(city.x + 10, city.y - 35, 10, 35);
      // Center spire
      ctx.rect(city.x - 3, city.y - 45, 6, 45);
      ctx.fill();

      ctx.restore();
    }

    // Draw missile bases
    for (const base of basesRef.current) {
      if (!base.active) continue;

      ctx.save();
      ctx.shadowColor = "#00f";
      ctx.shadowBlur = 10;

      ctx.fillStyle = "#44f";
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - 20);
      ctx.lineTo(base.x - 15, base.y + 5);
      ctx.lineTo(base.x + 15, base.y + 5);
      ctx.closePath();
      ctx.fill();

      // Base platform
      ctx.fillStyle = "#22a";
      ctx.fillRect(base.x - 20, base.y + 5, 40, 8);

      ctx.restore();
    }

    // Draw enemy missiles
    for (const missile of missilesRef.current) {
      if (!missile.isEnemy || !missile.active) continue;

      // Draw trail
      ctx.save();
      ctx.shadowColor = "#f00";
      ctx.shadowBlur = 20;
      ctx.strokeStyle = "#f00";
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (missile.trail.length > 0) {
        ctx.moveTo(missile.trail[0].x, missile.trail[0].y);
        for (const point of missile.trail) {
          ctx.lineTo(point.x, point.y);
        }
        ctx.lineTo(missile.x, missile.y);
      }
      ctx.stroke();

      // Missile head
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(missile.x, missile.y, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Draw counter-missiles
    for (const missile of missilesRef.current) {
      if (missile.isEnemy || !missile.active) continue;

      // Draw trail
      ctx.save();
      ctx.shadowColor = "#0ff";
      ctx.shadowBlur = 20;
      ctx.strokeStyle = "#0ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (missile.trail.length > 0) {
        ctx.moveTo(missile.trail[0].x, missile.trail[0].y);
        for (const point of missile.trail) {
          ctx.lineTo(point.x, point.y);
        }
        ctx.lineTo(missile.x, missile.y);
      }
      ctx.stroke();

      // Missile head
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(missile.x, missile.y, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Draw explosions
    for (const explosion of explosionsRef.current) {
      if (!explosion.active) continue;

      ctx.save();
      const gradient = ctx.createRadialGradient(
        explosion.x,
        explosion.y,
        0,
        explosion.x,
        explosion.y,
        explosion.radius
      );
      gradient.addColorStop(0, `rgba(255, 255, 255, ${explosion.alpha})`);
      gradient.addColorStop(0.2, `rgba(255, 200, 50, ${explosion.alpha * 0.9})`);
      gradient.addColorStop(0.5, `rgba(255, 100, 0, ${explosion.alpha * 0.7})`);
      gradient.addColorStop(0.8, `rgba(200, 0, 0, ${explosion.alpha * 0.4})`);
      gradient.addColorStop(1, "rgba(100, 0, 0, 0)");

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(explosion.x, explosion.y, explosion.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Draw particles
    for (const particle of particlesRef.current) {
      if (!particle.active) continue;

      ctx.fillStyle = `rgba(255, ${150 + Math.random() * 100}, 50, ${particle.alpha})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Screen flash overlay
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }
  }, [screenShake, flashAlpha]);

  const gameLoop = useCallback(
    (timestamp: number) => {
      const deltaTime = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      updateGame(deltaTime);
      render();

      animationRef.current = requestAnimationFrame(gameLoop);
    },
    [updateGame, render]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (gameStateRef.current !== "playing") return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      const targetX = (e.clientX - rect.left) * scaleX;
      const targetY = (e.clientY - rect.top) * scaleY;

      launchCounterMissile(targetX, targetY);
    },
    [launchCounterMissile]
  );

  const handleTouch = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      if (gameStateRef.current !== "playing") return;
      e.preventDefault();

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      const touch = e.touches[0];
      const targetX = (touch.clientX - rect.left) * scaleX;
      const targetY = (touch.clientY - rect.top) * scaleY;

      launchCounterMissile(targetX, targetY);
    },
    [launchCounterMissile]
  );

  useEffect(() => {
    if (gameState === "playing") {
      initGame();
      lastTimeRef.current = performance.now();
      animationRef.current = requestAnimationFrame(gameLoop);
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [gameState, initGame, gameLoop]);

  useEffect(() => {
    if (gameState === "start") {
      // Initial render for background
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx && canvas) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [gameState]);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#000",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Courier New', Courier, monospace",
        color: "#0f0",
        padding: "20px",
        boxSizing: "border-box",
      }}
    >
      {/* Scanline overlay */}
      <style>{`
        .scanlines {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          background: repeating-linear-gradient(
            0deg,
            rgba(0, 0, 0, 0.15),
            rgba(0, 0, 0, 0.15) 1px,
            transparent 1px,
            transparent 2px
          );
          z-index: 1000;
        }
      `}</style>
      <div className="scanlines" />

      {/* HUD */}
      <div
        style={{
          width: "100%",
          maxWidth: "1200px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "15px 30px",
          backgroundColor: "rgba(0, 20, 0, 0.8)",
          border: "2px solid #0f0",
          borderRadius: "4px",
          marginBottom: "10px",
          boxShadow: "0 0 20px rgba(0, 255, 0, 0.3)",
        }}
      >
        <div style={{ fontSize: "18px", fontWeight: "bold" }}>
          SCORE: <span style={{ color: "#0ff" }}>{score.toString().padStart(6, "0")}</span>
        </div>
        <div style={{ fontSize: "18px", fontWeight: "bold" }}>
          WAVE: <span style={{ color: "#ff0" }}>{wave}</span>
        </div>
        <div style={{ fontSize: "18px", fontWeight: "bold" }}>
          CITIES: <span style={{ color: citiesRemaining > 2 ? "#0f0" : "#f00" }}>{citiesRemaining}/6</span>
        </div>
      </div>

      {/* Game Canvas */}
      <div
        style={{
          position: "relative",
          border: "3px solid #0f0",
          borderRadius: "4px",
          boxShadow: "0 0 30px rgba(0, 255, 0, 0.4), inset 0 0 50px rgba(0, 255, 0, 0.1)",
          overflow: "hidden",
        }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onClick={handleClick}
          onTouchStart={handleTouch}
          style={{
            display: "block",
            cursor: gameState === "playing" ? "crosshair" : "default",
            maxWidth: "100%",
            height: "auto",
          }}
        />

        {/* Start Screen Overlay */}
        {gameState === "start" && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(0, 0, 0, 0.8)",
            }}
          >
            <h1
              style={{
                fontSize: "64px",
                color: "#f00",
                textShadow: "0 0 30px #f00, 0 0 60px #f00",
                marginBottom: "20px",
                letterSpacing: "10px",
              }}
            >
              DEFCON
            </h1>
            <p
              style={{
                color: "#0ff",
                fontSize: "18px",
                marginBottom: "40px",
                textAlign: "center",
                maxWidth: "500px",
                lineHeight: "1.6",
              }}
            >
              DEFEND YOUR CITIES FROM INCOMING NUCLEAR MISSILES
              <br />
              CLICK OR TAP TO LAUNCH COUNTER-MISSILES
            </p>
            <button
              onClick={() => setGameState("playing")}
              style={{
                padding: "15px 50px",
                fontSize: "24px",
                fontFamily: "'Courier New', Courier, monospace",
                backgroundColor: "transparent",
                color: "#0f0",
                border: "3px solid #0f0",
                borderRadius: "4px",
                cursor: "pointer",
                textShadow: "0 0 10px #0f0",
                boxShadow: "0 0 20px rgba(0, 255, 0, 0.3)",
                transition: "all 0.2s",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = "#0f0";
                e.currentTarget.style.color = "#000";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.color = "#0f0";
              }}
            >
              START GAME
            </button>
          </div>
        )}

        {/* Game Over Overlay */}
        {gameState === "gameover" && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(0, 0, 0, 0.85)",
            }}
          >
            <h1
              style={{
                fontSize: "56px",
                color: "#f00",
                textShadow: "0 0 30px #f00",
                marginBottom: "10px",
              }}
            >
              GAME OVER
            </h1>
            <p
              style={{
                color: "#0ff",
                fontSize: "24px",
                marginBottom: "10px",
              }}
            >
              FINAL SCORE: {score}
            </p>
            <p
              style={{
                color: "#ff0",
                fontSize: "18px",
                marginBottom: "30px",
              }}
            >
              WAVES SURVIVED: {wave}
            </p>

            {/* Token Info */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "30px",
                marginBottom: "30px",
                padding: "15px 30px",
                border: "1px solid #333",
                borderRadius: "8px",
                backgroundColor: "rgba(20, 20, 20, 0.8)",
              }}
            >
              <span style={{ color: "#0ff", fontSize: "20px", fontWeight: "bold" }}>
                $DEFCON
              </span>
              <span style={{ color: "#888" }}>Market Cap: $2.4M</span>
              <span style={{ color: "#888" }}>Holders: 1,847</span>
            </div>

            <div style={{ display: "flex", gap: "20px" }}>
              <button
                onClick={() => setGameState("playing")}
                style={{
                  padding: "15px 40px",
                  fontSize: "20px",
                  fontFamily: "'Courier New', Courier, monospace",
                  backgroundColor: "#0f0",
                  color: "#000",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontWeight: "bold",
                }}
              >
                Play Again
              </button>
              <a
                href="#"
                style={{
                  padding: "15px 40px",
                  fontSize: "20px",
                  fontFamily: "'Courier New', Courier, monospace",
                  backgroundColor: "transparent",
                  color: "#0ff",
                  border: "2px solid #0ff",
                  borderRadius: "4px",
                  textDecoration: "none",
                  display: "inline-block",
                }}
              >
                Buy $DEFCON
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar - Always visible */}
      {gameState !== "gameover" && (
        <div
          style={{
            width: "100%",
            maxWidth: "1200px",
            marginTop: "15px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "30px",
            padding: "10px",
          }}
        >
          <span style={{ color: "#0ff", fontSize: "16px", fontWeight: "bold" }}>
            $DEFCON
          </span>
          <span style={{ color: "#666", fontSize: "14px" }}>Market Cap: $2.4M</span>
          <span style={{ color: "#666", fontSize: "14px" }}>Holders: 1,847</span>
        </div>
      )}
    </div>
  );
}
