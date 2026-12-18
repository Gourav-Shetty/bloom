import { useRef, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import { REVEAL_THRESHOLD, scratchPercentage } from '../lib/scratch';

export default function ScratchPhoto({ imageSrc, orderIndex, onReveal, onImageError }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [isRevealed, setIsRevealed] = useState(false); // hides canvas completely (display: none)
  const [isFading, setIsFading] = useState(false);     // fades out canvas opacity
  const [isScratching, setIsScratching] = useState(false);

  // Random rotation for collage sticker look
  const [rotation] = useState(() => (Math.random() * 8 - 4).toFixed(1)); // between -4 and +4 deg

  useEffect(() => {
    // Only draw canvas if not completely revealed
    if (isRevealed) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const container = containerRef.current;

    const width = container.clientWidth || 280;
    const height = container.clientHeight || 280;
    canvas.width = width;
    canvas.height = height;

    // Gradient overlay
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#F6E4E6');
    grad.addColorStop(0.5, '#F4D3D6');
    grad.addColorStop(1, '#E1B8BC');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Texture noise
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      ctx.fillRect(x, y, 1, 1);
    }

    // Border highlights
    ctx.strokeStyle = 'rgba(201, 158, 102, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, width, height);

    // Text label
    ctx.fillStyle = '#6E1B24';
    ctx.font = 'bold 16px Outfit, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('scratch me ✦', width / 2, height / 2);
  }, [isRevealed]);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    
    if (e.touches && e.touches[0]) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  const draw = (x, y) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 40;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const checkScratchPercentage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    const imgData = ctx.getImageData(0, 0, width, height);
    const pixels = imgData.data;

    // scratchPercentage samples an alpha channel: one byte per pixel.
    const alpha = new Uint8ClampedArray(pixels.length / 4);
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = pixels[i * 4 + 3];
    }

    // Reveal when 30% or more is scratched (auto-complete)
    if (scratchPercentage(alpha) > REVEAL_THRESHOLD) {
      revealCard();
    }
  };

  const revealCard = () => {
    setIsFading(true);
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#6E1B24', '#C99E66', '#A4B494', '#FFFDD0']
    });
    if (onReveal) {
      onReveal();
    }
  };

  const handleStart = (e) => {
    if (isFading || isRevealed) return;
    setIsScratching(true);
    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
  };

  const handleMove = (e) => {
    if (!isScratching || isFading || isRevealed) return;
    const coords = getCoordinates(e);
    if (!coords) return;
    draw(coords.x, coords.y);
  };

  const handleEnd = () => {
    if (!isScratching) return;
    setIsScratching(false);
    checkScratchPercentage();
  };

  // Unique washi tape design based on index
  const washiColors = [
    'bg-rose-200/55 text-rose-800',
    'bg-sage-light/50 text-sage-dark',
    'bg-tan-light/50 text-tan-dark',
    'bg-rose-100/60 text-rose-900',
    'bg-indigo-100/50 text-indigo-900',
    'bg-amber-100/55 text-amber-900'
  ];
  const washiColor = washiColors[orderIndex % washiColors.length] || 'bg-rose-200/55 text-rose-800';
  const washiRotation = (orderIndex % 2 === 0) ? 'rotate-[-5deg]' : 'rotate-[3deg]';

  return (
    <div 
      ref={containerRef}
      style={{ transform: `rotate(${rotation}deg)` }}
      className={`bg-white p-3 pb-10 shadow-2xl border border-stone-200/50 transition-all duration-700 ease-out select-none shrink-0 relative w-[240px] ${
        isRevealed ? 'scale-[1.02] shadow-2xl' : 'hover:scale-[1.01]'
      }`}
    >
      {/* Decorative Washi Tape */}
      <div className={`absolute -top-3 left-[28%] w-[75px] h-[22px] ${washiColor} ${washiRotation} backdrop-blur-[0.5px] shadow-xs z-20 pointer-events-none select-none flex items-center justify-center`}
           style={{
             clipPath: 'polygon(0% 15%, 4% 0%, 96% 0%, 100% 15%, 98% 85%, 100% 100%, 0% 100%, 2% 85%)', // Rough torn edge simulator
             backgroundImage: 'radial-gradient(circle, rgba(255, 255, 255, 0.2) 20%, transparent 20%)',
             backgroundSize: '8px 8px'
           }}
      >
        <span className="text-[7px] uppercase tracking-widest font-bold opacity-30">✿ BLOOM ✿</span>
      </div>

      {/* Square Photo Container */}
      <div className="w-full aspect-square overflow-hidden relative bg-stone-100">
        <img 
          src={imageSrc} 
          alt={`Revealed Polaroid ${orderIndex + 1}`}
          onError={onImageError}
          className="w-full h-full object-cover pointer-events-none" 
        />

        <canvas 
          ref={canvasRef}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
          onTransitionEnd={() => {
            if (isFading) {
              setIsRevealed(true);
            }
          }}
          className={`scratch-surface absolute inset-0 transition-opacity duration-[400ms] ease-out ${
            isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          style={{ display: isRevealed ? 'none' : 'block' }}
        />
      </div>

      {isFading && (
        <div className="absolute top-5 right-5 bg-sage/90 text-white px-2 py-1 rounded-full text-[10px] font-sans flex items-center gap-1 shadow-md animate-pulse">
          <Sparkles className="w-3 h-3" /> Revealed
        </div>
      )}
    </div>
  );
}
