import React, { useState, useRef, useEffect } from 'react';
import { 
  Search, Book, Brain, MessageCircle, ArrowRight, Save, 
  MoreHorizontal, Home, Languages, Send, RotateCcw, Sparkles, Loader2, Lightbulb, Plus, Check
} from 'lucide-react';
import { DictionaryEntry, Language, ViewState, ChatMessage } from './types';
import * as Gemini from './services/geminiService';
import { PrimaryButton, IconButton, TTSPlayer, FullScreenLoader, Modal } from './components/Common';

// --- Sub-components defined locally for single-file convenience in React rendering ---

// 1. Setup Screen
const SetupScreen: React.FC<{ 
  onComplete: (native: Language, target: Language) => void 
}> = ({ onComplete }) => {
  const [native, setNative] = useState<Language>(Language.English);
  const [target, setTarget] = useState<Language>(Language.Spanish);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-pop-bg">
      <div className="max-w-md w-full bg-white p-8 rounded-[2rem] border-4 border-black shadow-neo-lg text-center">
        <div className="mb-6 inline-block p-4 rounded-full bg-pop-pink border-2 border-black shadow-neo-sm">
          <Languages className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-3xl font-display font-bold mb-2">Welcome to Voca!</h1>
        <p className="text-gray-600 mb-8">Pick your languages to get started.</p>

        <div className="space-y-6 text-left">
          <div>
            <label className="block font-bold mb-2 text-sm uppercase tracking-wide text-gray-500">My Native Language</label>
            <select 
              value={native} 
              onChange={(e) => setNative(e.target.value as Language)}
              className="w-full p-4 rounded-xl border-2 border-gray-300 focus:border-pop-purple focus:ring-0 bg-gray-50 text-lg font-semibold outline-none transition-colors appearance-none"
            >
              {Object.values(Language).map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>

          <div className="flex justify-center">
            <ArrowRight className="w-6 h-6 text-gray-400 rotate-90" />
          </div>

          <div>
            <label className="block font-bold mb-2 text-sm uppercase tracking-wide text-gray-500">I want to learn</label>
            <select 
              value={target} 
              onChange={(e) => setTarget(e.target.value as Language)}
              className="w-full p-4 rounded-xl border-2 border-gray-300 focus:border-pop-blue focus:ring-0 bg-gray-50 text-lg font-semibold outline-none transition-colors appearance-none"
            >
              {Object.values(Language).map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>

        <PrimaryButton 
          className="w-full mt-8 bg-pop-purple text-white border-pop-purple"
          onClick={() => onComplete(native, target)}
        >
          Let's Go!
        </PrimaryButton>
      </div>
    </div>
  );
};

// 2. Main Search Screen
const SearchHeader: React.FC<{ onSearch: (term: string) => void; savedCount: number; onViewChange: (v: ViewState) => void }> = ({ onSearch, savedCount, onViewChange }) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) onSearch(input);
  };

  return (
    <div className="sticky top-0 z-40 bg-pop-bg/95 backdrop-blur-sm pb-4 pt-4 px-4">
      <div className="max-w-2xl mx-auto flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <h1 className="font-display font-bold text-2xl text-pop-purple cursor-pointer" onClick={() => onViewChange('SEARCH')}>Voca</h1>
          <div className="flex gap-2">
             <button onClick={() => onViewChange('FLASHCARDS')} className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl border-2 border-black shadow-neo-sm font-bold text-sm hover:bg-gray-50 active:translate-y-1 active:shadow-none transition-all">
              <Brain className="w-4 h-4 text-pop-pink" />
              <span>Practice</span>
            </button>
            <button onClick={() => onViewChange('NOTEBOOK')} className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl border-2 border-black shadow-neo-sm font-bold text-sm hover:bg-gray-50 active:translate-y-1 active:shadow-none transition-all">
              <Book className="w-4 h-4 text-pop-blue" />
              <span>{savedCount}</span>
            </button>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="relative">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a word, phrase, or sentence..."
            className="w-full p-4 pl-5 pr-12 rounded-full border-2 border-black shadow-neo text-lg focus:outline-none focus:ring-2 focus:ring-pop-yellow transition-all"
          />
          <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-pop-yellow rounded-full border-2 border-black hover:scale-105 transition-transform">
            <Search className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};

// 3. Result Card
const ResultCard: React.FC<{ 
  entry: DictionaryEntry; 
  onSave: (e: DictionaryEntry) => void;
  onQuickAdd: (term: string) => Promise<void>;
  isSaved: boolean;
  notebook: DictionaryEntry[];
  nativeLang: Language;
  targetLang: Language;
}> = ({ entry, onSave, onQuickAdd, isSaved, notebook, nativeLang, targetLang }) => {
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [chatSession, setChatSession] = useState<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [addingWord, setAddingWord] = useState<string | null>(null);

  useEffect(() => {
    setChatSession(Gemini.createChatSession(entry.term, nativeLang, targetLang));
    setChatHistory([]); // Reset chat on new entry
  }, [entry.id, nativeLang, targetLang]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isChatting]);

  const handleSendChat = async () => {
    if (!chatInput.trim() || !chatSession) return;
    
    const userMsg = chatInput;
    setChatInput('');
    setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsChatting(true);

    try {
      const result = await chatSession.sendMessageStream({ message: userMsg });
      let fullResponse = "";
      
      setChatHistory(prev => [...prev, { role: 'model', text: '' }]);

      for await (const chunk of result) {
        const text = chunk.text;
        if (text) {
          fullResponse += text;
          setChatHistory(prev => {
            const newHistory = [...prev];
            newHistory[newHistory.length - 1].text = fullResponse;
            return newHistory;
          });
        }
      }
    } catch (e) {
      console.error(e);
      setChatHistory(prev => [...prev, { role: 'model', text: "Sorry, I lost my train of thought!" }]);
    } finally {
      setIsChatting(false);
    }
  };

  const handleQuickAddClick = async (word: string) => {
    setAddingWord(word);
    await onQuickAdd(word);
    setAddingWord(null);
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-4 pb-24 animate-in slide-in-from-bottom-4 duration-500">
      {/* Header Card */}
      <div className="bg-white rounded-[2rem] border-4 border-black shadow-neo-lg overflow-hidden mb-6">
        <div className="bg-pop-yellow p-6 border-b-4 border-black flex justify-between items-start relative">
            <div className="w-full pr-12">
                <h2 className="text-3xl font-display font-bold text-black mb-2 leading-tight">{entry.term}</h2>
                <div className="flex items-center gap-3">
                    <span className="bg-black text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                      {entry.isSentence ? 'Sentence' : entry.targetLang}
                    </span>
                    <TTSPlayer text={entry.term} initialAudioData={entry.audioData} />
                </div>
            </div>
            <button 
                onClick={() => onSave(entry)} 
                className={`absolute top-6 right-6 p-3 rounded-full border-2 border-black transition-all ${isSaved ? 'bg-green-400 text-black shadow-none translate-y-[2px] translate-x-[2px]' : 'bg-white hover:bg-gray-100 shadow-neo-sm'}`}
            >
                <Save className={`w-6 h-6 ${isSaved ? 'fill-current' : ''}`} />
            </button>
        </div>
        
        <div className="p-6 space-y-6">
            {/* Definition / Translation */}
            <div>
                {entry.isSentence && <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">Translation</h3>}
                <p className="text-2xl font-bold text-gray-800 leading-tight">{entry.definition}</p>
            </div>

            {/* Visual or Grammar */}
            {entry.imageUrl ? (
                <div className="w-full aspect-video rounded-2xl border-2 border-black overflow-hidden bg-gray-100 animate-in fade-in duration-700">
                    <img src={entry.imageUrl} alt="Visual Concept" className="w-full h-full object-cover" />
                </div>
            ) : entry.grammarTip ? (
                <div className="bg-pop-pink/10 rounded-2xl p-6 border-2 border-pop-pink border-dashed flex items-start gap-4 animate-in fade-in duration-500">
                    <div className="bg-pop-pink p-2 rounded-xl text-white border-2 border-black shrink-0">
                        <Lightbulb className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-pop-pink uppercase text-sm tracking-wider mb-1">Grammar Tip</h3>
                        <p className="text-gray-800 font-semibold text-lg">{entry.grammarTip}</p>
                    </div>
                </div>
            ) : null}

            {/* If Sentence: Show Vocabulary Extraction */}
            {entry.isSentence && entry.extractedWords && entry.extractedWords.length > 0 && (
               <div className="bg-pop-bg rounded-2xl p-5 border-2 border-gray-200">
                 <h3 className="font-bold text-gray-500 uppercase text-xs tracking-wider mb-3">Vocabulary Check</h3>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {entry.extractedWords.map((word, idx) => {
                      const isWordSaved = notebook.some(n => n.term.toLowerCase() === word.term.toLowerCase());
                      return (
                        <div key={idx} className="bg-white p-3 rounded-xl border-2 border-black shadow-sm flex items-center justify-between">
                           <div>
                             <p className="font-bold text-pop-purple">{word.term}</p>
                             <p className="text-xs text-gray-600">{word.translation}</p>
                           </div>
                           <button 
                             onClick={() => !isWordSaved && handleQuickAddClick(word.term)}
                             disabled={isWordSaved || addingWord === word.term}
                             className={`p-2 rounded-lg border-2 transition-all ${
                               isWordSaved 
                               ? 'bg-green-100 border-green-500 text-green-700' 
                               : 'bg-white border-gray-200 hover:border-pop-yellow hover:bg-pop-yellow/20'
                             }`}
                           >
                             {addingWord === word.term ? (
                               <Loader2 className="w-4 h-4 animate-spin" />
                             ) : isWordSaved ? (
                               <Check className="w-4 h-4" />
                             ) : (
                               <Plus className="w-4 h-4" />
                             )}
                           </button>
                        </div>
                      );
                    })}
                 </div>
               </div>
            )}

            {/* If Dictionary Term: Show Examples */}
            {!entry.isSentence && (
              <div className="bg-gray-50 rounded-2xl p-5 border-2 border-gray-200">
                  <h3 className="font-bold text-gray-500 uppercase text-xs tracking-wider mb-3">Examples</h3>
                  <div className="space-y-4">
                      {entry.examples.map((ex, idx) => (
                          <div key={idx} className="flex gap-3 group">
                              <div className="mt-1">
                                  <TTSPlayer text={ex.text} />
                              </div>
                              <div>
                                  <p className="font-semibold text-lg text-pop-purple">{ex.text}</p>
                                  <p className="text-gray-600">{ex.translation}</p>
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
            )}

            {/* Usage Note (The "Friend" part) */}
            <div className="bg-pop-blue/10 rounded-2xl p-5 border-2 border-pop-blue/30 relative">
                 <div className="absolute -top-3 -left-2 bg-pop-blue text-white px-3 py-1 rounded-full text-xs font-bold border-2 border-black rotate-[-3deg] shadow-sm">
                    {entry.isSentence ? "Tone & Vibe" : "Quick Tip"}
                 </div>
                 <p className="text-gray-800 leading-relaxed text-md mt-2">
                    {entry.usageNote}
                 </p>
            </div>
        </div>
      </div>

      {/* Chat Interface */}
      <div className="bg-white rounded-[2rem] border-4 border-black shadow-neo-lg overflow-hidden">
          <div className="p-4 bg-pop-purple border-b-4 border-black">
              <h3 className="text-white font-bold font-display text-lg flex items-center gap-2">
                  <MessageCircle className="w-5 h-5" />
                  Ask me anything
              </h3>
          </div>
          <div className="p-4 h-64 overflow-y-auto bg-gray-50 space-y-3">
              {chatHistory.length === 0 && (
                  <p className="text-center text-gray-400 text-sm mt-10">
                    {entry.isSentence 
                      ? "Ask about grammar, polite forms, or variations!" 
                      : "No questions yet. Try 'Is this word polite?'"}
                  </p>
              )}
              {chatHistory.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                          msg.role === 'user' 
                          ? 'bg-pop-yellow border-2 border-black text-black rounded-tr-none' 
                          : 'bg-white border-2 border-gray-200 text-gray-800 rounded-tl-none shadow-sm'
                      }`}>
                          {msg.text}
                      </div>
                  </div>
              ))}
              <div ref={chatEndRef} />
          </div>
          <div className="p-3 bg-white border-t-2 border-gray-200 flex gap-2">
              <input 
                  className="flex-1 bg-gray-100 border-0 rounded-xl px-4 focus:ring-2 focus:ring-pop-purple outline-none"
                  placeholder="Ask a follow-up..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              />
              <button 
                  onClick={handleSendChat} 
                  disabled={isChatting}
                  className="p-3 bg-black text-white rounded-xl hover:bg-gray-800 transition-colors"
              >
                  <Send className="w-4 h-4" />
              </button>
          </div>
      </div>
    </div>
  );
};

// 4. Notebook View
const NotebookView: React.FC<{ 
  entries: DictionaryEntry[]; 
  onSelect: (e: DictionaryEntry) => void;
  nativeLang: Language;
  targetLang: Language;
}> = ({ entries, onSelect, nativeLang, targetLang }) => {
  const [isStoryMode, setIsStoryMode] = useState(false);
  const [story, setStory] = useState('');
  const [generating, setGenerating] = useState(false);

  const handleGenerateStory = async () => {
    setIsStoryMode(true);
    setGenerating(true);
    const terms = entries.map(e => e.term).slice(0, 10); // Limit to 10 for quality
    const result = await Gemini.generateStoryFromList(terms, nativeLang, targetLang);
    setStory(result);
    setGenerating(false);
  };

  return (
    <div className="max-w-2xl mx-auto p-4 pb-24">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-display font-bold text-black">My Notebook</h2>
            {entries.length > 0 && (
                <button 
                    onClick={handleGenerateStory}
                    className="flex items-center gap-2 bg-pop-pink text-white px-4 py-2 rounded-xl border-2 border-black shadow-neo-sm hover:scale-105 transition-transform font-bold text-sm"
                >
                    <Sparkles className="w-4 h-4" />
                    Story Mode
                </button>
            )}
        </div>

        {entries.length === 0 ? (
            <div className="text-center mt-20 opacity-50">
                <Book className="w-20 h-20 mx-auto mb-4" />
                <p className="text-xl font-bold">It's empty here!</p>
                <p>Search for words to fill your notebook.</p>
            </div>
        ) : (
            <div className="grid gap-4">
                {entries.map(entry => (
                    <div 
                        key={entry.id} 
                        onClick={() => onSelect(entry)}
                        className="bg-white p-4 rounded-2xl border-2 border-black shadow-neo-sm hover:shadow-neo hover:-translate-y-1 transition-all cursor-pointer flex justify-between items-center"
                    >
                        <div>
                            <h3 className="font-bold text-xl">{entry.term}</h3>
                            <p className="text-gray-500 text-sm truncate max-w-[200px]">{entry.definition}</p>
                        </div>
                        <span className="text-2xl">
                            <ArrowRight className="w-5 h-5 text-gray-300" />
                        </span>
                    </div>
                ))}
            </div>
        )}

        <Modal isOpen={isStoryMode} onClose={() => setIsStoryMode(false)} title="AI Story Generator">
            {generating ? (
                <div className="text-center py-10">
                    <Loader2 className="w-10 h-10 animate-spin mx-auto text-pop-pink mb-4" />
                    <p className="font-bold text-gray-500">Weaving your words into a tale...</p>
                </div>
            ) : (
                <div className="prose">
                    <div className="whitespace-pre-wrap leading-relaxed text-lg text-gray-800">{story}</div>
                </div>
            )}
        </Modal>
    </div>
  );
};

// 5. Flashcard Mode
const FlashcardView: React.FC<{ entries: DictionaryEntry[] }> = ({ entries }) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);

    if (entries.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center p-6">
                <Brain className="w-16 h-16 text-gray-300 mb-4" />
                <h2 className="text-xl font-bold">No cards yet</h2>
                <p className="text-gray-500">Add words to your notebook first.</p>
            </div>
        );
    }

    const current = entries[currentIndex];

    const nextCard = () => {
        setIsFlipped(false);
        setTimeout(() => {
            setCurrentIndex((prev) => (prev + 1) % entries.length);
        }, 200);
    };

    return (
        <div className="flex flex-col items-center justify-center h-[80vh] p-4">
            {/* Card Container */}
            <div 
                className="relative w-full max-w-sm aspect-[3/4] cursor-pointer perspective-1000"
                onClick={() => setIsFlipped(!isFlipped)}
            >
                <div className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
                    
                    {/* FRONT */}
                    <div className="absolute w-full h-full bg-white rounded-[2rem] border-4 border-black shadow-neo-lg flex flex-col items-center justify-center p-6 backface-hidden overflow-hidden">
                        <div className="absolute top-4 right-4 text-xs font-bold bg-gray-100 px-2 py-1 rounded text-gray-500">TAP TO FLIP</div>
                        {current.imageUrl ? (
                            <img src={current.imageUrl} alt="hint" className="w-48 h-48 object-contain mb-6 rounded-xl" />
                        ) : (
                            <div className="w-32 h-32 bg-pop-yellow/20 rounded-full mb-6 flex items-center justify-center">
                                <span className="text-4xl text-pop-purple font-bold">?</span>
                            </div>
                        )}
                        <h2 className="text-4xl font-display font-bold text-center">{current.term}</h2>
                         <p className="mt-4 text-gray-400 text-sm font-bold">Card {currentIndex + 1} / {entries.length}</p>
                    </div>

                    {/* BACK */}
                    <div className="absolute w-full h-full bg-pop-purple rounded-[2rem] border-4 border-black shadow-neo-lg flex flex-col items-center justify-center p-8 backface-hidden rotate-y-180 text-white">
                         <h3 className="text-2xl font-bold mb-4 text-center">{current.definition}</h3>
                         <div className="w-full h-px bg-white/30 my-4"></div>
                         {current.examples && current.examples[0] ? (
                            <>
                              <p className="text-center italic text-white/90">"{current.examples[0].text}"</p>
                              <p className="text-center text-sm mt-2 text-white/70">{current.examples[0].translation}</p>
                            </>
                         ) : (
                             <p className="text-center italic text-white/90">{current.usageNote}</p>
                         )}
                    </div>
                </div>
            </div>

            {/* Controls */}
            <div className="mt-8 flex gap-6">
                <IconButton onClick={(e) => { e.stopPropagation(); nextCard(); }}>
                    <RotateCcw className="w-6 h-6 text-gray-600" />
                </IconButton>
                <PrimaryButton onClick={(e) => { e.stopPropagation(); nextCard(); }} className="py-2 px-8 text-sm">
                    Next Card
                </PrimaryButton>
            </div>
        </div>
    );
};

// --- Main App Component ---
const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('SETUP');
  const [nativeLang, setNativeLang] = useState<Language>(Language.English);
  const [targetLang, setTargetLang] = useState<Language>(Language.Spanish);
  
  const [currentEntry, setCurrentEntry] = useState<DictionaryEntry | null>(null);
  const [notebook, setNotebook] = useState<DictionaryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSetupComplete = (n: Language, t: Language) => {
    setNativeLang(n);
    setTargetLang(t);
    setView('SEARCH');
  };

  const handleSearch = async (term: string) => {
    setLoading(true);
    setView('SEARCH'); // Keep UI steady while loading

    // 1. Fire Audio Request IMMEDIATELY (Parallel)
    const ttsPromise = Gemini.generateTTS(term);

    try {
      // 2. Fire Text Request
      const textData = await Gemini.lookupTerm(term, nativeLang, targetLang);

      // 3. Create Base Entry & Show Immediately (Optimistic Render)
      const baseEntry: DictionaryEntry = {
          id: Date.now().toString(),
          term: term,
          nativeLang: nativeLang,
          targetLang: targetLang,
          definition: textData.definition!,
          examples: textData.examples || [],
          usageNote: textData.usageNote || "No usage notes available.",
          grammarTip: textData.grammarTip,
          extractedWords: textData.extractedWords,
          isSentence: textData.isSentence,
          imageUrl: undefined, // Loading
          audioData: undefined, // Loading
          timestamp: Date.now()
      };

      setCurrentEntry(baseEntry);
      setView('RESULT');
      setLoading(false); // Stop blocking loader, user sees definition now

      // 4. Handle Background Media Loading
      let imagePromise: Promise<string | undefined> = Promise.resolve(undefined);
      if (textData.shouldVisualize) {
        imagePromise = Gemini.generateConceptImage(term, targetLang);
      }

      // Wait for media
      const [audioData, imageUrl] = await Promise.all([ttsPromise, imagePromise]);

      // 5. Update Entry with Media
      setCurrentEntry(prev => {
        // Only update if the user is still looking at the same entry
        if (!prev || prev.id !== baseEntry.id) return prev;
        return {
          ...prev,
          audioData,
          imageUrl
        };
      });

    } catch (error) {
      console.error(error);
      alert("Oops! Something went wrong looking that up.");
      setLoading(false);
    }
  };

  // Helper for background fetch when adding words from sentences
  const fetchForBackgroundAdd = async (term: string) => {
     const textData = await Gemini.lookupTerm(term, nativeLang, targetLang);
     let imageUrl = undefined;
     if (textData.shouldVisualize) {
        imageUrl = await Gemini.generateConceptImage(term, targetLang);
     }
     const audioData = await Gemini.generateTTS(term);
     
     return {
        id: Date.now().toString() + Math.random(),
        term,
        nativeLang,
        targetLang,
        definition: textData.definition!,
        examples: textData.examples || [],
        usageNote: textData.usageNote || "",
        grammarTip: textData.grammarTip,
        extractedWords: textData.extractedWords,
        isSentence: textData.isSentence,
        imageUrl,
        audioData,
        timestamp: Date.now()
     } as DictionaryEntry;
  };

  const handleQuickAddWord = async (term: string) => {
    // Background fetch for adding a specific word from a sentence
    try {
        const entry = await fetchForBackgroundAdd(term);
        if (entry) {
            setNotebook(prev => {
                if (prev.some(e => e.term === entry.term)) return prev;
                return [entry, ...prev];
            });
        }
    } catch (e) {
        console.error("Failed to quick add", e);
    }
  };

  const toggleSave = (entry: DictionaryEntry) => {
    if (notebook.some(e => e.term === entry.term)) {
        setNotebook(prev => prev.filter(e => e.term !== entry.term));
    } else {
        setNotebook(prev => [entry, ...prev]);
    }
  };

  const isSaved = currentEntry ? notebook.some(e => e.term === currentEntry.term) : false;

  return (
    <div className="min-h-screen bg-pop-bg font-sans text-gray-900">
      {view === 'SETUP' && <SetupScreen onComplete={handleSetupComplete} />}
      
      {view !== 'SETUP' && (
        <>
          <SearchHeader onSearch={handleSearch} savedCount={notebook.length} onViewChange={setView} />
          
          <main className="container mx-auto px-4 pt-4">
            {view === 'SEARCH' && !currentEntry && (
              <div className="text-center mt-20 text-gray-400">
                <Sparkles className="w-24 h-24 mx-auto mb-4 text-pop-yellow" />
                <h2 className="text-2xl font-bold text-gray-500">Start typing to explore!</h2>
              </div>
            )}

            {view === 'RESULT' && currentEntry && (
              <ResultCard 
                entry={currentEntry} 
                onSave={toggleSave} 
                onQuickAdd={handleQuickAddWord}
                isSaved={isSaved}
                notebook={notebook}
                nativeLang={nativeLang}
                targetLang={targetLang}
              />
            )}
            
            {view === 'SEARCH' && currentEntry && (
               <ResultCard 
                entry={currentEntry} 
                onSave={toggleSave} 
                onQuickAdd={handleQuickAddWord}
                isSaved={isSaved}
                notebook={notebook}
                nativeLang={nativeLang}
                targetLang={targetLang}
               />
            )}

            {view === 'NOTEBOOK' && (
              <NotebookView 
                entries={notebook} 
                onSelect={(e) => { setCurrentEntry(e); setView('RESULT'); }}
                nativeLang={nativeLang}
                targetLang={targetLang}
              />
            )}

            {view === 'FLASHCARDS' && (
              <FlashcardView entries={notebook} />
            )}
          </main>
        </>
      )}

      {loading && <FullScreenLoader />}
    </div>
  );
};

export default App;