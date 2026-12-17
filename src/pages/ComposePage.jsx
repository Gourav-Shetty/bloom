import React, { useState, useRef } from 'react';
import { supabase, sha256, generateUUID, generateSalt } from '../lib/supabase';
import { 
  Heart, 
  Music, 
  Image as ImageIcon, 
  Settings, 
  FileText, 
  Flower2, 
  ChevronRight, 
  ChevronLeft, 
  Plus, 
  Trash2, 
  Grid, 
  Copy, 
  Check, 
  Sparkles,
  Calendar,
  Lock
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

const BOUQUET_PRESETS = [
  { id: 'spring-tulips', name: 'Spring Tulips (Her Favorite!)', color: 'from-amber-200 to-rose-300', desc: 'Soft pastel tulips with fresh meadow greens' },
  { id: 'blushing-roses', name: 'Blushing Pink Roses', color: 'from-pink-300 to-rose-400', desc: 'Soft pink roses and eucalyptus leaves' },
  { id: 'midnight-lilies', name: 'Midnight Stargazers', color: 'from-purple-300 to-indigo-500', desc: 'Deep violet lilies and midnight baby\'s breath' },
  { id: 'golden-sunflowers', name: 'Sunlit Meadow', color: 'from-yellow-300 to-amber-500', desc: 'Bright sunflowers with forest foliage' },
  { id: 'lavender-mist', name: 'Lavender Mist', color: 'from-indigo-200 to-purple-400', desc: 'Delicate lavender stems and silver dollar leaves' }
];

const COLLAGE_THEMES = [
  { id: 'red-valentine', name: 'Red Valentine', bg: 'bg-crimson-crumpled', desc: 'Dark crimson textured paper, retro starry stickers, golden accents' },
  { id: 'soft-floral', name: 'Soft Floral', bg: 'bg-stone-100 border-sage-DEFAULT', desc: 'Warm sage green framing, elegant botanicals, paper notes' },
  { id: 'pastel-dream', name: 'Pastel Dream', bg: 'bg-indigo-50/50', desc: 'Lilac and powder pink backdrops, floating clouds and cosmic sparkles' },
  { id: 'golden-birthday', name: 'Golden Birthday', bg: 'bg-golden-birthday', desc: 'Warm golden paper, birthday sprinkles, floating stars and confetti' },
  { id: 'rose-anniversary', name: 'Rose Anniversary', bg: 'bg-rose-anniversary', desc: 'Elegant rose gold backdrop, romantic string lights, double hearts' },
  { id: 'graduation-star', name: 'Graduation Star', bg: 'bg-graduation-star', desc: 'Midnight navy blue sky, floating graduation caps and golden sparkles' },
  { id: 'friendship-sunshine', name: 'Friendship Sunshine', bg: 'bg-friendship-sunshine', desc: 'Bright mint and sunshine yellow tones, smiling rays and sunflowers' },
  { id: 'long-distance', name: 'Long-Distance airmail', bg: 'bg-long-distance', desc: 'Retro airmail stripes envelope frame, traveling planes, global map markers' }
];

export default function ComposePage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [copied, setCopied] = useState(false);

  // Form States
  const [senderName, setSenderName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [monogram, setMonogram] = useState('');
  const [pin, setPin] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [bouquetStyle, setBouquetStyle] = useState('spring-tulips');
  const [message, setMessage] = useState('');
  
  // Spotify URL input. Prepopulate with the requested hardcoded test track.
  const [spotifyLink, setSpotifyLink] = useState('https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv');
  
  const [photos, setPhotos] = useState([]); // Array of { file, previewUrl, orderIndex }
  const [stickerTheme, setStickerTheme] = useState('red-valentine');

  const fileInputRef = useRef(null);

  // Extract track ID from link
  const getTrackId = (url) => {
    if (!url) return '7n3BVENCi9odYvNeFwcmCv'; // Hardcoded test track fallback
    return url.split('/track/')[1]?.split('?')[0] || '7n3BVENCi9odYvNeFwcmCv';
  };

  const currentTrackId = getTrackId(spotifyLink);

  // Navigation handlers
  const nextStep = () => {
    if (step === 1 && (!senderName || !recipientName || monogram.length !== 2 || pin.length !== 4)) {
      alert('Please fill out all fields in Step 1 (Monogram must be 2 characters, PIN must be 4 digits).');
      return;
    }
    if (step === 3 && !message) {
      alert('Please write your message scroll.');
      return;
    }
    setStep(prev => Math.min(prev + 1, 6));
  };

  const prevStep = () => setStep(prev => Math.max(prev - 1, 1));

  // Photo Uploader Logic
  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files);
    if (photos.length + files.length > 6) {
      alert('You can upload a maximum of 6 photos.');
      return;
    }

    const newPhotos = files.map((file, idx) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      orderIndex: photos.length + idx
    }));

    setPhotos(prev => [...prev, ...newPhotos]);
  };

  const removePhoto = (idx) => {
    const updated = [...photos];
    URL.revokeObjectURL(updated[idx].previewUrl);
    updated.splice(idx, 1);
    const reordered = updated.map((p, i) => ({ ...p, orderIndex: i }));
    setPhotos(reordered);
  };

  // Drag-and-Drop photo order
  const handleDragStart = (e, index) => {
    e.dataTransfer.setData('text/plain', index);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetIndex) => {
    const sourceIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (sourceIndex === targetIndex) return;

    const reordered = [...photos];
    const [removed] = reordered.splice(sourceIndex, 1);
    reordered.splice(targetIndex, 0, removed);

    const updated = reordered.map((p, i) => ({ ...p, orderIndex: i }));
    setPhotos(updated);
  };

  // Create Gift Handler
  const handleGenerateGift = async () => {
    setLoading(true);
    try {
      const salt = generateSalt();
      const pinHash = await sha256(pin + salt);

      // Insert gift row
      const { data: giftData, error: giftError } = await supabase.from('gifts').insert({
        sender_name: senderName,
        recipient_name: recipientName,
        monogram: monogram.toUpperCase(),
        salt: salt,
        pin_hash: pinHash,
        message: message,
        bouquet_style: bouquetStyle,
        sticker_theme: stickerTheme,
        spotify_track_id: currentTrackId,
        scheduled_for: scheduledFor || null
      }).select();

      if (giftError) throw giftError;

      // Extract new gift ID
      const gift = Array.isArray(giftData) ? giftData[0] : giftData;
      const giftId = gift?.id || giftData?.id || Object.values(supabase.isMock ? JSON.parse(localStorage.getItem('bloom_gifts')) : {})[0]?.id;

      if (!giftId) {
        throw new Error("Failed to retrieve generated Gift ID");
      }

      // Upload photos to Storage
      for (const p of photos) {
        const fileExt = p.file.name.split('.').pop();
        const path = `${giftId}/${generateUUID()}.${fileExt}`;

        // Upload to bucket
        const { error: uploadError } = await supabase.storage.from('photos').upload(path, p.file);
        if (uploadError) throw uploadError;

        // Write row to photos table
        const { error: photoDbError } = await supabase.from('photos').insert({
          gift_id: giftId,
          storage_path: path,
          order_index: p.orderIndex
        });
        if (photoDbError) throw photoDbError;
      }

      // Success
      const origin = window.location.origin;
      setShareLink(`${origin}/g/${giftId}`);
      setStep(7); // Completed Step
    } catch (err) {
      console.error(err);
      alert('Error generating your gift: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const fallbackCopyText = (text) => {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.top = '0';
      textArea.style.left = '0';
      textArea.style.position = 'fixed';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      if (successful) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        alert("Failed to copy link. Please manually copy: " + text);
      }
    } catch (err) {
      console.error("Fallback copy failed: ", err);
      alert("Please manually copy the link: " + text);
    }
  };

  const copyToClipboard = () => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(shareLink)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        })
        .catch(err => {
          console.error("Clipboard copy failed: ", err);
          fallbackCopyText(shareLink);
        });
    } else {
      fallbackCopyText(shareLink);
    }
  };

  return (
    <div 
      className="min-h-screen py-12 px-4 flex flex-col items-center justify-center relative overflow-hidden select-none bg-cover bg-center"
      style={{ backgroundImage: 'linear-gradient(rgba(242, 234, 217, 0.78), rgba(242, 234, 217, 0.68)), url(/assets/wallpaper.webp)' }}
    >
      
      {/* Corner decorative flowers (watercolor tulips - her favorite!) */}
      <img 
        src="/assets/tulips.webp" 
        alt="watercolor tulips bottom left" 
        className="absolute bottom-[-8%] left-[-8%] w-72 h-72 object-contain opacity-45 pointer-events-none select-none rotate-[20deg] -z-10" 
      />
      <img 
        src="/assets/tulips.webp" 
        alt="watercolor tulips top right" 
        className="absolute top-[-8%] right-[-8%] w-72 h-72 object-contain opacity-45 pointer-events-none select-none rotate-[-160deg] -z-10" 
      />

      {/* Taped-on stickers peeking from behind the form card */}
      <img 
        src="/assets/cat.webp" 
        alt="Cat sticker decoration" 
        className="absolute bottom-[20px] left-[-35px] w-24 h-24 object-contain rotate-[-12deg] z-20 drop-shadow-md pointer-events-none select-none hidden md:block" 
      />
      <img 
        src="/assets/teddy_bear.webp" 
        alt="Teddy bear decoration" 
        className="absolute top-[-40px] right-[-30px] w-26 h-26 object-contain rotate-[15deg] z-0 drop-shadow-md pointer-events-none select-none hidden md:block" 
      />

      {/* Main card styled as clipboard/parchment scrapbook page, slightly rotated */}
      <div className="w-full max-w-2xl bg-parchment rounded-sm shadow-2xl border border-tan/30 p-8 md:p-10 relative z-10 rotate-[-0.8deg] select-none">
        
        {/* Large corner washi tapes holding the page down */}
        <div 
          className="absolute -top-4 -left-6 w-28 h-7 bg-rose-200/50 rotate-[-15deg] shadow-sm z-30 pointer-events-none select-none border-l border-r border-dashed border-white/40" 
          style={{ clipPath: 'polygon(0% 12%, 4% 0%, 96% 0%, 100% 12%, 98% 88%, 100% 100%, 0% 100%, 2% 88%)' }}
        />
        <div 
          className="absolute -top-4 -right-6 w-28 h-7 bg-sage-light/40 rotate-[22deg] shadow-sm z-30 pointer-events-none select-none border-l border-r border-dashed border-white/40" 
          style={{ clipPath: 'polygon(0% 12%, 4% 0%, 96% 0%, 100% 12%, 98% 88%, 100% 100%, 0% 100%, 2% 88%)' }}
        />

        {/* Scattered romantic details */}
        <div className="absolute top-6 left-6 text-[#C48F97] opacity-25 text-lg select-none pointer-events-none">✦</div>
        <div className="absolute top-24 right-8 text-[#C48F97] opacity-20 text-xl select-none pointer-events-none">♥</div>
        <div className="absolute bottom-24 left-6 text-[#C48F97] opacity-25 text-lg select-none pointer-events-none">✿</div>
        <div className="absolute bottom-8 right-12 text-[#C48F97] opacity-15 text-lg select-none pointer-events-none">✦</div>

        {step <= 6 && (
          <div>
            <div className="text-center mb-8 relative">
              <h1 className="font-serif text-4xl md:text-5xl text-[#6B0F1A] font-bold tracking-widest flex items-center justify-center gap-2">
                BLOOM
              </h1>
              <p className="text-[#C48F97] font-script text-lg mt-1 italic font-semibold tracking-wide">
                for the one who makes everything bloom
              </p>
              <p className="text-stone-500 font-script text-2xl mt-3 tracking-wide">
                Compose a secret digital memory collage
              </p>
            </div>

            <div className="flex items-center justify-between mb-8 max-w-md mx-auto relative px-4">
              <div className="absolute h-0.5 bg-[#D4A0A0]/35 left-4 right-4 top-1/2 -translate-y-1/2 -z-10" />
              {[1, 2, 3, 4, 5, 6].map((idx) => {
                const isActive = step === idx;
                const isCompleted = step > idx;
                return (
                  <div 
                    key={idx} 
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 bg-[#FDF8F4] border border-[#D4A0A0]/30 shadow-sm relative ${
                      isActive ? 'scale-115 ring-4 ring-rose-100/50' : ''
                    }`}
                  >
                    <Flower2 
                      className={`w-6 h-6 transition-all duration-300 ${
                        isActive 
                          ? 'text-pink-500 fill-pink-300 animate-pulse' 
                          : isCompleted 
                            ? 'text-[#6B0F1A] fill-[#6B0F1A]' 
                            : 'text-[#D4A0A0]/40 fill-transparent'
                      }`} 
                    />
                    <span className="absolute -bottom-5 text-[9px] font-sans font-bold text-stone-400 tracking-wider">
                      Step {idx}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
              <Lock className="w-5 h-5 text-[#6B0F1A]" /> Step 1: Names & Security PIN
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Her Name (Recipient)</label>
                <input 
                  type="text" 
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Juliet"
                  className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-none focus:border-solid focus:border-crimson transition-all text-stone-850"
                />
              </div>
              <div>
                <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Your Name (Sender)</label>
                <input 
                  type="text" 
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="e.g. Romeo"
                  className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-none focus:border-solid focus:border-crimson transition-all text-stone-850"
                />
              </div>
              <div>
                <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Monogram Initials (2 Letters)</label>
                <input 
                  type="text" 
                  maxLength={2}
                  value={monogram}
                  onChange={(e) => setMonogram(e.target.value.substring(0, 2))}
                  placeholder="e.g. R+J"
                  className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 uppercase text-center font-bold tracking-wider focus:outline-none focus:border-solid focus:border-crimson transition-all text-stone-850"
                />
              </div>
              <div>
                <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Secret 4-digit PIN</label>
                <input 
                  type="password" 
                  pattern="[0-9]*"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').substring(0, 4))}
                  placeholder="e.g. 1234"
                  className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 text-center font-bold tracking-[0.4em] focus:outline-none focus:border-solid focus:border-crimson transition-all text-stone-850"
                />
              </div>
            </div>
            <div>
              <label className="block font-script text-2xl text-[#6B0F1A] mb-1 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#6B0F1A]" /> Scheduled Reveal Date (Optional)
              </label>
              <input 
                type="datetime-local" 
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-none focus:border-solid focus:border-crimson transition-all text-stone-850"
              />
              <p className="text-xs text-stone-400 mt-1">If set, recipient cannot enter PIN until this date. Otherwise unlocks instantly.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
              <Sparkles className="w-5 h-5 text-[#6B0F1A]" /> Step 2: Choose Her Bouquet Preset
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BOUQUET_PRESETS.map((preset) => {
                const isSelected = bouquetStyle === preset.id;
                return (
                  <div 
                    key={preset.id}
                    onClick={() => setBouquetStyle(preset.id)}
                    className={`cursor-pointer border-2 border-dashed p-4 transition-all duration-300 rounded-xl relative ${
                      isSelected 
                        ? 'border-[#6B0F1A] bg-rose-50/30 shadow-md scale-[1.01]' 
                        : 'border-[#D4A0A0]/30 bg-white/50 hover:bg-white hover:border-[#D4A0A0]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${preset.color} shadow-inner flex items-center justify-center`}>
                        <Flower2 className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-stone-800 text-sm">{preset.name}</h3>
                        <p className="text-xs text-stone-500 mt-0.5">{preset.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
              <FileText className="w-5 h-5 text-[#6B0F1A]" /> Step 3: Write Your Message Scroll
            </h2>
            <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Your Heartfelt Message</label>
            <div className="relative rounded-xl p-6 bg-scroll-dark shadow-2xl border border-stone-800">
              <div className="flex justify-center mb-6">
                <div className="w-12 h-12 rounded-full border border-stone-700 bg-stone-900 flex items-center justify-center font-serif text-white font-bold tracking-widest text-xs shadow-md">
                  {monogram ? monogram.substring(0, 2).toUpperCase() : 'M'}
                </div>
              </div>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="My dearest... write your letters, secrets, and declarations here."
                rows={8}
                className="w-full bg-transparent border-0 outline-none text-white font-script text-2xl tracking-wider leading-relaxed placeholder-stone-600 resize-none text-center focus:ring-0"
              />
              <div className="text-center mt-4 text-xs text-stone-600 font-sans">
                Rendered on a dark parchment scroll with matching font colors
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
              <Music className="w-5 h-5 text-[#6B0F1A]" /> Step 4: Spotify Soundtrack
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Choose a song for her</label>
                <input 
                  type="text" 
                  value={spotifyLink}
                  onChange={(e) => setSpotifyLink(e.target.value)}
                  placeholder="https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv"
                  className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-none focus:border-solid focus:border-crimson transition-all text-stone-850 text-sm"
                />
              </div>

              {/* Live Preview Iframe (Compact - Height 152) */}
              {currentTrackId && (
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-[#6B0F1A] tracking-wider uppercase font-sans">Soundtrack Preview</span>
                  <div className="bg-white/60 p-2 border-2 border-dashed border-[#D4A0A0]/30 rounded-xl shadow-sm">
                    <iframe
                      src={`https://open.spotify.com/embed/track/${currentTrackId}`}
                      width="100%"
                      height="152"
                      frameBorder="0"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      style={{ borderRadius: '12px' }}
                      loading="lazy"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6">
            <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
              <ImageIcon className="w-5 h-5 text-[#6B0F1A]" /> Step 5: Upload Photos (1–6)
            </h2>
            
            {photos.length < 6 && (
              <div 
                onClick={() => fileInputRef.current.click()}
                className="border-2 border-dashed border-[#D4A0A0] bg-white/40 rounded-xl p-8 text-center cursor-pointer hover:border-crimson hover:bg-rose-50/10 transition-all flex flex-col items-center justify-center gap-2 shadow-inner"
              >
                <Plus className="w-8 h-8 text-[#D4A0A0]" />
                <span className="font-script text-2xl text-[#6B0F1A]">Add a memory...</span>
                <span className="text-xs text-stone-400">Drag to reorder once uploaded. Max 6 files.</span>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handlePhotoUpload}
                  accept="image/*"
                  multiple
                  className="hidden"
                />
              </div>
            )}

            {photos.length > 0 && (
              <div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-4">
                  {photos.map((photo, idx) => {
                    const rotations = ['rotate-[-3deg]', 'rotate-[2deg]', 'rotate-[-1.5deg]', 'rotate-[3deg]', 'rotate-[-2deg]', 'rotate-[1deg]'];
                    const rotationClass = rotations[idx % rotations.length];
                    return (
                      <div 
                        key={idx}
                        draggable
                        onDragStart={(e) => handleDragStart(e, idx)}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, idx)}
                        className={`bg-white border border-stone-200 p-3 pb-9 relative shadow-md group cursor-grab active:cursor-grabbing hover:shadow-xl hover:scale-105 hover:-translate-y-1 transition-all duration-300 ${rotationClass}`}
                      >
                        <div className="aspect-square w-full overflow-hidden border border-stone-100">
                          <img src={photo.previewUrl} alt={`Memory ${idx + 1}`} className="w-full h-full object-cover" />
                        </div>
                        
                        <div className="absolute top-4 left-4 bg-black/60 text-white p-1 rounded backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
                          <Grid className="w-3.5 h-3.5" />
                        </div>

                        <button 
                          onClick={(e) => { e.stopPropagation(); removePhoto(idx); }}
                          className="absolute top-4 right-4 bg-red-500 text-white p-1.5 rounded-full shadow hover:bg-red-650 transition-colors opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="absolute bottom-2 left-0 right-0 text-center text-[#6B0F1A] font-script text-lg">
                          Memory #{idx + 1}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-6">
            <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
              <Settings className="w-5 h-5 text-[#6B0F1A]" /> Step 6: Collage Sticker Theme
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {COLLAGE_THEMES.map((theme) => {
                const isSelected = stickerTheme === theme.id;
                return (
                  <div 
                    key={theme.id}
                    onClick={() => setStickerTheme(theme.id)}
                    className={`cursor-pointer border-2 border-dashed p-4 transition-all duration-300 rounded-xl flex items-center gap-4 relative ${
                      isSelected 
                        ? 'border-[#6B0F1A] bg-rose-50/30 shadow-md scale-[1.01]' 
                        : 'border-[#D4A0A0]/30 bg-white/50 hover:bg-white hover:border-[#D4A0A0]'
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-lg border border-tan/30 shadow-inner flex-shrink-0 ${theme.bg}`} />
                    <div>
                      <h3 className="font-semibold text-stone-800 text-sm">{theme.name}</h3>
                      <p className="text-xs text-stone-500 mt-0.5">{theme.desc}</p>
                    </div>
                    {isSelected && (
                      <div className="ml-auto bg-[#6B0F1A] text-white p-1 rounded-full shadow">
                        <Check className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="flex flex-col items-center justify-center py-6 text-center space-y-6 animate-fade-in">
            <div className="w-16 h-16 bg-[#6B0F1A]/10 rounded-full flex items-center justify-center text-[#6B0F1A] animate-bounce">
              <Sparkles className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-2xl font-serif text-stone-800 font-bold">Your Memory Collage is Locked!</h2>
              <p className="text-stone-500 font-sans text-sm mt-1 max-w-sm">Share this unique link with {recipientName || 'her'} along with the secret 4-digit PIN.</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-[#D4A0A0]/30 shadow-inner">
              <QRCodeSVG value={shareLink} size={150} />
            </div>

            <div className="w-full max-w-md bg-white/70 border-2 border-dashed border-[#D4A0A0] rounded-xl p-2.5 flex items-center justify-between shadow-sm">
              <span className="text-xs text-stone-600 truncate pl-3 pr-2 font-mono font-semibold">{shareLink}</span>
              <button 
                onClick={copyToClipboard}
                className="bg-[#6B0F1A] hover:bg-[#8B1A27] text-white px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold shadow-md active:scale-95"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Link
                  </>
                )}
              </button>
            </div>

            <button 
              onClick={() => {
                setStep(1);
                setPhotos([]);
                setShareLink('');
                setMessage('');
                setPin('');
                setSenderName('');
                setRecipientName('');
                setMonogram('');
                setSpotifyLink('https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv');
              }}
              className="text-[#6B0F1A] hover:text-[#8B1A27] font-script text-xl underline mt-4"
            >
              Compose another memory
            </button>
          </div>
        )}

        {step <= 6 && (
          <div className="flex items-center justify-between border-t-2 border-dashed border-[#D4A0A0]/20 pt-6 mt-8">
            <button
              onClick={prevStep}
              disabled={step === 1}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 ${
                step === 1 
                  ? 'text-stone-300 cursor-not-allowed border border-stone-200/50 bg-stone-50/20' 
                  : 'text-stone-700 hover:bg-stone-50 border-2 border-dashed border-[#D4A0A0] bg-white/70'
              }`}
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            
            {step < 6 ? (
              <button
                onClick={nextStep}
                className="bg-[#6B0F1A] hover:bg-[#8B1A27] text-white px-5 py-2.5 rounded-lg flex items-center gap-1.5 text-sm font-semibold shadow-md hover:shadow-lg hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleGenerateGift}
                disabled={loading}
                className="bg-[#728C69] hover:bg-[#4B5E43] text-white px-6 py-2.5 rounded-lg flex items-center gap-1.5 text-sm font-semibold shadow-md hover:shadow-lg disabled:opacity-50 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
              >
                {loading ? 'Locking in...' : 'Generate Collage'} <Sparkles className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
