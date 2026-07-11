import React, { useEffect, useRef } from 'react';

export type WeatherType = 'sunny' | 'rainy' | 'snowy' | 'foggy';

interface WeatherBackgroundProps {
  weather: WeatherType;
  particlesEnabled: boolean;
}

export default function WeatherBackground({ weather, particlesEnabled }: WeatherBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !particlesEnabled || weather === 'foggy') return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let particles: any[] = [];
    
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const initParticles = () => {
      particles = [];
      const particleCount = weather === 'rainy' ? 150 : weather === 'snowy' ? 100 : 40; 
      
      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          speed: weather === 'rainy' ? 10 + Math.random() * 10 : 
                 weather === 'snowy' ? 0.3 + Math.random() * 0.7 : // Very slow snow
                 0.4 + Math.random() * 0.6, // Very slow leaves
          radius: weather === 'rainy' ? 1.5 : 
                  weather === 'snowy' ? Math.random() * 3 + 1 : 
                  Math.random() * 4 + 4,
          angle: Math.random() * Math.PI * 2,
          spin: weather === 'rainy' ? 0 : 
                Math.random() * 0.04 - 0.02, // Gentle rotation
          color: weather === 'sunny' ? `hsla(${60 + Math.random() * 40}, 100%, 30%, ${0.4 + Math.random() * 0.4})` : 
                 weather === 'rainy' ? `rgba(180, 200, 220, 0.6)` :
                 `rgba(255, 255, 255, 0.8)`
        });
      }
    };

    initParticles();

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      particles.forEach(p => {
        if (weather === 'rainy') {
          // Draw Rain
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.speed * 0.2, p.y + p.speed * 1.5);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.radius;
          ctx.stroke();
          
          p.x += p.speed * 0.2;
          p.y += p.speed * 1.5;
        } else if (weather === 'snowy') {
          // Draw Snow
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
          
          p.angle += p.spin;
          p.x += Math.sin(p.angle) * 0.5;
          p.y += p.speed;
        } else if (weather === 'sunny') {
          // Draw Falling Leaves
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.beginPath();
          // Draw a simple leaf shape using bezier curves or ellipse
          ctx.ellipse(0, 0, p.radius * 2, p.radius, 0, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.restore();
          
          p.angle += p.spin;
          p.x += Math.sin(p.angle) * 0.6; // Gentle horizontal drift
          p.y += p.speed;
        }
        
        // Reset if off screen
        if (p.y > canvas.height) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
        }
        if (p.x > canvas.width) p.x = 0;
        if (p.x < 0) p.x = canvas.width;
      });
      
      animationFrameId = requestAnimationFrame(render);
    };
    
    render();
    
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [weather, particlesEnabled]);

  // Background gradients based on weather
  const bgStyles = {
    sunny: 'bg-[radial-gradient(circle_at_top_right,_#e8f5e9_0%,_#f1f8e9_100%)]',
    rainy: 'bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900',
    snowy: 'bg-gradient-to-br from-sky-100 via-blue-200 to-indigo-300',
    foggy: 'bg-gradient-to-b from-slate-200 to-slate-400'
  };

  return (
    <div className={`fixed inset-0 z-0 transition-colors duration-1000 ${bgStyles[weather]}`}>
      {weather === 'foggy' && (
        <div className="absolute inset-0 bg-white/40 backdrop-blur-3xl animate-in fade-in duration-1000"></div>
      )}
      {particlesEnabled && weather !== 'foggy' && (
        <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none opacity-80" />
      )}
    </div>
  );
}
