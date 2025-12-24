import * as vscode from 'vscode';
import { Question, Statistics } from './types';

export class WebviewManager {
    private webviewPanel: vscode.WebviewPanel | undefined;
    private questions: Question[] = [];
    private currentIndex: number = 0;
    private onAnswerSubmit: ((questionId: string, selectedAnswers: number[]) => Promise<void>) | undefined;
    
    constructor(private readonly context: vscode.ExtensionContext) {}
    
    public createQuizWebview(questions: Question[], currentIndex: number, onAnswerSubmit: (questionId: string, selectedAnswers: number[]) => Promise<void>) {
        this.questions = questions;
        this.currentIndex = currentIndex;
        this.onAnswerSubmit = onAnswerSubmit;
        if (this.webviewPanel) {
            this.webviewPanel.reveal(vscode.ViewColumn.One);
        } else {
            this.webviewPanel = vscode.window.createWebviewPanel(
                'hamRadioQuiz',
                'Ham Radio Quiz',
                vscode.ViewColumn.One,
                {
                    enableScripts: true,
                    retainContextWhenHidden: true,
                    localResourceRoots: [this.context.extensionUri]
                }
            );
            
            this.webviewPanel.onDidDispose(() => {
                this.webviewPanel = undefined;
            }, null, this.context.subscriptions);
            
            this.webviewPanel.webview.onDidReceiveMessage(
                async (message) => {
                    switch (message.type) {
                        case 'submitAnswer':
                            if (this.onAnswerSubmit) {
                                await this.onAnswerSubmit(message.questionId, message.selectedAnswers);
                            }
                            break;
                        case 'nextQuestion':
                            if (this.currentIndex < this.questions.length - 1) {
                                this.currentIndex++;
                                this.updateWebview();
                            }
                            break;
                        case 'previousQuestion':
                            if (this.currentIndex > 0) {
                                this.currentIndex--;
                                this.updateWebview();
                            }
                            break;
                    }
                },
                this.context.subscriptions
            );
        }
        
        this.updateWebview();
    }
    
    private updateWebview() {
        if (!this.webviewPanel) {
            return;
        }
        
        const question = this.questions[this.currentIndex];
        this.webviewPanel.webview.html = this.getQuizHTML(question, this.currentIndex, this.questions.length);
    }
    
    private getQuizHTML(question: Question, currentIndex: number, totalQuestions: number): string {
        const optionsHTML = question.options.map((option, index) => {
            const inputType = question.type === 'single' ? 'radio' : 'checkbox';
            return `<div class="option" data-index="${index}">
                <input type="${inputType}" id="option-${index}" name="answer" value="${index}">
                <label for="option-${index}">${String.fromCharCode(65 + index)}. ${option}</label>
            </div>`;
        }).join('');
        
        const html = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ham Radio Quiz</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe WPC', 'Segoe UI', system-ui, 'Ubuntu', 'Droid Sans', sans-serif;
            font-size: 14px;
            line-height: 1.6;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
        }
        .progress {
            margin-bottom: 20px;
            font-size: 16px;
            font-weight: bold;
        }
        .question-card {
            background-color: var(--vscode-sideBar-background);
            border: 1px solid var(--vscode-activityBar-border);
            border-radius: 4px;
            padding: 20px;
            margin-bottom: 20px;
        }
        .question-header {
            margin-bottom: 15px;
        }
        .question-type {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 12px;
            font-size: 12px;
            font-weight: bold;
            margin-right: 10px;
        }
        .type-single {
            background-color: var(--vscode-terminal-ansi-blue);
            color: white;
        }
        .type-multiple {
            background-color: var(--vscode-terminal-ansi-green);
            color: white;
        }
        .difficulty {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 12px;
            font-size: 12px;
            font-weight: bold;
        }
        .difficulty-easy {
            background-color: var(--vscode-testing-iconPassed);
            color: white;
        }
        .difficulty-medium {
            background-color: var(--vscode-testing-iconErrored);
            color: white;
        }
        .difficulty-hard {
            background-color: var(--vscode-testing-iconFailed);
            color: white;
        }
        .category {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-bottom: 10px;
        }
        .question-text {
            font-size: 16px;
            margin-bottom: 20px;
            line-height: 1.8;
        }
        .options {
            margin-bottom: 20px;
        }
        .option {
            margin-bottom: 12px;
            padding: 10px;
            border: 1px solid var(--vscode-list-activeSelectionBackground);
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s ease;
        }
        .option:hover {
            background-color: var(--vscode-list-hoverBackground);
        }
        .option.selected {
            background-color: var(--vscode-list-activeSelectionBackground);
            border-color: var(--vscode-list-activeSelectionBorder);
        }
        .option.correct {
            background-color: var(--vscode-testing-iconPassed);
            color: white;
        }
        .option.incorrect {
            background-color: var(--vscode-testing-iconFailed);
            color: white;
        }
        .option input {
            margin-right: 10px;
        }
        .option label {
            cursor: pointer;
            user-select: none;
        }
        .feedback {
            margin: 15px 0;
            padding: 10px;
            border-radius: 4px;
            font-weight: bold;
        }
        .feedback.correct {
            background-color: var(--vscode-testing-iconPassed);
            color: white;
        }
        .feedback.incorrect {
            background-color: var(--vscode-testing-iconFailed);
            color: white;
        }
        .explanation {
            margin: 15px 0;
            padding: 15px;
            background-color: var(--vscode-notificationCenterHeader-background);
            border-left: 4px solid var(--vscode-editorWidget-border);
            border-radius: 4px;
        }
        .explanation-title {
            font-weight: bold;
            margin-bottom: 5px;
        }
        .buttons {
            display: flex;
            gap: 10px;
            margin-top: 20px;
        }
        .btn {
            padding: 8px 16px;
            border: none;
            border-radius: 4px;
            font-size: 14px;
            cursor: pointer;
            transition: all 0.2s ease;
        }
        .btn-primary {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .btn-primary:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .btn-secondary {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-secondary:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        .btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="progress">
            问题 ${currentIndex + 1} / ${totalQuestions}
        </div>
        <div class="question-card">
            <div class="question-header">
                <span class="question-type type-${question.type}">
                    ${question.type === 'single' ? '单选题' : '多选题'}
                </span>
                <span class="difficulty difficulty-${question.difficulty}">
                    ${question.difficulty === 'easy' ? '简单' : question.difficulty === 'medium' ? '中等' : '困难'}
                </span>
            </div>
            <div class="category">分类: ${question.category}</div>
            <div class="question-text">${question.question}</div>
            <div class="options">
                ${optionsHTML}
            </div>
            <div id="feedback"></div>
            <div id="explanation" style="display: none;"></div>
            <div class="buttons">
                <button class="btn btn-secondary" id="prevBtn" ${currentIndex === 0 ? 'disabled' : ''}>
                    上一题
                </button>
                <button class="btn btn-primary" id="submitBtn">
                    提交答案
                </button>
                <button class="btn btn-primary" id="nextBtn" style="display: none;">
                    下一题
                </button>
            </div>
        </div>
    </div>
    <script>
        const vscode = acquireVsCodeApi();
        let selectedAnswers = [];
        let isAnswered = false;
        
        document.addEventListener('DOMContentLoaded', function() {
            // Initialize option selection handling
            document.querySelectorAll('.option').forEach(function(option) {
                option.addEventListener('click', function() {
                    if (isAnswered) return;
                    
                    const index = parseInt(option.dataset.index);
                    const input = option.querySelector('input');
                    
                    if (input.type === 'radio') {
                        // Single choice handling
                        selectedAnswers = [index];
                        document.querySelectorAll('.option').forEach(function(opt) {
                            opt.classList.remove('selected');
                            opt.querySelector('input').checked = false;
                        });
                        option.classList.add('selected');
                        input.checked = true;
                    } else {
                        // Multiple choice handling
                        if (input.checked) {
                            selectedAnswers = selectedAnswers.filter(function(i) {
                                return i !== index;
                            });
                            option.classList.remove('selected');
                        } else {
                            selectedAnswers.push(index);
                            option.classList.add('selected');
                        }
                        input.checked = !input.checked;
                    }
                });
            });
            
            // Submit button handling
            document.getElementById('submitBtn').addEventListener('click', function() {
                if (isAnswered) return;
                if (selectedAnswers.length === 0) {
                    alert('请选择至少一个选项！');
                    return;
                }
                
                vscode.postMessage({
                    type: 'submitAnswer',
                    questionId: '${question.id}',
                    selectedAnswers: selectedAnswers
                });
                
                isAnswered = true;
                document.querySelectorAll('.option input').forEach(function(input) {
                    input.disabled = true;
                });
            });
            
            // Next button handling
            document.getElementById('nextBtn').addEventListener('click', function() {
                vscode.postMessage({ type: 'nextQuestion' });
            });
            
            // Previous button handling
            document.getElementById('prevBtn').addEventListener('click', function() {
                vscode.postMessage({ type: 'previousQuestion' });
            });
        });
        
        // Handle messages from extension
        window.addEventListener('message', function(event) {
            const message = event.data;
            if (message.type === 'showFeedback') {
                const feedbackDiv = document.getElementById('feedback');
                const explanationDiv = document.getElementById('explanation');
                const submitBtn = document.getElementById('submitBtn');
                const nextBtn = document.getElementById('nextBtn');
                
                // Show feedback
                feedbackDiv.className = 'feedback ' + (message.isCorrect ? 'correct' : 'incorrect');
                feedbackDiv.textContent = message.isCorrect ? '回答正确！' : '回答错误！';
                
                // Show explanation
                explanationDiv.innerHTML = '<div class="explanation-title">解析：</div><div>' + message.explanation + '</div>';
                explanationDiv.style.display = 'block';
                
                // Highlight correct/incorrect answers
                const correctAnswers = [${question.correctAnswers.join(',')}];
                document.querySelectorAll('.option').forEach(function(option, index) {
                    const isCorrectAnswer = correctAnswers.includes(index);
                    const isSelected = selectedAnswers.includes(index);
                    
                    if (isCorrectAnswer) {
                        option.classList.add('correct');
                    } else if (isSelected) {
                        option.classList.add('incorrect');
                    }
                });
                
                // Update buttons
                submitBtn.style.display = 'none';
                nextBtn.style.display = 'inline-block';
            }
        });
    </script>
</body>
</html>
        `;
        
        return html;
    }
    
    public showAnswerFeedback(questionId: string, isCorrect: boolean, explanation: string) {
        if (this.webviewPanel) {
            this.webviewPanel.webview.postMessage({
                type: 'showFeedback',
                questionId,
                isCorrect,
                explanation
            });
        }
    }
    
    public createStatsWebview(statistics: Statistics): void {
        const panel = vscode.window.createWebviewPanel(
            'hamRadioStats',
            'Quiz Statistics',
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [this.context.extensionUri]
            }
        );
        
        const categoryStatsHTML = Object.entries(statistics.categoryStats).map(([category, stats]) => {
            return `<div class="stat-item">
                <div class="name">${category}</div>
                <div class="value">
                    <span>${stats.correct}/${stats.total}</span>
                    <span class="correct-rate">${stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0}%</span>
                </div>
            </div>`;
        }).join('');
        
        const difficultyStatsHTML = Object.entries(statistics.difficultyStats).map(([difficulty, stats]) => {
            const difficultyText = difficulty === 'easy' ? '简单' : difficulty === 'medium' ? '中等' : '困难';
            return `<div class="stat-item">
                <div class="name">${difficultyText}</div>
                <div class="value">
                    <span>${stats.correct}/${stats.total}</span>
                    <span class="correct-rate">${stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0}%</span>
                </div>
            </div>`;
        }).join('');
        
        panel.webview.html = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Quiz Statistics</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe WPC', 'Segoe UI', system-ui, 'Ubuntu', 'Droid Sans', sans-serif;
            font-size: 14px;
            line-height: 1.6;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 20px;
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
        }
        h1 {
            font-size: 16px;
            margin-bottom: 20px;
        }
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .stat-card {
            background-color: var(--vscode-sideBar-background);
            border: 1px solid var(--vscode-activityBar-border);
            border-radius: 4px;
            padding: 20px;
            text-align: center;
        }
        .stat-value {
            font-size: 32px;
            font-weight: bold;
            margin: 10px 0;
        }
        .stat-label {
            color: var(--vscode-descriptionForeground);
            font-size: 14px;
        }
        .section {
            margin: 30px 0;
            padding: 20px;
            background-color: var(--vscode-sideBar-background);
            border: 1px solid var(--vscode-activityBar-border);
            border-radius: 4px;
        }
        h2 {
            font-size: 14px;
            margin-bottom: 15px;
            padding-bottom: 10px;
            border-bottom: 1px solid var(--vscode-activityBar-border);
        }
        .category-stats, .difficulty-stats {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .stat-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 10px;
            background-color: var(--vscode-list-hoverBackground);
            border-radius: 4px;
        }
        .stat-item .name {
            font-weight: bold;
        }
        .stat-item .value {
            display: flex;
            gap: 15px;
        }
        .correct-rate {
            color: var(--vscode-testing-iconPassed);
            font-weight: bold;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>答题统计</h1>
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-value">${statistics.totalQuestions}</div>
                <div class="stat-label">总题目数</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${statistics.answeredQuestions}</div>
                <div class="stat-label">已答题目</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${statistics.correctAnswers}</div>
                <div class="stat-label">正确答案</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${statistics.answeredQuestions - statistics.correctAnswers}</div>
                <div class="stat-label">错误答案</div>
            </div>
        </div>
        <div class="section">
            <h2>正确率</h2>
            <div class="stat-item">
                <div class="name">总体正确率</div>
                <div class="value">
                    <span>${statistics.answeredQuestions > 0 ? Math.round((statistics.correctAnswers / statistics.answeredQuestions) * 100) : 0}%</span>
                </div>
            </div>
        </div>
        <div class="section">
            <h2>分类统计</h2>
            <div class="category-stats">
                ${categoryStatsHTML}
            </div>
        </div>
        <div class="section">
            <h2>难度统计</h2>
            <div class="difficulty-stats">
                ${difficultyStatsHTML}
            </div>
        </div>
    </div>
</body>
</html>
        `;
    }
}
