import * as vscode from 'vscode';
import { StorageManager } from './storageManager';
import { WebviewManager } from './webviewManager';
import { QuestionTreeDataProvider, StatisticsTreeDataProvider } from './treeDataProvider';

export function activate(context: vscode.ExtensionContext) {
    console.log('"ham-radio-quiz" extension activated');
    
    // Initialize managers
    const storageManager = new StorageManager(context);
    const webviewManager = new WebviewManager(context);
    
    // Initialize tree data providers
    const questionTreeDataProvider = new QuestionTreeDataProvider(storageManager);
    const statisticsTreeDataProvider = new StatisticsTreeDataProvider(storageManager);
    
    // Register tree data providers
    vscode.window.registerTreeDataProvider('ham-radio-quiz-questions', questionTreeDataProvider);
    vscode.window.registerTreeDataProvider('ham-radio-quiz-stats', statisticsTreeDataProvider);
    
    // Listen for statistics changes to refresh the tree view
    storageManager.onStatisticsChanged(() => {
        statisticsTreeDataProvider.refresh();
    });
    
    // Command: Open Quiz
    const openQuizCommand = vscode.commands.registerCommand('ham-radio-quiz.openQuiz', async () => {
        const questions = await storageManager.getQuestions();
        const progress = await storageManager.getQuizProgress();
        
        if (questions.length === 0) {
            vscode.window.showWarningMessage('没有可用的题目，请先添加题目！');
            return;
        }
        
        // Create quiz webview
        webviewManager.createQuizWebview(questions, progress.currentQuestionIndex, async (questionId, selectedAnswers) => {
            // Find the question
            const question = questions.find(q => q.id === questionId);
            if (!question) return;
            
            // Check if answer is correct
            const isCorrect = areAnswersCorrect(selectedAnswers, question.correctAnswers);
            
            // Record the answer
            await storageManager.recordAnswer(questionId, selectedAnswers, isCorrect);
            
            // Update progress
            const updatedProgress = await storageManager.getQuizProgress();
            if (!updatedProgress.completedQuestions.includes(questionId)) {
                updatedProgress.completedQuestions.push(questionId);
                updatedProgress.lastAccessed = new Date();
                await storageManager.updateQuizProgress(updatedProgress);
            }
            
            // Show feedback
            webviewManager.showAnswerFeedback(questionId, isCorrect, question.explanation);
        });
    });
    
    // Command: View Statistics
    const viewStatsCommand = vscode.commands.registerCommand('ham-radio-quiz.viewStats', async () => {
        const statistics = await storageManager.getStatistics();
        webviewManager.createStatsWebview(statistics);
    });
    
    // Command: Reset Statistics
    const resetStatsCommand = vscode.commands.registerCommand('ham-radio-quiz.resetStats', async () => {
        // Show confirmation dialog
        const confirmation = await vscode.window.showInformationMessage(
            '确定要重置所有统计数据吗？这将清除所有答题记录和统计信息。',
            { modal: true },
            '确定',
            '取消'
        );
        
        if (confirmation === '确定') {
            await storageManager.resetStatistics();
            vscode.window.showInformationMessage('统计数据已重置！');
        }
    });
    
    // Command: View Question Detail
    const viewQuestionDetailCommand = vscode.commands.registerCommand('ham-radio-quiz.viewQuestionDetail', async (question) => {
        // Get all questions
        const allQuestions = await storageManager.getQuestions();
        
        // Find the index of the current question
        const currentIndex = allQuestions.findIndex(q => q.id === question.id);
        if (currentIndex === -1) return;
        
        // Create a webview to show question detail with options
        webviewManager.createQuizWebview(allQuestions, currentIndex, async (questionId, selectedAnswers) => {
            // Find the question
            const q = allQuestions.find(q => q.id === questionId);
            if (!q) return;
            
            // Check if answer is correct
            const isCorrect = areAnswersCorrect(selectedAnswers, q.correctAnswers);
            
            // Record the answer
            await storageManager.recordAnswer(questionId, selectedAnswers, isCorrect);
            
            // Show feedback
            webviewManager.showAnswerFeedback(questionId, isCorrect, q.explanation);
        });
    });
    
    // Command: Manage Questions
    const manageQuestionsCommand = vscode.commands.registerCommand('ham-radio-quiz.manageQuestions', async () => {
        // This command might be intended to open a UI for managing questions
        // For now, we'll show a simple message - it can be implemented later
        vscode.window.showInformationMessage('Manage Questions functionality will be implemented later.');
    });
    
    // Register commands
    context.subscriptions.push(openQuizCommand);
    context.subscriptions.push(viewStatsCommand);
    context.subscriptions.push(resetStatsCommand);
    context.subscriptions.push(manageQuestionsCommand);
    context.subscriptions.push(viewQuestionDetailCommand);
}

export function deactivate() {
    console.log('"ham-radio-quiz" extension deactivated');
}

// Helper function to check if answers are correct
function areAnswersCorrect(selected: number[], correct: number[]): boolean {
    if (selected.length !== correct.length) return false;
    
    // Sort both arrays and compare
    const sortedSelected = [...selected].sort((a, b) => a - b);
    const sortedCorrect = [...correct].sort((a, b) => a - b);
    
    for (let i = 0; i < sortedSelected.length; i++) {
        if (sortedSelected[i] !== sortedCorrect[i]) return false;
    }
    
    return true;
}