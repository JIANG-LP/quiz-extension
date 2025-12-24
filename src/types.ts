export interface Question {
    id: string;
    type: 'single' | 'multiple';
    category: string;
    difficulty: 'easy' | 'medium' | 'hard';
    question: string;
    options: string[];
    correctAnswers: number[];
    explanation: string;
    createdAt: Date;
}

export interface AnswerRecord {
    questionId: string;
    selectedAnswers: number[];
    isCorrect: boolean;
    timestamp: Date;
}

export interface Statistics {
    totalQuestions: number;
    answeredQuestions: number;
    correctAnswers: number;
    categoryStats: Record<string, {
        total: number;
        correct: number;
    }>;
    difficultyStats: Record<'easy' | 'medium' | 'hard', {
        total: number;
        correct: number;
    }>;
}

export interface QuizProgress {
    currentQuestionIndex: number;
    completedQuestions: string[];
    lastAccessed: Date;
}

export interface StorageData {
    questions: Question[];
    answerRecords: AnswerRecord[];
    statistics: Statistics;
    quizProgress: QuizProgress;
}