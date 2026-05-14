import { GoogleGenAI, Type } from '@google/genai';
import { Loader2 } from 'lucide-react';
import React, { useState } from 'react';
import { Lesson } from '../types';

interface ExerciseGeneratorProps {
  lesson: Lesson;
}

interface Exercise {
  type: string;
  question: string;
  options?: string[];
  answer: string;
  explanation: string;
}

export default function ExerciseGenerator({ lesson }: ExerciseGeneratorProps) {
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [inputValue, setInputValue] = useState<string>('');

  const generateExercise = async () => {
    setLoading(true);
    setExercise(null);
    setSelectedOption(null);
    setIsCorrect(null);
    setInputValue('');

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error('Gemini API Key is missing. Please configure it in the secrets settings.');
      }
      const ai = new GoogleGenAI({ apiKey });

      const prompt = `Based on the following lesson content, create a short interactive exercise for a language learner.
The exercise should test their comprehension or vocabulary.
Lesson Context:
Title: ${lesson.title}
Setting: ${lesson.setting}
Protagonist: ${lesson.protagonist}
Conflict: ${lesson.conflict}
Vocabulary: ${lesson.vocabulary?.map(v => v.word).join(', ')}
Dialogue: ${lesson.dialogue}

Generate a JSON object with:
- "type": either "multiple-choice" or "fill-in-the-blank".
- "question": the question or sentence to complete (use ____ for the blank).
- "options": providing 3-4 options if it's multiple-choice (leave empty for fill-in-the-blank).
- "answer": the correct answer.
- "explanation": a brief explanation of why the answer is correct.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                description: 'Exercise type: "multiple-choice" or "fill-in-the-blank"',
              },
              question: {
                type: Type.STRING,
                description: 'The question or fill-in-the-blank sentence',
              },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'The options for multiple-choice, empty if fill-in-the-blank',
              },
              answer: {
                type: Type.STRING,
                description: 'The exact correct answer',
              },
              explanation: {
                type: Type.STRING,
                description: 'Explanation for the correct answer',
              },
            },
            required: ['type', 'question', 'answer', 'explanation'],
          },
        },
      });

      const jsonStr = response.text?.trim();
      if (jsonStr) {
        setExercise(JSON.parse(jsonStr));
      }
    } catch (err) {
      console.error('Failed to generate exercise', err);
      alert(err instanceof Error ? err.message : 'Error generating exercise');
    } finally {
      setLoading(false);
    }
  };

  const checkAnswer = (userAnswer: string) => {
    if (!exercise) return;
    const correct = exercise.answer.trim().toLowerCase() === userAnswer.trim().toLowerCase();
    setIsCorrect(correct);
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="flex items-center justify-between bg-[#1a1e27] p-4 rounded-xl shrink-0">
        <div>
          <h3 className="text-white font-semibold">AI Generated Practice</h3>
          <p className="text-slate-400 text-sm">Test your knowledge of this lesson's vocabulary and context.</p>
        </div>
        <button
          onClick={generateExercise}
          disabled={loading}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
        >
          {loading ? (
            <><Loader2 className="animate-spin" size={16} /> Generating...</>
          ) : (
            'Generate Exercise'
          )}
        </button>
      </div>

      {exercise && (
        <div className="bg-[#0e121c] p-6 rounded-2xl border border-[#2a2e3a] flex-1 overflow-y-auto">
          <div className="mb-4">
            <span className="inline-block px-2 py-1 bg-slate-800 text-xs font-mono text-slate-300 rounded mb-3 outline outline-1 outline-slate-700">
              {exercise.type === 'multiple-choice' ? 'Multiple Choice' : 'Fill in the Blank'}
            </span>
            <h4 className="text-xl text-white font-medium mb-6 leading-relaxed">
              {exercise.question}
            </h4>
          </div>

          <div className="space-y-4">
            {exercise.type === 'multiple-choice' && exercise.options && exercise.options.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {exercise.options.map((opt, idx) => {
                  const isSelected = selectedOption === opt;
                  let bgClasses = 'bg-[#1a1e27] hover:bg-[#252a36] border-transparent';
                  if (isSelected) {
                    bgClasses = isCorrect === null 
                      ? 'bg-blue-900/50 border-blue-500 text-blue-100'
                      : isCorrect && exercise.answer === opt
                        ? 'bg-emerald-900/50 border-emerald-500 text-emerald-100'
                        : 'bg-rose-900/50 border-rose-500 text-rose-100';
                  } else if (isCorrect !== null && exercise.answer === opt) {
                    // Show correct answer if they got it wrong
                    bgClasses = 'bg-emerald-900/50 border-emerald-500 text-emerald-100 opacity-80';
                  }

                  return (
                    <button
                      key={idx}
                      disabled={isCorrect !== null}
                      onClick={() => {
                        setSelectedOption(opt);
                        checkAnswer(opt);
                      }}
                      className={`text-left p-4 rounded-xl border text-[0.95rem] transition-all disabled:cursor-default ${bgClasses}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isCorrect !== null}
                  placeholder="Type your answer here..."
                  className="flex-1 bg-[#1a1e27] border border-[#2a2e3a] p-3 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && inputValue.trim()) checkAnswer(inputValue);
                  }}
                />
                <button
                  onClick={() => checkAnswer(inputValue)}
                  disabled={!inputValue.trim() || isCorrect !== null}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:hover:bg-emerald-600 text-white px-6 py-3 rounded-xl font-medium transition-colors"
                >
                  Submit
                </button>
              </div>
            )}
          </div>

          {isCorrect !== null && (
            <div className={`mt-6 p-4 rounded-xl border ${isCorrect ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-amber-500/10 border-amber-500/30'}`}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {isCorrect ? '✅' : '❌'}
                </div>
                <div>
                  <h5 className={`font-semibold mb-1 ${isCorrect ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {isCorrect ? 'Correct!' : `Not quite. The answer is: ${exercise.answer}`}
                  </h5>
                  <p className="text-slate-300 text-sm leading-relaxed">
                    {exercise.explanation}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
