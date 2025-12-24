import * as vscode from 'vscode';
import { StorageManager } from './storageManager';
import { Question, Statistics } from './types';

// 定义树节点类型
export class QuestionTreeNode implements vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly question?: Question,
        public readonly category?: string,
        public readonly difficulty?: 'easy' | 'medium' | 'hard'
    ) {}
    
    get tooltip(): string {
        if (this.question) {
            return `${this.question.question}`;
        }
        return this.label;
    }
    
    get description(): string {
        if (this.question) {
            return this.question.difficulty;
        }
        return '';
    }
    
    get command(): vscode.Command | undefined {
        if (this.question) {
            return {
                command: 'ham-radio-quiz.viewQuestionDetail',
                title: '查看题目详情',
                arguments: [this.question]
            };
        }
        return undefined;
    }
    
    get contextValue(): string | undefined {
        if (this.question) {
            return 'question';
        } else if (this.category) {
            return 'category';
        } else if (this.difficulty) {
            return 'difficulty';
        }
        return undefined;
    }
    
    iconPath?: vscode.ThemeIcon | string | vscode.Uri;
}

export class StatisticsTreeNode implements vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly value?: string | number
    ) {}
    
    get tooltip(): string {
        return `${this.label}: ${this.value}`;
    }
    
    get description(): string {
        return this.value?.toString() || '';
    }
    
    command?: vscode.Command;
    iconPath?: vscode.ThemeIcon | string | vscode.Uri;
    contextValue?: string;
}

// 实现QuestionTreeDataProvider
export class QuestionTreeDataProvider implements vscode.TreeDataProvider<QuestionTreeNode> {
    private _onDidChangeTreeData: vscode.EventEmitter<QuestionTreeNode | undefined> = new vscode.EventEmitter<QuestionTreeNode | undefined>();
    readonly onDidChangeTreeData: vscode.Event<QuestionTreeNode | undefined> = this._onDidChangeTreeData.event;
    
    constructor(private readonly storageManager: StorageManager) {}
    
    refresh(): void {
        this._onDidChangeTreeData.fire(undefined);
    }
    
    getTreeItem(element: QuestionTreeNode): vscode.TreeItem {
        return element;
    }
    
    async getChildren(element?: QuestionTreeNode): Promise<QuestionTreeNode[]> {
        if (!element) {
            // 返回根节点：分类节点和难度节点
            return this.getRootNodes();
        } else if (element.category) {
            // 返回分类下的题目
            return this.getQuestionsByCategory(element.category);
        } else if (element.difficulty) {
            // 返回难度下的题目
            return this.getQuestionsByDifficulty(element.difficulty);
        }
        return [];
    }
    
    private async getRootNodes(): Promise<QuestionTreeNode[]> {
        const questions = await this.storageManager.getQuestions();
        const categories = [...new Set(questions.map(q => q.category))];
        const difficulties: ('easy' | 'medium' | 'hard')[] = ['easy', 'medium', 'hard'];
        
        const nodes: QuestionTreeNode[] = [];
        
        // 添加分类节点
        categories.forEach(category => {
            nodes.push(new QuestionTreeNode(
                `${category}`,
                vscode.TreeItemCollapsibleState.Collapsed,
                undefined,
                category
            ));
        });
        
        // 添加难度节点
        difficulties.forEach(difficulty => {
            nodes.push(new QuestionTreeNode(
                `${difficulty === 'easy' ? '简单' : difficulty === 'medium' ? '中等' : '困难'}`,
                vscode.TreeItemCollapsibleState.Collapsed,
                undefined,
                undefined,
                difficulty
            ));
        });
        
        return nodes;
    }
    
    private async getQuestionsByCategory(category: string): Promise<QuestionTreeNode[]> {
        const questions = await this.storageManager.getQuestions();
        return questions
            .filter(q => q.category === category)
            .map(q => new QuestionTreeNode(
                q.question,
                vscode.TreeItemCollapsibleState.None,
                q
            ));
    }
    
    private async getQuestionsByDifficulty(difficulty: 'easy' | 'medium' | 'hard'): Promise<QuestionTreeNode[]> {
        const questions = await this.storageManager.getQuestions();
        return questions
            .filter(q => q.difficulty === difficulty)
            .map(q => new QuestionTreeNode(
                q.question,
                vscode.TreeItemCollapsibleState.None,
                q
            ));
    }
}

// 实现StatisticsTreeDataProvider
export class StatisticsTreeDataProvider implements vscode.TreeDataProvider<StatisticsTreeNode> {
    private _onDidChangeTreeData: vscode.EventEmitter<StatisticsTreeNode | undefined> = new vscode.EventEmitter<StatisticsTreeNode | undefined>();
    readonly onDidChangeTreeData: vscode.Event<StatisticsTreeNode | undefined> = this._onDidChangeTreeData.event;
    
    constructor(private readonly storageManager: StorageManager) {}
    
    refresh(): void {
        this._onDidChangeTreeData.fire(undefined);
    }
    
    getTreeItem(element: StatisticsTreeNode): vscode.TreeItem {
        return element;
    }
    
    async getChildren(element?: StatisticsTreeNode): Promise<StatisticsTreeNode[]> {
        if (!element) {
            // 返回根节点：总体统计
            return this.getRootStatisticsNodes();
        } else if (element.label === '分类统计' || element.label === '难度统计') {
            // 返回详细统计
            return this.getDetailedStatisticsNodes(element.label);
        }
        return [];
    }
    
    private async getRootStatisticsNodes(): Promise<StatisticsTreeNode[]> {
        const statistics = await this.storageManager.getStatistics();
        
        const resetNode = new StatisticsTreeNode('重置统计', vscode.TreeItemCollapsibleState.None);
        resetNode.command = {
            command: 'ham-radio-quiz.resetStats',
            title: '重置统计数据'
        };
        resetNode.contextValue = 'resetStats';
        
        return [
            new StatisticsTreeNode('总题目数', vscode.TreeItemCollapsibleState.None, statistics.totalQuestions),
            new StatisticsTreeNode('已答题目', vscode.TreeItemCollapsibleState.None, statistics.answeredQuestions),
            new StatisticsTreeNode('答对数量', vscode.TreeItemCollapsibleState.None, statistics.correctAnswers),
            new StatisticsTreeNode(
                '答错数量',
                vscode.TreeItemCollapsibleState.None,
                statistics.answeredQuestions - statistics.correctAnswers
            ),
            new StatisticsTreeNode(
                '正确率',
                vscode.TreeItemCollapsibleState.None,
                `${statistics.answeredQuestions > 0 ? Math.round((statistics.correctAnswers / statistics.answeredQuestions) * 100) : 0}%`
            ),
            new StatisticsTreeNode('分类统计', vscode.TreeItemCollapsibleState.Collapsed),
            new StatisticsTreeNode('难度统计', vscode.TreeItemCollapsibleState.Collapsed),
            resetNode
        ];
    }
    
    private async getDetailedStatisticsNodes(type: string): Promise<StatisticsTreeNode[]> {
        const statistics = await this.storageManager.getStatistics();
        
        if (type === '分类统计') {
            return Object.entries(statistics.categoryStats).map(([category, stats]) => {
                return new StatisticsTreeNode(
                    category,
                    vscode.TreeItemCollapsibleState.None,
                    `${stats.correct}/${stats.total}`
                );
            });
        } else if (type === '难度统计') {
            return Object.entries(statistics.difficultyStats).map(([difficulty, stats]) => {
                const difficultyText = difficulty === 'easy' ? '简单' : difficulty === 'medium' ? '中等' : '困难';
                return new StatisticsTreeNode(
                    difficultyText,
                    vscode.TreeItemCollapsibleState.None,
                    `${stats.correct}/${stats.total}`
                );
            });
        }
        
        return [];
    }
}