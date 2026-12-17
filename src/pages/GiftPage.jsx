import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { supabase, sha256, generateUUID } from '../lib/supabase';
import { gsap } from 'gsap';
import ScratchPhoto from '../components/ScratchPhoto';
import birdsWebp from '../assets/birds.webp';
import jellyfishWebp from '../assets/jellyfish.webp';
import brownieWebp from '../assets/brownie.webp';
import whiteChocolateWebp from '../assets/whitechocolate.webp';
import tulipsWebp from '../assets/tulips.webp';
import { 
  Lock, 
  RotateCcw, 
  Clock,
  Sparkles,
  ArrowRight,
  Heart,
  Eye
} from 'lucide-react';

// Preset positional offsets and rotations to scatter elements beautifully in collage
const PHOTO_SCATTER_STYLES = [
  { rotate: 'rotate-[-2deg]', translate: 'translate-x-[-8px] translate-y-[4px]' },
  { rotate: 'rotate-[3deg]', translate: 'translate-x-[12px] translate-y-[-6px]' },
  { rotate: 'rotate-[-1deg]', translate: 'translate-x-[4px] translate-y-[10px]' },
  { rotate: 'rotate-[2deg]', translate: 'translate-x-[-10px] translate-y-[8px]' },
  { rotate: 'rotate-[-3deg]', translate: 'translate-x-[6px] translate-y-[-12px]' },
  { rotate: 'rotate-[1deg]', translate: 'translate-x-[-4px] translate-y-[2px]' }
];

// Helper starry badge decoration
const LeopardStar = ({ className }) => (
  <svg 
    className={`w-8 h-8 opacity-70 hover:opacity-100 transition-opacity ${className}`} 
    viewBox="0 0 24 24" 
    fill="none"
  >
    <path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9L12 2Z" fill="#C99E66" stroke="#966E3A" strokeWidth="1" />
    <circle cx="12" cy="12" r="2" fill="#6E1B24" />
  </svg>
);

// Helper for theme specific emojis/decorations
const getThemeDecorations = (theme) => {
  if (theme === 'golden-birthday') {
    return [
      { text: '🎈', style: { top: '15%', left: '8%', fontSize: '40px' } },
      { text: '🎂', style: { top: '35%', right: '12%', fontSize: '45px' } },
      { text: '🎁', style: { bottom: '25%', left: '14%', fontSize: '38px' } },
      { text: '🧁', style: { bottom: '15%', right: '16%', fontSize: '35px' } }
    ];
  }
  if (theme === 'rose-anniversary') {
    return [
      { text: '💖', style: { top: '10%', left: '12%', fontSize: '40px' } },
      { text: '🥂', style: { top: '40%', right: '8%', fontSize: '45px' } },
      { text: '🕯️', style: { bottom: '20%', left: '10%', fontSize: '35px' } },
      { text: '💍', style: { bottom: '12%', right: '14%', fontSize: '38px' } }
    ];
  }
  if (theme === 'graduation-star') {
    return [
      { text: '🎓', style: { top: '12%', left: '6%', fontSize: '45px' } },
      { text: '📜', style: { top: '38%', right: '14%', fontSize: '38px' } },
      { text: '✨', style: { bottom: '22%', left: '16%', fontSize: '40px' } },
      { text: '⭐', style: { bottom: '10%', right: '12%', fontSize: '42px' } }
    ];
  }
  if (theme === 'friendship-sunshine') {
    return [
      { text: '☀️', style: { top: '8%', left: '14%', fontSize: '48px' } },
      { text: '🌻', style: { top: '42%', right: '6%', fontSize: '44px' } },
      { text: '🍦', style: { bottom: '24%', left: '8%', fontSize: '36px' } },
      { text: '👯', style: { bottom: '15%', right: '15%', fontSize: '40px' } }
    ];
  }
  if (theme === 'long-distance') {
    return [
      { text: '✈️', style: { top: '14%', left: '10%', fontSize: '42px' } },
      { text: '🌍', style: { top: '36%', right: '10%', fontSize: '44px' } },
      { text: '✉️', style: { bottom: '28%', left: '12%', fontSize: '38px' } },
      { text: '📍', style: { bottom: '14%', right: '18%', fontSize: '36px' } }
    ];
  }
  return [];
};

// Floating Tulips & Roses Petals Component
const FallingPetals = ({ theme }) => {
  const [petals, setPetals] = useState([]);

  useEffect(() => {
    const petalList = Array.from({ length: 25 }).map((_, i) => {
      let type = 'rose';
      if (theme === 'golden-birthday') {
        type = Math.random() > 0.5 ? 'star' : 'confetti';
      } else if (theme === 'graduation-star') {
        type = Math.random() > 0.5 ? 'star' : 'cap';
      } else if (theme === 'friendship-sunshine') {
        type = Math.random() > 0.5 ? 'sun' : 'sunflower';
      } else if (theme === 'long-distance') {
        type = Math.random() > 0.5 ? 'plane' : 'heart';
      } else {
        type = Math.random() > 0.5 ? 'tulip' : 'rose';
      }

      const size = Math.random() * 12 + 10;
      const left = Math.random() * 100;
      const delay = Math.random() * 15;
      const duration = Math.random() * 12 + 8;
      const windSpeed = Math.random() * 80 - 40;

      return {
        id: i,
        type,
        size,
        left,
        delay,
        duration,
        windSpeed
      };
    });
    setPetals(petalList);
  }, [theme]);

  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden z-[15]">
      {petals.map(p => {
        let content = null;
        if (p.type === 'star') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-yellow-400/80">
              <path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z"/>
            </svg>
          );
        } else if (p.type === 'confetti') {
          const colors = ['#FF6B6B','#4DABF7','#51CF66','#FCC419','#FF922B','#B197FC'];
          content = <div className="w-full h-full rounded-sm opacity-80" style={{ backgroundColor: colors[p.id % colors.length] }} />;
        } else if (p.type === 'cap') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-indigo-200/70">
              <path d="M12 2L2 7L12 12L22 7L12 2ZM22 10v6c0 2-4 3.5-10 3.5S2 18 2 16v-6"/>
            </svg>
          );
        } else if (p.type === 'sun') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-amber-300/80">
              <circle cx="12" cy="12" r="5"/>
              <path stroke="currentColor" strokeWidth="2" d="M12 2v2M12 20v2M4 12H2M22 12h-2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4l1.4-1.4M17 7l1.4-1.4"/>
            </svg>
          );
        } else if (p.type === 'sunflower') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-yellow-500/80">
              <circle cx="12" cy="12" r="4" fill="#5C3D2E"/>
              <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="3 1.5"/>
            </svg>
          );
        } else if (p.type === 'plane') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-blue-300/60">
              <path d="M2 21L23 12L2 3v7l15 2-15 2v7z"/>
            </svg>
          );
        } else if (p.type === 'heart') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-rose-400/80">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          );
        } else if (p.type === 'tulip') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-rose-300/80">
              <path d="M12 2C9.5 7 7 11 7 15C7 18.5 9 21 12 21C15 21 17 18.5 17 15C17 11 14.5 7 12 2Z" />
            </svg>
          );
        } else {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-rose-600/80">
              <path d="M12 3C7 3 4 8 4 13C4 18 8 21 12 21C16 21 20 18 20 13C20 8 17 3 12 3Z" />
            </svg>
          );
        }

        return (
          <span
            key={p.id}
            className="absolute animate-fall-petal"
            style={{
              left: `${p.left}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              animationIterationCount: 'infinite',
              animationTimingFunction: 'linear',
              top: '-5%',
              opacity: 0.65,
              '--drift': `${p.windSpeed}px`
            }}
          >
            {content}
          </span>
        );
      })}
    </div>
  );
};

// Interactive Monogram Envelope with Split Wax Seal
const Envelope = ({ monogram, onOpen }) => {
  const [isOpened, setIsOpened] = useState(false);
  const [isOpening, setIsOpening] = useState(false);

  const letterL = monogram ? monogram.charAt(0).toUpperCase() : 'R';
  const letterR = monogram ? monogram.charAt(monogram.length - 1).toUpperCase() : 'J';

  const handleOpen = () => {
    if (isOpening || isOpened) return;
    setIsOpening(true);

    const tl = gsap.timeline({
      onComplete: () => {
        setIsOpened(true);
        onOpen();
      }
    });

    // 1. Shake the seal
    tl.to('.wax-seal-wrapper', {
      rotation: 'random(-6, 6)',
      x: 'random(-4, 4)',
      y: 'random(-4, 4)',
      duration: 0.08,
      repeat: 6,
      yoyo: true
    });

    // 2. Crack and split the seal halves
    tl.to('.wax-seal-left', {
      x: -45,
      opacity: 0,
      duration: 0.7,
      ease: 'power2.inOut'
    }, '+=0.1');

    tl.to('.wax-seal-right', {
      x: 45,
      opacity: 0,
      duration: 0.7,
      ease: 'power2.inOut'
    }, '<');

    // 3. Open the top envelope flap
    tl.to('.envelope-flap', {
      transformOrigin: 'top center',
      rotateX: -180,
      duration: 0.8,
      ease: 'power1.inOut'
    }, '-=0.4');

    // 4. Slide envelope down and fade out
    tl.to('.envelope-container', {
      y: 100,
      opacity: 0,
      duration: 0.6,
      ease: 'power2.in'
    }, '-=0.2');
  };

  return (
    <div className="envelope-container relative w-72 h-48 md:w-80 md:h-56 bg-cream border border-tan/30 rounded-lg shadow-2xl flex items-center justify-center overflow-visible z-20">
      
      {/* Top Flap (folded down originally) */}
      <div 
        className="envelope-flap absolute top-0 left-0 right-0 h-1/2 bg-cream-dark border-b border-tan/20 z-10 origin-top"
        style={{
          clipPath: 'polygon(0% 0%, 100% 0%, 50% 100%)',
          perspective: '1000px',
        }}
      />

      {/* Envelope interior letter (peek) */}
      <div className="absolute inset-4 bg-parchment rounded shadow-inner flex items-center justify-center font-serif text-[10px] text-stone-400">
        PEEK IN...
      </div>

      {/* Bottom pocket of envelope */}
      <div 
        className="absolute inset-0 bg-gradient-to-t from-cream-dark to-cream border-t border-tan/10 z-20"
        style={{
          clipPath: 'polygon(0% 40%, 100% 40%, 100% 100%, 0% 100%)'
        }}
      />

      {/* Wax Seal split wrapper */}
      <div 
        className="wax-seal-wrapper absolute z-30 cursor-pointer w-24 h-24 flex items-center justify-center select-none active:scale-95 transition-transform"
        onClick={handleOpen}
        style={{ top: '40%', left: '50%', transform: 'translate(-50%, -50%)' }}
      >
        {/* Left Seal Half */}
        <div className="wax-seal-left absolute inset-0 bg-gradient-to-br from-red-700 via-crimson to-crimson-dark border border-red-800 shadow-md flex items-center justify-center overflow-hidden"
             style={{
               clipPath: 'polygon(0% 0%, 50% 0%, 50% 100%, 0% 100%, 15% 90%, 5% 50%)',
               borderRadius: '50% 0 0 50%'
             }}
        >
          <div className="w-[60px] h-[60px] rounded-full border-[2.5px] border-red-800/40 shadow-inner flex flex-col items-center justify-center text-center relative translate-x-[15px]">
            <span className="font-serif text-lg font-bold tracking-widest text-amber-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] uppercase">
              {letterL}
            </span>
          </div>
        </div>

        {/* Right Seal Half */}
        <div className="wax-seal-right absolute inset-0 bg-gradient-to-br from-red-700 via-crimson to-crimson-dark border border-red-800 shadow-md flex items-center justify-center overflow-hidden"
             style={{
               clipPath: 'polygon(50% 0%, 100% 0%, 95% 50%, 85% 90%, 50% 100%)',
               borderRadius: '0 50% 50% 0'
             }}
        >
          <div className="w-[60px] h-[60px] rounded-full border-[2.5px] border-red-800/40 shadow-inner flex flex-col items-center justify-center text-center relative -translate-x-[15px]">
            <span className="font-serif text-lg font-bold tracking-widest text-amber-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] uppercase">
              {letterR}
            </span>
          </div>
        </div>

        {/* Small gold sparkle stamp label */}
        <div className="absolute bottom-[-16px] bg-crimson-dark border border-tan/30 text-amber-200 text-[8px] font-sans font-bold tracking-widest px-2 py-0.5 rounded shadow pointer-events-none uppercase">
          tap seal
        </div>
      </div>
    </div>
  );
};

// High-Performance Fullscreen Touch Sparkles Particle Trail
const TouchSparkles = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let particles = [];
    let animationFrameId;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    class Particle {
      constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 8 + 4; // between 4px and 12px
        this.speedX = Math.random() * 2 - 1; // drift left/right
        this.speedY = Math.random() * -1.5 - 0.5; // float up
        this.color = Math.random() > 0.4 ? '#F3C68F' : '#FFA6C9'; // gold or soft pink
        this.opacity = 1;
        this.decay = Math.random() * 0.02 + 0.015; // fade rate
        this.shape = Math.random() > 0.5 ? 'star' : 'heart';
        this.rotation = Math.random() * Math.PI * 2;
        this.rotSpeed = Math.random() * 0.05 - 0.025;
      }

      update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.opacity -= this.decay;
        this.rotation += this.rotSpeed;
      }

      draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.globalAlpha = this.opacity;
        ctx.fillStyle = this.color;

        if (this.shape === 'star') {
          // Draw a 4-pointed star
          ctx.beginPath();
          ctx.moveTo(0, -this.size);
          ctx.lineTo(this.size * 0.25, -this.size * 0.25);
          ctx.lineTo(this.size, 0);
          ctx.lineTo(this.size * 0.25, this.size * 0.25);
          ctx.lineTo(0, this.size);
          ctx.lineTo(-this.size * 0.25, this.size * 0.25);
          ctx.lineTo(-this.size, 0);
          ctx.lineTo(-this.size * 0.25, -this.size * 0.25);
          ctx.closePath();
          ctx.fill();
        } else {
          // Draw a heart shape
          ctx.beginPath();
          ctx.moveTo(0, this.size * 0.3);
          ctx.bezierCurveTo(-this.size * 0.5, -this.size * 0.3, -this.size, 0, -this.size, this.size * 0.4);
          ctx.bezierCurveTo(-this.size, this.size * 0.85, -this.size * 0.2, this.size * 1.1, 0, this.size * 1.4);
          ctx.bezierCurveTo(this.size * 0.2, this.size * 1.1, this.size, this.size * 0.85, this.size, this.size * 0.4);
          ctx.bezierCurveTo(this.size, 0, this.size * 0.5, -this.size * 0.3, 0, this.size * 0.3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    const addParticles = (x, y, count = 2) => {
      for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y));
      }
    };

    const handleMouseMove = (e) => {
      addParticles(e.clientX, e.clientY);
    };

    const handleTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        addParticles(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove);

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.update();
        if (p.opacity <= 0) {
          particles.splice(i, 1);
        } else {
          p.draw();
        }
      }
      
      animationFrameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas 
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-[40]"
      style={{ mixBlendMode: 'screen' }}
    />
  );
};


export default function GiftPage({ preview = false }) {
  const { id } = useParams();
  
  // Stages: 1=Loading, 2=Countdown, 3=LockScreen, 4=Bouquet, 5=IntroBox, 6=Collage
  const [stage, setStage] = useState(1);
  const [giftPublic, setGiftPublic] = useState(null);
  const [giftPrivate, setGiftPrivate] = useState(null);
  const [photos, setPhotos] = useState([]);
  
  // Pin entry states
  const [pin, setPin] = useState('');
  const [pinShake, setPinShake] = useState(false);
  const [pinErrorMsg, setPinErrorMsg] = useState('');
  
  // Countdown states
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  // Preview panel overrides
  const [bypassPin, setBypassPin] = useState(false);

  // Collage entry state (idle animations begin when entry finishes)
  const [entranceFinished, setEntranceFinished] = useState(false);

  // Custom player states
  const [audioUrl, setAudioUrl] = useState('');
  const [trackTitle, setTrackTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [albumCover, setAlbumCover] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);

  const audioRef = useRef(null);

  // Analytics/metrics states & trackers
  const [scratchedPhotos, setScratchedPhotos] = useState(new Set());

  const handlePhotoScratch = async (photoIndex) => {
    if (scratchedPhotos.has(photoIndex)) return;
    const nextSet = new Set(scratchedPhotos).add(photoIndex);
    setScratchedPhotos(nextSet);

    const giftId = giftPrivate?.id || id;
    const scratchCount = nextSet.size;

    try {
      const updates = { photos_scratched_count: scratchCount };
      if (scratchCount === photos.length && photos.length > 0) {
        updates.reveal_completed_at = new Date().toISOString();
      }

      await supabase
        .from('gifts')
        .update(updates)
        .eq('id', giftId);

      setGiftPrivate(prev => ({
        ...prev,
        ...updates
      }));
    } catch (e) {
      console.warn("Failed to update scratch metrics:", e);
    }
  };

  const handleAudioPlay = async () => {
    setIsPlaying(true);
    if (giftPrivate && !giftPrivate.music_played_at) {
      const now = new Date().toISOString();
      const giftId = giftPrivate.id;
      try {
        await supabase
          .from('gifts')
          .update({ music_played_at: now })
          .eq('id', giftId);
        setGiftPrivate(prev => ({ ...prev, music_played_at: now }));
      } catch (e) {
        console.warn("Failed to record music play metric:", e);
      }
    }
  };

  // 1. Fetch Track Details (Spotify + iTunes Search preview fallback)
  const fetchTrackDetails = async (trackId) => {
    if (!trackId) return;
    try {
      // Fetch Spotify oEmbed details
      const response = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${trackId}`);
      if (!response.ok) throw new Error('Spotify oEmbed failed');
      const data = await response.json();
      const title = data.title || '';
      setTrackTitle(title);
      setAlbumCover(data.thumbnail_url || '');

      // Search iTunes for 30s preview URL and artist
      const itunesRes = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=music&limit=1`);
      if (!itunesRes.ok) throw new Error('iTunes Search failed');
      const itunesData = await itunesRes.json();
      if (itunesData.results && itunesData.results.length > 0) {
        const result = itunesData.results[0];
        setAudioUrl(result.previewUrl || '');
        setArtistName(result.artistName || 'Unknown Artist');
        if (result.artworkUrl100) {
          setAlbumCover(result.artworkUrl100);
        }
        setIsPlaying(true);
      }
    } catch (error) {
      console.error('Failed to load track metadata for custom player:', error);
    }
  };

  useEffect(() => {
    if (giftPrivate?.spotify_track_id) {
      fetchTrackDetails(giftPrivate.spotify_track_id);
    }
  }, [giftPrivate]);

  // Set audio volume to 15% (user requested a quieter song playback)
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = 0.15; // 15% volume
    }
  }, [audioUrl]);

  // Log sticker asset imports to help with debugging
  console.log("Stickers loaded paths:", { birdsWebp, jellyfishWebp, brownieWebp, whiteChocolateWebp });

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch(e => console.error("Play blocked by browser:", e));
    }
  };

  // Fetch initial public data (names, salt, countdown)
  useEffect(() => {
    async function loadPublicData() {
      let giftId = id;
      if (preview && !id) {
        const mockGifts = JSON.parse(localStorage.getItem('bloom_gifts') || '{}');
        giftId = Object.keys(mockGifts)[0];
        
        if (!giftId) {
          const demoId = generateUUID();
          const demoGift = {
            id: demoId,
            sender_name: 'Romeo',
            recipient_name: 'Juliet',
            monogram: 'R+J',
            salt: 'demosalt',
            pin_hash: 'demohash',
            message: 'My dearest Juliet,\n\nYou are my sun, my stars, and my horizon. Every moment spent with you is like a beautiful dream. Scratch the photos below to see our favorite memories.\n\nYours forever,\nRomeo',
            bouquet_style: 'blushing-roses',
            sticker_theme: 'red-valentine',
            spotify_track_id: '7n3BVENCi9odYvNeFwcmCv', // Hardcoded requested test track ID
            scheduled_for: null
          };
          mockGifts[demoId] = demoGift;
          localStorage.setItem('bloom_gifts', JSON.stringify(mockGifts));
          giftId = demoId;
        }
      }

      if (!giftId) {
        alert('Invalid gift ID. Create a memory first!');
        setStage(1);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('gifts')
          .select('id, sender_name, recipient_name, salt, scheduled_for, bouquet_style, sticker_theme')
          .eq('id', giftId)
          .single();

        if (error) throw error;

        setGiftPublic(data);

        // Check scheduling countdown lock
        if (data.scheduled_for) {
          const unlockTime = new Date(data.scheduled_for).getTime();
          const now = new Date().getTime();
          if (now < unlockTime) {
            setStage(2); // Block with countdown
            return;
          }
        }
        
        setStage(3); // Go to Lock Screen passcode entry
      } catch (err) {
        console.error(err);
        alert('Could not find this secret gift code.');
      }
    }
    loadPublicData();
  }, [id, preview]);

  // Countdown timer loop for stage 2
  useEffect(() => {
    if (stage !== 2 || !giftPublic?.scheduled_for) return;

    const timer = setInterval(() => {
      const distance = new Date(giftPublic.scheduled_for).getTime() - new Date().getTime();
      
      if (distance <= 0) {
        clearInterval(timer);
        setStage(3); // Unlock
        return;
      }

      setTimeLeft({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((distance % (1000 * 60)) / 1000)
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [stage, giftPublic]);

  // Transition Stage with simple GSAP fade overrides (instead of Framer Motion)
  const transitionStage = (nextStage) => {
    gsap.to('.stage-fade-target', {
      opacity: 0,
      scale: 0.96,
      duration: 0.35,
      ease: 'power2.in',
      onComplete: () => {
        setStage(nextStage);
      }
    });
  };

  useEffect(() => {
    gsap.fromTo('.stage-fade-target',
      { opacity: 0, scale: 0.98 },
      { opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out' }
    );
  }, [stage]);

  // Numeric passcode keypad functions
  const handleKeyClick = (num) => {
    if (pin.length < 4) {
      setPin(prev => prev + num);
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
  };

  useEffect(() => {
    if (pin.length === 4) {
      verifyPin();
    }
  }, [pin]);

  const verifyPin = async () => {
    setPinErrorMsg('');
    const giftId = giftPublic?.id || id;
    try {
      const hashedPin = await sha256(pin + giftPublic.salt);
      const { data, error } = await supabase
        .from('gifts')
        .select('*')
        .eq('id', giftId)
        .eq('pin_hash', hashedPin)
        .single();

      if (error || !data) throw new Error('Incorrect PIN code');

      setGiftPrivate(data);

      // Record first opened_at metric if not already set
      if (!data.opened_at) {
        const now = new Date().toISOString();
        try {
          await supabase
            .from('gifts')
            .update({ opened_at: now })
            .eq('id', giftId);
          data.opened_at = now;
        } catch (e) {
          console.warn("Failed to update opened_at metric:", e);
        }
      }

      // Load Photos
      const { data: photoData } = await supabase
        .from('photos')
        .select('*')
        .eq('gift_id', giftId)
        .order('order_index', { ascending: true });

      if (photoData && photoData.length > 0) {
        // Create signed urls for private storage assets
        const signedPhotos = await Promise.all(photoData.map(async (p) => {
          const { data: urlData } = await supabase.storage
            .from('photos')
            .createSignedUrl(p.storage_path, 600); // 10 min expiry
          return {
            ...p,
            signedUrl: urlData?.signedUrl
          };
        }));
        setPhotos(signedPhotos);
      }

      transitionStage(4); // Stage 4: Bouquet reveal
    } catch (err) {
      setPinShake(true);
      setPin('');
      setPinErrorMsg('Incorrect PIN. Please try again.');
      setTimeout(() => setPinShake(false), 500);
    }
  };

  // Auto bypass PIN lock in preview mode if bypass is clicked
  useEffect(() => {
    if (bypassPin && giftPublic) {
      loadBypassContent();
    }
  }, [bypassPin, giftPublic]);

  const loadBypassContent = async () => {
    const giftId = giftPublic?.id || id;
    try {
      const { data } = await supabase
        .from('gifts')
        .select('*')
        .eq('id', giftId)
        .single();
      
      setGiftPrivate(data);

      // Load Photos
      const { data: photoData } = await supabase
        .from('photos')
        .select('*')
        .eq('gift_id', giftId)
        .order('order_index', { ascending: true });

      if (photoData) {
        const signedPhotos = await Promise.all(photoData.map(async (p) => {
          const { data: urlData } = await supabase.storage
            .from('photos')
            .createSignedUrl(p.storage_path, 600);
          return {
            ...p,
            signedUrl: urlData?.signedUrl
          };
        }));
        setPhotos(signedPhotos);
      }
      transitionStage(6); // Jump straight to collage
    } catch (e) {
      console.error(e);
    }
  };

  // Stage 4 (Bouquet Reveal) entrance animations
  useEffect(() => {
    if (stage === 4) {
      const tl = gsap.timeline();
      tl.fromTo('.single-bouquet-img',
        { clipPath: 'inset(100% 0% 0% 0%)', opacity: 0, scale: 0.95 },
        { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, scale: 1, duration: 1.8, ease: 'power2.inOut' }
      );
      tl.fromTo('.reveal-caption',
        { opacity: 0, y: 15 },
        { opacity: 1, y: 0, duration: 0.6 },
        "-=0.3"
      );
    }
  }, [stage]);

  // Stage 6 Collage Entrance timeline animations
  useEffect(() => {
    if (stage === 6) {
      setEntranceFinished(false);
      const tl = gsap.timeline({
        onComplete: () => setEntranceFinished(true)
      });

      // 1. Side border flower clusters bloom from edges
      tl.fromTo('.side-flower-bl', 
        { scale: 0, rotation: -45, x: -80, y: 80, opacity: 0 }, 
        { scale: 1, rotation: 0, x: 0, y: 0, opacity: 1, duration: 1.4, ease: 'back.out(1.5)' }
      );
      
      tl.fromTo('.side-flower-tr', 
        { scale: 0, rotation: 45, x: 80, y: -80, opacity: 0 }, 
        { scale: 1, rotation: 0, x: 0, y: 0, opacity: 1, duration: 1.4, ease: 'back.out(1.5)' },
        "-=1.1"
      );
      
      tl.fromTo('.side-flower-br', 
        { scale: 0, rotation: -30, x: 80, y: 80, opacity: 0 }, 
        { scale: 1, rotation: 0, x: 0, y: 0, opacity: 1, duration: 1.4, ease: 'back.out(1.5)' },
        "-=1.1"
      );

      // 2. Letter scroll rolls down
      tl.fromTo('.scroll-letter-container',
        { y: -150, opacity: 0, scale: 0.92 },
        { y: 0, opacity: 1, scale: 1, duration: 1.2, ease: 'power3.out' },
        "-=0.9"
      );

      // 3. Scattered polaroid photos pop up staggered
      tl.fromTo('.scattered-photo-item',
        { scale: 0, opacity: 0 },
        { scale: 1, opacity: 1, duration: 1.0, stagger: 0.18, ease: 'back.out(1.4)' },
        "-=0.8"
      );

      // 4. Stickers pop up with high-intensity spring scrapbook pasting effect
      tl.fromTo('.scrapbook-sticker',
        { scale: 0, rotation: -35, opacity: 0 },
        { 
          scale: 1, 
          rotation: (idx, el) => parseFloat(el.getAttribute('data-rot') || '0'), 
          opacity: 1, 
          duration: 1.1, 
          stagger: 0.15,
          ease: 'elastic.out(1, 0.6)'
        },
        "-=1.0"
      );

      // 4b. New watercolor stickers pop in with spring bounce
      tl.from(['.sticker-birds', '.sticker-jellyfish', '.sticker-brownie', '.sticker-whitechoc', '.sticker-tulips-1', '.sticker-tulips-2'], {
        scale: 0,
        opacity: 0,
        rotation: 'random(-20, 20)',
        duration: 0.8,
        ease: 'back.out(1.7)',
        stagger: 0.12
      }, '-=0.6');
    }
  }, [stage]);

  const handleReplay = async () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setPin('');
    setStage(1);
    setBypassPin(false);
    setEntranceFinished(false);

    // Increment replay count in DB
    const giftId = giftPublic?.id || id;
    try {
      const nextReplayCount = (giftPrivate?.replay_count || 0) + 1;
      await supabase
        .from('gifts')
        .update({ replay_count: nextReplayCount })
        .eq('id', giftId);
      if (giftPrivate) {
        setGiftPrivate(prev => ({
          ...prev,
          replay_count: nextReplayCount
        }));
      }
    } catch (e) {
      console.warn("Failed to increment replay count:", e);
    }

    setTimeout(() => {
      setStage(giftPublic?.scheduled_for ? 2 : 3);
    }, 1500);
  };

  return (
    <div className={`min-h-screen relative flex flex-col justify-between overflow-x-hidden select-none font-sans ${stage === 6 ? 'gift-canvas' : 'bg-cream-light'}`}>
      {/* Immersive touch particle sparkle trail */}
      <TouchSparkles />
      
      {/* Dev Preview Mode Watermark Header */}
      {preview && (
        <div className="w-full bg-crimson-dark text-white px-4 py-2 flex items-center justify-between z-50 shadow-lg font-sans text-xs md:text-sm">
          <div className="flex items-center gap-1.5 font-semibold">
            <Eye className="w-4 h-4 text-tan-light" />
            PREVIEW MODE
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => { setBypassPin(false); transitionStage(3); }} 
              className={`px-3 py-1 rounded transition-colors ${!bypassPin && stage !== 6 ? 'bg-crimson border border-tan-light text-white font-bold' : 'bg-transparent text-stone-300 hover:text-white'}`}
            >
              Lock Pad (Full Flow)
            </button>
            <button 
              onClick={() => setBypassPin(true)} 
              className={`px-3 py-1 rounded transition-colors ${bypassPin || stage === 6 ? 'bg-crimson border border-tan-light text-white font-bold' : 'bg-transparent text-stone-300 hover:text-white'}`}
            >
              Bypass PIN (Jump to collage)
            </button>
          </div>
        </div>
      )}

      {/* Main stage screen */}
      <div className={`flex-grow flex items-center justify-center relative min-h-[500px] ${stage === 6 ? '' : 'p-4'}`}>
        
        {/* Stage 1: Loading Wreath Spinner */}
        {stage === 1 && (
          <div className="stage-fade-target text-center space-y-6">
            <img 
              src="/assets/wreath.png" 
              alt="Wreath Spinner" 
              className="w-40 h-40 md:w-48 md:h-48 mx-auto wreath-spin" 
            />
            <div className="text-crimson font-mono tracking-[0.5em] text-sm font-semibold select-none">
              L O A D I N G
            </div>
          </div>
        )}

        {/* Stage 2: Scheduled Countdown Lock Screen */}
        {stage === 2 && (
          <div className="stage-fade-target w-full max-w-md bg-parchment rounded-2xl p-8 shadow-xl border border-tan/30 text-center space-y-8">
            <div className="w-16 h-16 bg-crimson/10 rounded-full flex items-center justify-center mx-auto text-crimson animate-pulse">
              <Clock className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="font-serif text-2xl text-crimson font-bold">A secret is waiting for you...</h2>
              <p className="text-stone-500 font-sans text-xs">This memory was locked until a specific date by the sender.</p>
            </div>
            
            <div className="grid grid-cols-4 gap-2 text-center max-w-sm mx-auto">
              {Object.entries(timeLeft).map(([unit, val]) => (
                <div key={unit} className="bg-white/60 border border-tan/20 rounded-lg p-2.5">
                  <span className="block font-sans font-bold text-xl md:text-2xl text-stone-800 tracking-tight">{val}</span>
                  <span className="block text-[10px] uppercase tracking-wider text-stone-400 font-medium">{unit}</span>
                </div>
              ))}
            </div>

            <div className="text-xs text-stone-400 border-t border-tan/10 pt-4 font-mono font-semibold">
              Unlocks: {new Date(giftPublic?.scheduled_for).toLocaleString()}
            </div>
          </div>
        )}

        {/* Stage 3: PIN Lock Screen passcode keypad */}
        {stage === 3 && (
          <div 
            className="stage-fade-target absolute inset-0 flex items-center justify-center bg-cover bg-center px-4"
            style={{ backgroundImage: `linear-gradient(rgba(255, 253, 246, 0.6), rgba(255, 253, 246, 0.45)), url(/assets/wallpaper.webp)` }}
          >
            <div className="w-full max-w-xs bg-parchment rounded-2xl p-6 shadow-xl border border-tan/30 text-center space-y-6">
              <div className="space-y-1">
                <div className="flex justify-center mb-1">
                  <Lock className="w-6 h-6 text-crimson" />
                </div>
                <h2 className="font-script text-4xl text-crimson">Welcome, {giftPublic?.recipient_name || 'My Love'} 🌷</h2>
                <p className="text-stone-500 text-xs font-sans italic tracking-wide">a little secret...</p>
              </div>

              {/* Dots representing entered code length */}
              <div className={`flex items-center justify-center gap-4 py-2 ${pinShake ? 'shake-anim' : ''}`}>
                {[1, 2, 3, 4].map(dot => (
                  <div 
                    key={dot} 
                    className={`w-3.5 h-3.5 rounded-full border border-crimson/50 transition-all duration-150 ${
                      pin.length >= dot ? 'bg-crimson scale-110 shadow-sm' : 'bg-transparent'
                    }`}
                  />
                ))}
              </div>

              {pinErrorMsg && (
                <p className="text-xs font-semibold text-red-600 font-sans tracking-wide">
                  {pinErrorMsg}
                </p>
              )}

              {/* Pad buttons */}
              <div className="grid grid-cols-3 gap-y-3 gap-x-6 px-4">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                  <button 
                    key={num} 
                    onClick={() => handleKeyClick(num)}
                    className="w-12 h-12 rounded-full border border-tan/30 bg-white/70 hover:bg-white text-stone-700 font-sans font-bold text-lg flex items-center justify-center shadow-sm active:scale-95 transition-all"
                  >
                    {num}
                  </button>
                ))}
                <div className="w-12 h-12" />
                <button 
                  onClick={() => handleKeyClick(0)}
                  className="w-12 h-12 rounded-full border border-tan/30 bg-white/70 hover:bg-white text-stone-700 font-sans font-bold text-lg flex items-center justify-center shadow-sm active:scale-95 transition-all"
                >
                  0
                </button>
                <button 
                  onClick={handleDelete}
                  className="w-12 h-12 rounded-full border border-tan/30 bg-white/70 hover:bg-white text-stone-700 font-sans font-medium text-xs flex items-center justify-center shadow-sm active:scale-95 transition-all"
                >
                  Del
                </button>
              </div>

              <div className="text-[10px] text-stone-400 font-sans">
                From: {giftPublic?.sender_name || 'Secret'}
              </div>
            </div>
          </div>
        )}

        {/* Stage 4: Bouquet Reveal */}
        {stage === 4 && (
          <div 
            className="stage-fade-target absolute inset-0 flex flex-col items-center justify-center px-4"
            style={{ backgroundColor: '#4a5c3f' }}
          >
            <div className="text-center space-y-6 max-w-sm">
              <div className="relative w-64 h-[350px] mx-auto flex items-center justify-center overflow-hidden">
                <img 
                  src={giftPublic?.bouquet_style === 'spring-tulips' ? '/assets/tulips.webp' : '/assets/bouquet.webp'} 
                  alt="Illustrated Bouquet" 
                  className="single-bouquet-img w-full h-full object-contain pointer-events-none drop-shadow-2xl" 
                />
              </div>

              <div className="reveal-caption space-y-6">
                <div>
                  <h2 className="font-script text-white text-4xl leading-relaxed">
                    picked just for you
                  </h2>
                  <p className="text-sage-light text-xs mt-1 uppercase tracking-[0.2em] font-semibold">
                    Bouquet style: {giftPublic?.bouquet_style.split('-').join(' ')}
                  </p>
                </div>

                <button 
                  onClick={() => transitionStage(5)}
                  className="mx-auto bg-white text-sage-dark px-6 py-3 rounded-full hover:bg-stone-100 transition-all shadow-lg text-sm font-semibold flex items-center gap-2"
                >
                  Read Sealed Letter <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage 5: Tap to Open Envelope (Wax Seal Stamp) */}
        {stage === 5 && (
          <div className="stage-fade-target absolute inset-0 flex flex-col items-center justify-center px-4"
               style={{ backgroundColor: '#2e3529' }}
          >
            <div className="text-center space-y-6">
              <div className="space-y-1 animate-fade-in">
                <h2 className="font-script text-white text-5xl leading-tight">Picked just for you</h2>
                <p className="text-sage-light font-sans text-[10px] tracking-[0.25em] uppercase font-bold">
                  Tap the monogram seal to unseal
                </p>
              </div>

              <div className="flex justify-center pt-2">
                <Envelope 
                  monogram={giftPrivate?.monogram || giftPublic?.monogram || 'W'} 
                  onOpen={() => {
                    setTimeout(() => transitionStage(6), 1800);
                  }} 
                />
              </div>
            </div>
          </div>
        )}

        {/* Stage 6: Main Gift Collage Page */}
        {stage === 6 && (
          <div 
            className={`gift-canvas stage-fade-target absolute inset-0 overflow-y-auto px-4 py-8 md:p-12 relative ${
              giftPrivate?.sticker_theme === 'red-valentine' ? 'bg-crimson-crumpled' :
              giftPrivate?.sticker_theme === 'soft-floral' ? 'bg-stone-100' :
              giftPrivate?.sticker_theme === 'golden-birthday' ? 'bg-golden-birthday' :
              giftPrivate?.sticker_theme === 'rose-anniversary' ? 'bg-rose-anniversary' :
              giftPrivate?.sticker_theme === 'graduation-star' ? 'bg-graduation-star' :
              giftPrivate?.sticker_theme === 'friendship-sunshine' ? 'bg-friendship-sunshine' :
              giftPrivate?.sticker_theme === 'long-distance' ? 'bg-long-distance' :
              'bg-indigo-50/50'
            }`}
          >
            {/* Falling cozy tulips/roses background petals breeze */}
            <FallingPetals theme={giftPrivate?.sticker_theme} />

            {/* Background side SVG flowers */}
            <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-10">
              <svg className="side-flower-bl absolute bottom-0 left-0 w-32 h-32 md:w-52 md:h-52 origin-bottom-left" viewBox="0 0 120 120" fill="none">
                <path d="M0,120 C30,90 50,90 60,65 C45,55 35,60 25,80" stroke="#4B5E43" strokeWidth="2.5" />
                <path d="M25,80 C18,72 10,78 15,85 C20,92 28,88 25,80 Z" fill="#728C69" />
                <path d="M40,75 C32,68 25,72 30,78 C35,84 42,80 40,75 Z" fill="#728C69" />
                <circle cx="58" cy="65" r="9" fill="#FFA6C9" />
                <circle cx="54" cy="61" r="7" fill="#FFA6C9" opacity="0.95" />
                <circle cx="62" cy="69" r="7" fill="#FFA6C9" opacity="0.95" />
                <circle cx="58" cy="65" r="3" fill="#ffb703" />
                <circle cx="20" cy="95" r="7" fill="#9E2A2B" />
                <circle cx="20" cy="95" r="2.5" fill="#ffb703" />
              </svg>
              <svg className="side-flower-tr absolute top-0 right-0 w-32 h-32 md:w-52 md:h-52 origin-top-right" viewBox="0 0 120 120" fill="none">
                <path d="M120,0 C90,30 70,30 60,55 C75,65 85,60 95,40" stroke="#4B5E43" strokeWidth="2.5" />
                <path d="M95,40 C102,48 110,42 105,35 C100,28 92,32 95,40 Z" fill="#728C69" />
                <path d="M80,45 C88,52 95,48 90,42 C85,36 78,40 80,45 Z" fill="#728C69" />
                <circle cx="58" cy="55" r="9" fill="#FFA6C9" />
                <circle cx="54" cy="51" r="7" fill="#FFA6C9" opacity="0.95" />
                <circle cx="62" cy="59" r="7" fill="#FFA6C9" opacity="0.95" />
                <circle cx="58" cy="55" r="3" fill="#ffb703" />
              </svg>
              <svg className="side-flower-br absolute bottom-0 right-0 w-32 h-32 md:w-48 md:h-48 origin-bottom-right" viewBox="0 0 100 100" fill="none">
                <path d="M100,100 C80,80 65,80 55,60 C65,50 75,55 82,70" stroke="#4B5E43" strokeWidth="2" />
                <circle cx="52" cy="58" r="8" fill="#9E2A2B" />
                <circle cx="52" cy="58" r="2.5" fill="#ffb703" />
                <path d="M68,70 C72,64 78,66 75,72 C72,78 66,74 68,70 Z" fill="#728C69" />
              </svg>
            </div>

            {/* Scrapbook Stickers Layer — z-10, dynamic floating animations, stretches with scroll */}
            <div className="absolute inset-0 pointer-events-none select-none z-10 opacity-90">
              {/* Theme specific decorations */}
              {giftPrivate?.sticker_theme && getThemeDecorations(giftPrivate.sticker_theme).map((dec, i) => (
                <div 
                  key={i}
                  style={{ ...dec.style, position: 'absolute', pointerEvents: 'none', userSelect: 'none', zIndex: 12 }}
                  className={`select-none pointer-events-none drop-shadow-md transition-transform ${
                    entranceFinished ? 'animate-float-disco' : ''
                  }`}
                >
                  {dec.text}
                </div>
              ))}

              <img 
                src="/assets/disco_ball.webp" 
                alt="Disco ball" 
                data-rot="-12"
                className={`scrapbook-sticker absolute top-[12%] left-[16%] w-24 h-24 rotate-[-12deg] ${
                  entranceFinished ? 'animate-float-disco' : ''
                }`}
              />
              <img 
                src="/assets/teddy_bear.webp" 
                alt="Teddy bear" 
                data-rot="15"
                className={`scrapbook-sticker absolute top-[48%] right-[10%] w-28 h-28 rotate-[15deg] ${
                  entranceFinished ? 'animate-float-teddy' : ''
                }`}
              />
              <img 
                src="/assets/cat.webp" 
                alt="Cat sticker" 
                data-rot="5"
                className={`scrapbook-sticker absolute bottom-[28%] left-[18%] w-26 h-26 rotate-[5deg] ${
                  entranceFinished ? 'animate-float-cat' : ''
                }`}
              />

              {/* Smaller copies of stickers to fill empty spaces */}
              <img 
                src="/assets/disco_ball.webp" 
                alt="Disco ball echo" 
                data-rot="8"
                className={`scrapbook-sticker absolute bottom-[22%] right-[16%] rotate-[8deg] ${
                  entranceFinished ? 'animate-float-disco' : ''
                }`}
                style={{ width: '80px' }}
              />
              <img 
                src="/assets/teddy_bear.webp" 
                alt="Teddy bear echo" 
                data-rot="-10"
                className={`scrapbook-sticker absolute top-[25%] left-[12%] rotate-[-10deg] ${
                  entranceFinished ? 'animate-float-teddy' : ''
                }`}
                style={{ width: '80px' }}
              />
              <img 
                src="/assets/cat.webp" 
                alt="Cat sticker echo" 
                data-rot="12"
                className={`scrapbook-sticker absolute top-[15%] right-[18%] rotate-[12deg] ${
                  entranceFinished ? 'animate-float-cat' : ''
                }`}
                style={{ width: '80px' }}
              />

              {/* New Watercolor Sticker Assets */}
              <img 
                src={birdsWebp} 
                alt="Watercolour Birds"
                className={`sticker-birds absolute ${
                  entranceFinished ? 'animate-float-birds' : ''
                }`}
                style={{ position: 'absolute', top: '8%', left: '4%', width: '180px', transform: 'rotate(-8deg)', opacity: 0.92 }}
              />
              <img 
                src={jellyfishWebp} 
                alt="Watercolour Jellyfish"
                className={`sticker-jellyfish absolute ${
                  entranceFinished ? 'animate-float-jellyfish' : ''
                }`}
                style={{ position: 'absolute', top: '38%', right: '3%', width: '140px', transform: 'rotate(6deg)', opacity: 0.88 }}
              />
              <img 
                src={brownieWebp} 
                alt="Watercolour Brownie"
                className={`sticker-brownie absolute ${
                  entranceFinished ? 'animate-float-brownie' : ''
                }`}
                style={{ position: 'absolute', bottom: '18%', left: '6%', width: '130px', transform: 'rotate(-5deg)' }}
              />
              <img 
                src={whiteChocolateWebp} 
                alt="Watercolour White Chocolate"
                className={`sticker-whitechoc absolute ${
                  entranceFinished ? 'animate-float-whitechoc' : ''
                }`}
                style={{ position: 'absolute', bottom: '8%', right: '5%', width: '120px', transform: 'rotate(10deg)' }}
              />
              <img 
                src={tulipsWebp} 
                alt="Watercolour Tulips"
                className={`sticker-tulips-1 absolute ${
                  entranceFinished ? 'animate-float-tulips-1' : ''
                }`}
                style={{ position: 'absolute', top: '22%', left: '3%', width: '140px', transform: 'rotate(12deg)', opacity: 0.95 }}
              />
              <img 
                src={tulipsWebp} 
                alt="Watercolour Tulips Echo"
                className={`sticker-tulips-2 absolute ${
                  entranceFinished ? 'animate-float-tulips-2' : ''
                }`}
                style={{ position: 'absolute', bottom: '32%', right: '6%', width: '155px', transform: 'rotate(-15deg)', opacity: 0.95 }}
              />

              {/* Starry badges */}
              <LeopardStar className="absolute top-[22%] right-[15%] rotate-[10deg]" />
              <LeopardStar className="absolute bottom-[42%] left-[18%] rotate-[-20deg]" />
              <LeopardStar className="absolute bottom-[28%] right-[12%] rotate-[45deg]" />

              {/* Scattered Red Stars (★) (opacity 0.4, absolute) */}
              <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '18px', height: '18px', top: '18%', left: '30%', transform: 'rotate(12deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
              </svg>
              <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '24px', height: '24px', top: '45%', right: '24%', transform: 'rotate(-8deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
              </svg>
              <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '28px', height: '28px', bottom: '35%', left: '12%', transform: 'rotate(45deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
              </svg>
              <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '16px', height: '16px', bottom: '15%', right: '32%', transform: 'rotate(-15deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
              </svg>
              <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '22px', height: '22px', top: '55%', left: '8%', transform: 'rotate(20deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
              </svg>

              {/* Scattered Blush Hearts (♥) (opacity 0.3, absolute) */}
              <svg className="absolute opacity-30 select-none pointer-events-none" style={{ width: '24px', height: '24px', top: '32%', left: '22%', transform: 'rotate(-10deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
              </svg>
              <svg className="absolute opacity-30 select-none pointer-events-none" style={{ width: '18px', height: '18px', top: '12%', right: '35%', transform: 'rotate(15deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
              </svg>
              <svg className="absolute opacity-30 select-none pointer-events-none" style={{ width: '28px', height: '28px', bottom: '25%', right: '8%', transform: 'rotate(5deg)' }} viewBox="0 0 24 24" fill="none">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
              </svg>

              {/* Leopard print XOXO top-right watermark */}
              <svg 
                width="180" 
                height="70" 
                viewBox="0 0 150 60" 
                className="absolute top-[3%] right-[8%] opacity-35 pointer-events-none select-none rotate-[6deg]"
              >
                <defs>
                  <pattern id="leopard-pattern" width="25" height="25" patternUnits="userSpaceOnUse">
                    <rect width="25" height="25" fill="#fcf6ec" />
                    <path d="M 6 5 C 4 3, 10 2, 11 6 C 12 9, 8 11, 5 9 C 4 8, 8 7, 6 5 Z" fill="#5c4033" />
                    <circle cx="8" cy="6" r="2.5" fill="#c99e66" />
                    <path d="M 18 14 C 16 12, 22 11, 23 15 C 24 18, 20 20, 17 18 C 16 17, 20 16, 18 14 Z" fill="#5c4033" />
                    <circle cx="20" cy="15" r="2.5" fill="#c99e66" />
                    <circle cx="18" cy="5" r="1.5" fill="#5c4033" />
                    <circle cx="6" cy="18" r="2" fill="#5c4033" />
                  </pattern>
                </defs>
                <text x="5" y="45" fontFamily="'Impact', 'Arial Black', sans-serif" fontSize="46" fontWeight="900" fill="url(#leopard-pattern)" letterSpacing="3">
                  XOXO
                </text>
              </svg>
            </div>

            {/* Collage content layout — Spread across full width max-w-[1400px] */}
            <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pb-20 relative z-20 space-y-8">
              
              {/* Subtle small floral divider at the very top instead of monogram badge (looks clean, non-debug) */}
              <div className="flex justify-center pt-2 pb-6 text-tan/40 text-lg tracking-widest select-none">
                ✿ &nbsp; ❀ &nbsp; ✿
              </div>

              {/* Pinboard Responsive Layout — Three Columns to scatter contents left & right organic */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12 items-start w-full">
                
                {/* Column 1 (Left on desktop) */}
                <div className="flex flex-col items-center gap-10 w-full">
                  {/* Message Letter Scroll */}
                  <div className="scroll-letter-container w-full relative rounded-xl p-8 bg-scroll-dark shadow-2xl border border-stone-900">
                    {/* Pressed Tulip on Scroll corner */}
                    <img 
                      src="/assets/tulips.webp" 
                      alt="Pressed Tulip" 
                      className="absolute -top-6 -right-6 w-16 h-16 object-contain rotate-[25deg] pointer-events-none drop-shadow-md z-30" 
                    />
                    <div className="absolute top-[-20px] left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-crimson border-2 border-tan flex items-center justify-center font-serif text-white text-[10px] font-bold shadow-md animate-heartbeat">
                      {giftPrivate?.monogram?.charAt(0) || 'W'}
                    </div>
                    <div className="font-serif text-white text-[10px] tracking-widest uppercase text-center mt-3 opacity-40">
                      From: {giftPrivate?.sender_name} | For: {giftPrivate?.recipient_name}
                    </div>
                    <div className="mt-8 font-script text-white text-3xl leading-relaxed text-center tracking-wider whitespace-pre-line">
                      {giftPrivate?.message}
                    </div>
                    <div className="flex justify-center mt-8 text-crimson-light">
                      <Heart className="w-5 h-5 fill-current animate-pulse" />
                    </div>
                  </div>

                  {/* Photo 3 (renders on left side under scroll) */}
                  {photos[2] && (
                    <div className="scattered-photo-item transition-all duration-300 rotate-[3deg] hover:rotate-0 hover:scale-105 mt-4">
                      <ScratchPhoto 
                        imageSrc={photos[2].signedUrl} 
                        orderIndex={photos[2].order_index} 
                        onReveal={() => handlePhotoScratch(2)}
                      />
                    </div>
                  )}

                  {/* Photo 5 (renders on left side further down) */}
                  {photos[4] && (
                    <div className="scattered-photo-item transition-all duration-300 rotate-[-4deg] hover:rotate-0 hover:scale-105 mt-4">
                      <ScratchPhoto 
                        imageSrc={photos[4].signedUrl} 
                        orderIndex={photos[4].order_index} 
                        onReveal={() => handlePhotoScratch(4)}
                      />
                    </div>
                  )}
                </div>

                {/* Column 2 (Center on desktop) */}
                <div className="flex flex-col items-center gap-10 w-full lg:mt-12">
                  {/* Photo 1 */}
                  {photos[0] && (
                    <div className="scattered-photo-item transition-all duration-300 rotate-[-5deg] hover:rotate-0 hover:scale-105">
                      <ScratchPhoto 
                        imageSrc={photos[0].signedUrl} 
                        orderIndex={photos[0].order_index} 
                        onReveal={() => handlePhotoScratch(0)}
                      />
                    </div>
                  )}

                  {/* Soundtrack Card (Custom vinyl preview disc player vs default Spotify embed) */}
                  {giftPrivate?.spotify_track_id && (
                    <div className="transition-all duration-300 rotate-[-3deg] hover:rotate-0 hover:scale-102 w-full max-w-[280px]">
                      <div className="bg-parchment rounded-xl border border-tan/30 p-4 shadow-xl relative select-none text-stone-800">
                        {/* Vintage Metal Paperclip SVG */}
                        <svg 
                          className="absolute -top-5 right-[12%] w-5 h-12 text-stone-400 drop-shadow-[1px_2px_2px_rgba(0,0,0,0.25)] z-30 pointer-events-none select-none" 
                          viewBox="0 0 24 24" 
                          fill="none" 
                          stroke="currentColor" 
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M7 8V5a5 5 0 1 1 10 0v12a7 7 0 1 1-14 0V8a3 3 0 0 1 6 0v7a1 1 0 0 1-2 0V8" />
                        </svg>
                        {audioUrl ? (
                          <div className="flex flex-col items-center text-center space-y-4">
                            <span className="text-[10px] font-bold text-crimson tracking-wider uppercase font-sans">Soundtrack</span>
                            
                            <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
                              {/* Spin record disk */}
                              <div className={`w-36 h-36 rounded-full bg-stone-900 border-4 border-stone-850 shadow-lg flex items-center justify-center relative ${
                                isPlaying ? 'vinyl-spin' : ''
                              }`}>
                                <div className="absolute inset-2 rounded-full border border-stone-800 opacity-40" />
                                <div className="absolute inset-4 rounded-full border border-stone-800 opacity-40" />
                                <div className="absolute inset-8 rounded-full border border-stone-800 opacity-45" />
                                <div className="absolute inset-12 rounded-full border border-stone-800 opacity-50" />
                                <img 
                                  src={albumCover || "/assets/tulips.webp"} 
                                  alt="Album Cover" 
                                  className="w-12 h-12 rounded-full object-cover border border-stone-950 z-10" 
                                />
                              </div>
                              
                              {/* Player pin needle arm */}
                              <div className={`absolute top-0 right-2 w-10 h-16 origin-top-right transition-transform duration-500 pointer-events-none z-20 ${
                                isPlaying ? 'rotate-[-5deg]' : 'rotate-[-35deg]'
                              }`}>
                                <svg width="40" height="60" viewBox="0 0 40 60" fill="none">
                                  <path d="M35 5 L20 35 L12 45 L5 50" stroke="#966E3A" strokeWidth="2.5" strokeLinecap="round" />
                                  <circle cx="35" cy="5" r="4" fill="#C99E66" />
                                  <rect x="2" y="45" width="8" height="6" rx="1" transform="rotate(25 2 45)" fill="#6E1B24" />
                                </svg>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <h4 className="font-semibold text-xs truncate max-w-[240px]">{trackTitle}</h4>
                              <p className="text-xs text-stone-500 truncate max-w-[240px]">{artistName}</p>
                            </div>

                            <div className="flex items-center justify-center gap-4 w-full pt-1">
                              <button 
                                onClick={togglePlay}
                                className="w-10 h-10 rounded-full bg-crimson hover:bg-crimson-light text-white flex items-center justify-center shadow transition-all active:scale-95 animate-heartbeat"
                              >
                                {isPlaying ? (
                                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                    <rect x="5" y="4" width="4" height="16" fill="white" />
                                    <rect x="15" y="4" width="4" height="16" fill="white" />
                                  </svg>
                                ) : (
                                  <svg className="w-4 h-4 fill-current translate-x-0.5" viewBox="0 0 24 24">
                                    <path d="M8 5v14l11-7z" fill="white" />
                                  </svg>
                                )}
                              </button>
                              
                              <button 
                                onClick={() => {
                                  if (audioRef.current) {
                                    audioRef.current.currentTime = 0;
                                    audioRef.current.play()
                                      .then(() => setIsPlaying(true))
                                      .catch(e => console.error("Play blocked:", e));
                                  }
                                }}
                                className="p-2 rounded-full border border-tan/30 hover:bg-stone-50 text-stone-500 transition-colors"
                                title="Restart"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            </div>

                            <audio 
                              ref={audioRef}
                              src={audioUrl}
                              loop
                              autoPlay
                              onPlay={handleAudioPlay}
                              onPause={() => setIsPlaying(false)}
                            />
                          </div>
                        ) : (
                          <iframe
                            src={`https://open.spotify.com/embed/track/${giftPrivate.spotify_track_id}?utm_source=generator`}
                            width="100%"
                            height="352"
                            frameBorder="0"
                            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                            allowFullScreen
                            style={{ borderRadius: '12px' }}
                            loading="lazy"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Photo 6 */}
                  {photos[5] && (
                    <div className="scattered-photo-item transition-all duration-300 rotate-[5deg] hover:rotate-0 hover:scale-105 mt-4">
                      <ScratchPhoto 
                        imageSrc={photos[5].signedUrl} 
                        orderIndex={photos[5].order_index} 
                        onReveal={() => handlePhotoScratch(5)}
                      />
                    </div>
                  )}
                </div>

                {/* Column 3 (Right on desktop) */}
                <div className="flex flex-col items-center gap-10 w-full lg:mt-6">
                  {/* Photo 2 */}
                  {photos[1] && (
                    <div className="scattered-photo-item transition-all duration-300 rotate-[6deg] hover:rotate-0 hover:scale-105">
                      <ScratchPhoto 
                        imageSrc={photos[1].signedUrl} 
                        orderIndex={photos[1].order_index} 
                        onReveal={() => handlePhotoScratch(1)}
                      />
                    </div>
                  )}

                  {/* Photo 4 */}
                  {photos[3] && (
                    <div className="scattered-photo-item transition-all duration-300 rotate-[-6deg] hover:rotate-0 hover:scale-105 mt-4">
                      <ScratchPhoto 
                        imageSrc={photos[3].signedUrl} 
                        orderIndex={photos[3].order_index} 
                        onReveal={() => handlePhotoScratch(3)}
                      />
                    </div>
                  )}
                </div>

              </div>

              {/* Empty state message if no photos at all */}
              {photos.length === 0 && (
                <div className="w-full aspect-square max-w-[280px] border-2 border-dashed border-white/20 rounded-xl flex flex-col items-center justify-center text-white/40 p-4 text-center text-sm mx-auto">
                  No photos were added to this memory.
                </div>
              )}
            </div>

            {/* Replay experience bottom right floating button */}
            <button
              onClick={handleReplay}
              className="fixed bottom-6 right-6 w-12 h-12 bg-white hover:bg-stone-50 rounded-full border border-tan shadow-xl flex items-center justify-center text-crimson group z-30 transition-transform active:scale-95"
              title="Replay Experience"
            >
              <RotateCcw className="w-5 h-5 group-hover:rotate-[-45deg] transition-transform duration-300" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
