import React, { useEffect, useState } from 'react';
import { Loader2, Volume2, X } from 'lucide-react';
import { generateTTS, playAudio } from '../services/geminiService';

// --- Buttons ---
export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, ...props }) => (
  <button 
    className={`bg-pop-yellow text-black font-bold py-3 px-6 rounded-2xl border-2 border-black shadow-neo active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all ${className}`}
    {...props}
  />
);

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, ...props }) => (
  <button 
    className={`p-2 rounded-xl border-2 border-black shadow-neo-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all bg-white hover:bg-gray-50 ${className}`}
    {...props}
  />
);

// --- TTS Player Component ---
interface TTSPlayerProps {
  text: string;
  initialAudioData?: string; // If we already have it
  autoPlay?: boolean;
}

export const TTSPlayer: React.FC<TTSPlayerProps> = ({ text, initialAudioData, autoPlay }) => {
  const [loading, setLoading] = useState(false);
  const [audioData, setAudioData] = useState<string | undefined>(initialAudioData);

  // Sync state if props change (e.g. background load finished)
  useEffect(() => {
    if (initialAudioData) {
      setAudioData(initialAudioData);
    }
  }, [initialAudioData]);

  const handlePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (audioData) {
      playAudio(audioData);
    } else {
      setLoading(true);
      const data = await generateTTS(text);
      setLoading(false);
      if (data) {
        setAudioData(data);
        playAudio(data);
      }
    }
  };

  return (
    <button 
      onClick={handlePlay}
      disabled={loading}
      className="inline-flex items-center justify-center text-pop-blue hover:text-blue-700 transition-colors"
      title="Listen"
    >
      {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Volume2 className="w-6 h-6" />}
    </button>
  );
};

// --- Loading Overlay ---
export const FullScreenLoader: React.FC<{ message?: string }> = ({ message = "Cooking up knowledge..." }) => (
  <div className="fixed inset-0 bg-white/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
    <div className="w-16 h-16 border-4 border-pop-purple border-t-transparent rounded-full animate-spin mb-4"></div>
    <p className="text-xl font-display font-bold text-pop-purple animate-pulse">{message}</p>
  </div>
);

// --- Modal ---
export const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl border-4 border-black shadow-neo-lg w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-4 border-b-2 border-gray-100 flex justify-between items-center bg-pop-yellow">
          <h3 className="font-display font-bold text-xl">{title}</h3>
          <button onClick={onClose} className="p-1 hover:bg-black/10 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
};