export interface VocabularyItem {
  word: string;
  ipa?: string;
  article?: string;
  plural?: string;
  arabic?: string;
  meaning?: string;
  examples?: string[];
}

export interface Lesson {
  language?: string;
  cefr?: string;
  lesson_number?: string | number;
  title?: string;
  setting?: string;
  protagonist?: string;
  conflict?: string;
  lesson_id?: string;
  grammar_point?: string;
  conjugation_table?: string;
  narrative_phases?: {
    encounter?: string;
    complexity?: string;
    resolution?: string;
  };
  dialogue?: string;
  arabic_sync?: {
    encounter?: string;
    complexity?: string;
    resolution?: string;
    dialogue?: string;
  };
  vocabulary?: VocabularyItem[];
  expressions_100?: string[];
}
