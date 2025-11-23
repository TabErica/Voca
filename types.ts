export enum Language {
  English = 'English',
  Chinese = 'Chinese (Simplified)',
  Spanish = 'Spanish',
  French = 'French',
  German = 'German',
  Japanese = 'Japanese',
  Korean = 'Korean',
  Portuguese = 'Portuguese',
  Russian = 'Russian',
  Arabic = 'Arabic',
}

export interface Example {
  text: string;
  translation: string;
}

export interface DictionaryEntry {
  id: string;
  term: string;
  nativeLang: Language;
  targetLang: Language;
  definition: string;
  examples: Example[];
  usageNote: string; // The "fun friend" explanation
  grammarTip?: string; // Short, sharp tip for abstract/function words
  imageUrl?: string;
  audioData?: string; // Base64 for the main term
  timestamp: number;
  isSentence?: boolean; // New: detects if input is a sentence
  extractedWords?: { term: string; translation: string }[]; // New: keywords from sentence
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export type ViewState = 'SETUP' | 'SEARCH' | 'RESULT' | 'NOTEBOOK' | 'FLASHCARDS';

export interface FlashcardData {
  front: {
    term: string;
    imageUrl?: string;
  };
  back: {
    definition: string;
    example: string;
  };
}