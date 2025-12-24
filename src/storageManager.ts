import * as vscode from 'vscode';
import { Question, AnswerRecord, Statistics, QuizProgress, StorageData } from './types';

export class StorageManager {
    private readonly storageKey = 'ham-radio-quiz-storage';
    private defaultQuestions: Question[] = [];
    private _onStatisticsChanged = new vscode.EventEmitter<Statistics>();
    public readonly onStatisticsChanged = this._onStatisticsChanged.event;

    constructor(private readonly context: vscode.ExtensionContext) {
        this.loadDefaultQuestions();
    }

    private async loadDefaultQuestions() {
        try {
            // 从JSON文件加载默认题目
            const questionsUri = vscode.Uri.joinPath(this.context.extensionUri, 'src', 'questions.json');
            
            // 由于TS编译后JS文件和JSON文件位置不同，我们需要从dist目录读取
            // 这里我们使用globalState来检查是否是首次加载，以避免重复初始化
            const storedData = this.context.globalState.get<StorageData>(this.storageKey);
            if (!storedData) {
                // 如果没有存储数据，则加载默认题目
                const defaultQuestionsRaw = await vscode.workspace.fs.readFile(questionsUri);
                const defaultQuestions = JSON.parse(Buffer.from(defaultQuestionsRaw).toString()) as Question[];
                
                // 转换日期字符串为Date对象
                this.defaultQuestions = defaultQuestions.map(q => ({
                    ...q,
                    createdAt: new Date(q.createdAt)
                }));
                
                // 初始化存储数据
                const defaultStorage: StorageData = {
                    questions: this.defaultQuestions,
                    answerRecords: [],
                    statistics: {
                        totalQuestions: this.defaultQuestions.length,
                        answeredQuestions: 0,
                        correctAnswers: 0,
                        categoryStats: this.calculateDefaultCategoryStats(this.defaultQuestions),
                        difficultyStats: this.calculateDefaultDifficultyStats(this.defaultQuestions)
                    },
                    quizProgress: {
                        currentQuestionIndex: 0,
                        completedQuestions: [],
                        lastAccessed: new Date()
                    }
                };
                
                await this.context.globalState.update(this.storageKey, defaultStorage);
            }
        } catch (error) {
            console.error('加载默认题目失败:', error);
            
            // 如果无法加载JSON文件，使用硬编码的默认题目
            this.defaultQuestions = [
                {
                    id: '1',
                    type: 'single',
                    category: '基础概念',
                    difficulty: 'easy',
                    question: '业余无线电爱好者的首要责任是？',
                    options: [
                        '遵守相关法律法规',
                        '追求设备的高性能',
                        '参与竞赛活动',
                        '扩大通信范围'
                    ],
                    correctAnswers: [0],
                    explanation: '业余无线电爱好者必须遵守国家和国际相关法律法规，确保通信活动合法合规。',
                    createdAt: new Date()
                },
                {
                    id: '2',
                    type: 'multiple',
                    category: '设备操作',
                    difficulty: 'medium',
                    question: '以下哪些操作可能导致业余电台干扰其他通信？',
                    options: [
                        '使用超出许可范围的频率',
                        '发射功率超过规定限制',
                        '使用不合适的天线',
                        '在安静时段操作'
                    ],
                    correctAnswers: [0, 1, 2],
                    explanation: '超出许可频率、发射功率过高或使用不合适的天线都可能导致干扰，而安静时段操作通常不会造成干扰。',
                    createdAt: new Date()
                },
                {
                    id: '3',
                    type: 'single',
                    category: '呼号知识',
                    difficulty: 'easy',
                    question: '中国业余无线电呼号的前缀不包括以下哪项？',
                    options: [
                        'BA',
                        'BD',
                        'BH',
                        'BC'
                    ],
                    correctAnswers: [3],
                    explanation: '中国业余无线电呼号前缀包括BA、BD、BH等，BC不是业余无线电呼号前缀。',
                    createdAt: new Date()
                }
            ];
        }
    }

    private calculateDefaultCategoryStats(questions: Question[]): Record<string, { total: number; correct: number }> {
        const categoryStats: Record<string, { total: number; correct: number }> = {};
        
        for (const question of questions) {
            if (!categoryStats[question.category]) {
                categoryStats[question.category] = { total: 0, correct: 0 };
            }
            categoryStats[question.category].total++;
        }
        
        return categoryStats;
    }

    private calculateDefaultDifficultyStats(questions: Question[]): Record<'easy' | 'medium' | 'hard', { total: number; correct: number }> {
        const difficultyStats: Record<'easy' | 'medium' | 'hard', { total: number; correct: number }> = {
            easy: { total: 0, correct: 0 },
            medium: { total: 0, correct: 0 },
            hard: { total: 0, correct: 0 }
        };
        
        for (const question of questions) {
            difficultyStats[question.difficulty].total++;
        }
        
        return difficultyStats;
    }

    private async getData(): Promise<StorageData> {
        const data = this.context.globalState.get<StorageData>(this.storageKey);
        if (!data) {
            // 如果数据不存在，会通过构造函数中的逻辑初始化
            const defaultData: StorageData = {
                questions: this.defaultQuestions,
                answerRecords: [],
                statistics: {
                    totalQuestions: this.defaultQuestions.length,
                    answeredQuestions: 0,
                    correctAnswers: 0,
                    categoryStats: this.calculateDefaultCategoryStats(this.defaultQuestions),
                    difficultyStats: this.calculateDefaultDifficultyStats(this.defaultQuestions)
                },
                quizProgress: {
                    currentQuestionIndex: 0,
                    completedQuestions: [],
                    lastAccessed: new Date()
                }
            };
            await this.context.globalState.update(this.storageKey, defaultData);
            return defaultData;
        }
        return data;
    }

    private async saveData(data: StorageData): Promise<void> {
        await this.context.globalState.update(this.storageKey, data);
    }

    // Question Management
    async getQuestions(): Promise<Question[]> {
        const data = await this.getData();
        return data.questions;
    }

    async addQuestion(question: Question): Promise<void> {
        const data = await this.getData();
        data.questions.push(question);
        data.statistics.totalQuestions++;
        
        if (!data.statistics.categoryStats[question.category]) {
            data.statistics.categoryStats[question.category] = { total: 0, correct: 0 };
        }
        data.statistics.categoryStats[question.category].total++;
        
        data.statistics.difficultyStats[question.difficulty].total++;
        
        await this.saveData(data);
    }

    async updateQuestion(updatedQuestion: Question): Promise<void> {
        const data = await this.getData();
        const index = data.questions.findIndex(q => q.id === updatedQuestion.id);
        if (index !== -1) {
            const oldQuestion = data.questions[index];
            data.questions[index] = updatedQuestion;
            
            // Update statistics if category or difficulty changed
            if (oldQuestion.category !== updatedQuestion.category) {
                data.statistics.categoryStats[oldQuestion.category].total--;
                if (!data.statistics.categoryStats[updatedQuestion.category]) {
                    data.statistics.categoryStats[updatedQuestion.category] = { total: 0, correct: 0 };
                }
                data.statistics.categoryStats[updatedQuestion.category].total++;
            }
            
            if (oldQuestion.difficulty !== updatedQuestion.difficulty) {
                data.statistics.difficultyStats[oldQuestion.difficulty].total--;
                data.statistics.difficultyStats[updatedQuestion.difficulty].total++;
            }
            
            await this.saveData(data);
        }
    }

    async deleteQuestion(questionId: string): Promise<void> {
        const data = await this.getData();
        const index = data.questions.findIndex(q => q.id === questionId);
        if (index !== -1) {
            const question = data.questions[index];
            data.questions.splice(index, 1);
            data.statistics.totalQuestions--;
            
            data.statistics.categoryStats[question.category].total--;
            if (data.statistics.categoryStats[question.category].total === 0) {
                delete data.statistics.categoryStats[question.category];
            }
            
            data.statistics.difficultyStats[question.difficulty].total--;
            
            await this.saveData(data);
        }
    }

    // Answer Records
    async recordAnswer(questionId: string, selectedAnswers: number[], isCorrect: boolean): Promise<void> {
        const data = await this.getData();
        const question = data.questions.find(q => q.id === questionId);
        
        if (question) {
            // 新的答题记录，每次答题都计入统计
            const answerRecord: AnswerRecord = {
                questionId,
                selectedAnswers,
                isCorrect,
                timestamp: new Date()
            };
            
            data.answerRecords.push(answerRecord);
            
            // 增加已回答题目数（每次答题都计入）
            data.statistics.answeredQuestions++;
            
            // 确保分类统计存在
            if (!data.statistics.categoryStats[question.category]) {
                data.statistics.categoryStats[question.category] = { total: 0, correct: 0 };
            }
            
            // 更新分类统计（每次答题都计入）
            data.statistics.categoryStats[question.category].total++;
            if (isCorrect) {
                data.statistics.categoryStats[question.category].correct++;
            }
            
            // 更新难度统计（每次答题都计入）
            data.statistics.difficultyStats[question.difficulty].total++;
            if (isCorrect) {
                data.statistics.difficultyStats[question.difficulty].correct++;
            }
            
            // 更新总体正确答案数
            if (isCorrect) {
                data.statistics.correctAnswers++;
            }
            
            await this.saveData(data);
            
            this._onStatisticsChanged.fire(data.statistics);
        }
    }

    async getAnswerRecords(): Promise<AnswerRecord[]> {
        const data = await this.getData();
        return data.answerRecords;
    }

    // Statistics
    async getStatistics(): Promise<Statistics> {
        const data = await this.getData();
        let isUpdated = false;
        
        // 确保统计数据的一致性，防止correctAnswers大于answeredQuestions
        if (data.statistics.correctAnswers > data.statistics.answeredQuestions) {
            data.statistics.correctAnswers = data.statistics.answeredQuestions;
            isUpdated = true;
        }
        
        // 确保分类统计的一致性，防止correct大于total
        for (const category in data.statistics.categoryStats) {
            const stats = data.statistics.categoryStats[category];
            if (stats.correct > stats.total) {
                stats.correct = stats.total;
                isUpdated = true;
            }
        }
        
        // 确保难度统计的一致性，防止correct大于total
        for (const difficulty in data.statistics.difficultyStats) {
            const stats = data.statistics.difficultyStats[difficulty as 'easy' | 'medium' | 'hard'];
            if (stats.correct > stats.total) {
                stats.correct = stats.total;
                isUpdated = true;
            }
        }
        
        // 如果数据有更新，保存到存储
        if (isUpdated) {
            await this.saveData(data);
        }
        
        return data.statistics;
    }

    // Quiz Progress
    async getQuizProgress(): Promise<QuizProgress> {
        const data = await this.getData();
        return data.quizProgress;
    }

    async updateQuizProgress(progress: QuizProgress): Promise<void> {
        const data = await this.getData();
        data.quizProgress = progress;
        await this.saveData(data);
    }

    async resetQuizProgress(): Promise<void> {
        const data = await this.getData();
        data.quizProgress = {
            currentQuestionIndex: 0,
            completedQuestions: [],
            lastAccessed: new Date()
        };
        await this.saveData(data);
    }
    
    async resetStatistics(): Promise<void> {
        const data = await this.getData();
        
        // 重置总体统计
        data.statistics.answeredQuestions = 0;
        data.statistics.correctAnswers = 0;
        
        // 重置分类统计
        for (const category in data.statistics.categoryStats) {
            data.statistics.categoryStats[category] = { total: 0, correct: 0 };
        }
        
        // 重置难度统计
        for (const difficulty in data.statistics.difficultyStats) {
            data.statistics.difficultyStats[difficulty as 'easy' | 'medium' | 'hard'] = { total: 0, correct: 0 };
        }
        
        // 清空答题记录
        data.answerRecords = [];
        
        await this.saveData(data);
        
        // 触发统计数据变化事件
        this._onStatisticsChanged.fire(data.statistics);
    }
}