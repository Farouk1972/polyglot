import { GoogleGenAI, Type, Schema } from '@google/genai';
import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Ensure the API key is set
if (!process.env.GEMINI_API_KEY) {
  console.error("FATAL: GEMINI_API_KEY environment variable is not set.");
  console.error("Please add it to your .env file.");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const modelName = 'gemini-2.5-pro'; // Recommended model for heavy processing and reasoning

const LANGUAGES = ['English', 'Spanish', 'French', 'German'];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const LESSONS_PER_LEVEL = 100; // 4 * 6 * 100 = 2400 lessons total
const OUTPUT_DIR = path.join(process.cwd(), 'polyglot_2400_lessons');

// Define the response schema matching the requested Deep Study Curriculum
const lessonSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    language: { type: Type.STRING },
    cefr: { type: Type.STRING },
    lesson_number: { type: Type.INTEGER },
    title: { type: Type.STRING },
    setting: { type: Type.STRING },
    protagonist: { type: Type.STRING },
    conflict: { type: Type.STRING },
    lesson_id: { type: Type.STRING },
    grammar_point: { type: Type.STRING, description: "Detailed grammar deconstruction with Rules, Pitfalls, and Pro-Tips." },
    conjugation_table: { type: Type.STRING, description: "Full morphological conjugation table." },
    narrative_phases: {
      type: Type.OBJECT,
      properties: {
        encounter: { type: Type.STRING, description: "First part of the narrative." },
        complexity: { type: Type.STRING, description: "Second part of the narrative." },
        resolution: { type: Type.STRING, description: "Final part of the narrative." },
      },
      required: ["encounter", "complexity", "resolution"]
    },
    dialogue: { type: Type.STRING, description: "Situational dialogue connected directly to the story phase." },
    arabic_sync: {
      type: Type.OBJECT,
      properties: {
        encounter: { type: Type.STRING },
        complexity: { type: Type.STRING },
        resolution: { type: Type.STRING },
        dialogue: { type: Type.STRING },
      },
      required: ["encounter", "complexity", "resolution", "dialogue"]
    },
    vocabulary: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          ipa: { type: Type.STRING },
          article: { type: Type.STRING },
          plural: { type: Type.STRING },
          arabic: { type: Type.STRING },
          meaning: { type: Type.STRING },
          examples: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "5 distinct situational usage examples: Formal, Daily, Professional, Linguistic, and Slang."
          }
        },
        required: ["word", "ipa", "arabic", "meaning", "examples"]
      },
      description: "Exactly 10 vocabulary words."
    },
    expressions_100: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Exactly 100 practical phrases related to the lesson module."
    }
  },
  required: [
    "language", "cefr", "lesson_number", "title", "setting", "protagonist", "conflict",
    "lesson_id", "grammar_point", "conjugation_table", "narrative_phases", "dialogue", 
    "arabic_sync", "vocabulary", "expressions_100"
  ]
};

async function generateLesson(language: string, level: string, lessonNumber: number, maxRetries = 3): Promise<boolean> {
  const dirPath = path.join(OUTPUT_DIR, language, level);
  fs.mkdirSync(dirPath, { recursive: true });
  
  // Format: French_A1_001.json
  const fileName = `${language}_${level}_${lessonNumber.toString().padStart(3, '0')}.json`;
  const filePath = path.join(dirPath, fileName);
  
  // RESUMABLE WORKFLOW: Skip if file already exists
  if (fs.existsSync(filePath)) {
    console.log(`[SKIP] ${fileName} already exists.`);
    return true;
  }

  const prompt = `
Generate Lesson ${lessonNumber} for ${language} level ${level} based on the "Deep Study" Curriculum.
Parameters:
- The narrative should exceed 850 words combining Encounter, Complexity, and Resolution.
- No repetition across languages. Ensure unique protagonist and setting per lesson context.
- Include comprehensive Arabic translations for all phases and dialogues.
- 10 Scientific lexicon entries with IPA, articles, plurals, and exactly 5 examples each (Formal, Daily, Professional, Linguistic, Slang).
- Exactly 100 practical functional expressions related to the topic.
- A detailed Mastery HUD including Grammar Deconstruction and Conjugation Matrix.
  `;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[START] Generating: ${language} ${level} L${lessonNumber} (Attempt ${attempt})...`);
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: lessonSchema,
          temperature: 0.7,
        }
      });

      const text = response.text();
      if (!text) throw new Error("Empty response from model");

      // Validate json syntax just in case
      JSON.parse(text); 
      
      fs.writeFileSync(filePath, text);
      console.log(`[SUCCESS] Saved -> ${filePath}`);
      return true;

    } catch (error: any) {
      console.error(`[ERROR] Attempt ${attempt} failed for ${fileName}:`, error.message);
      if (attempt === maxRetries) {
        console.error(`[FATAL] Giving up on ${fileName} after ${maxRetries} attempts.`);
        return false;
      }
      // Exponential backoff: Wait 5s, then 10s... before retrying
      const delay = attempt * 5000;
      console.log(`[WAIT] Retrying in ${delay}ms...`);
      await new Promise(r => setTimeout(r, delay));
    }
  }
  return false;
}

// Simple concurrency limiter to avoid blasting the API and exceeding limits
async function runWithConcurrency(tasks: (() => Promise<void>)[], concurrencyLimit: number) {
  const executing = new Set<Promise<void>>();
  for (const task of tasks) {
    const p = task().then(() => { executing.delete(p); });
    executing.add(p);
    if (executing.size >= concurrencyLimit) {
      // Wait for at least one task to finish before adding more
      await Promise.race(executing);
    }
  }
  // Wait for the remaining tasks
  await Promise.all(executing);
}

async function runBatch() {
  console.log("Starting Polyglot 2400 Generator...");
  const tasks: (() => Promise<void>)[] = [];
  
  for (const lang of LANGUAGES) {
    for (const level of LEVELS) {
      for (let i = 1; i <= LESSONS_PER_LEVEL; i++) {
        tasks.push(async () => {
          await generateLesson(lang, level, i);
        });
      }
    }
  }
  
  // Set Concurrency Limit. (3 concurrent API calls is usually a safe amount for Gemini 2.5 Pro quotas to avoid rate-limits while speeding things up)
  const CONCURRENCY_LIMIT = 3; 
  console.log(`Queued ${tasks.length} lessons. Running with concurrency of ${CONCURRENCY_LIMIT}...`);
  
  await runWithConcurrency(tasks, CONCURRENCY_LIMIT);
  
  console.log("Generation complete! All lessons have been compiled.");
}

runBatch();
