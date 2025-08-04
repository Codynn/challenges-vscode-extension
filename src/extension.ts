import * as vscode from "vscode";
import { PythonRunner } from "./pythonRunner";
import { ChallengeProvider } from "./challengeProvider";
import { WebviewProvider } from "./webviewProvider";

export function activate(context: vscode.ExtensionContext) {
  console.log("Python Runner extension is now active!");

  const pythonRunner = new PythonRunner();
  const challengeProvider = new ChallengeProvider();
  const webviewProvider = new WebviewProvider(context.extensionUri, pythonRunner, challengeProvider);

  // Register webview provider
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(WebviewProvider.viewType, webviewProvider)
  );

  // Command: Activate the Python Runner panel
  const activateCommand = vscode.commands.registerCommand("pythonRunner.activate", () => {
    vscode.commands.executeCommand("setContext", "pythonRunner.activated", true);
    vscode.commands.executeCommand("workbench.view.extension.pythonRunner");
  });

  // Command: Run Python code from active editor
  const runCodeCommand = vscode.commands.registerCommand("pythonRunner.runCode", async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showErrorMessage("No active Python file found");
      return;
    }

    if (editor.document.languageId !== "python") {
      vscode.window.showErrorMessage("Current file is not a Python file");
      return;
    }

    const code = editor.document.getText();
    const result = await pythonRunner.runCode(code);
    webviewProvider.updateOutput(result);
  });

 // Keep one with the correct ID
const fetchChallengesCommand = vscode.commands.registerCommand("challengeProvider.fetchChallenges", async () => {
  try {
    await challengeProvider.fetchChallenges();
    webviewProvider.refreshChallenges();
    vscode.window.showInformationMessage("Challenges fetched successfully!");
  } catch (error: any) {
    vscode.window.showErrorMessage(`Failed to fetch challenges: ${error.message || error}`);
  }
});

// ✅ Give this one a unique ID if needed
const challengeFetchCommand = vscode.commands.registerCommand("pythonRunner.fetchChallengesAlt", async () => {
  try {
    await challengeProvider.fetchChallenges();
    webviewProvider.refreshChallenges();
    vscode.window.showInformationMessage("Challenges fetched via alternative command");
  } catch (error: any) {
    vscode.window.showErrorMessage(`Fetch failed: ${error.message || error}`);
  }
});

  context.subscriptions.push(
    activateCommand,
    runCodeCommand,
    fetchChallengesCommand,
    challengeFetchCommand
  );
}

export function deactivate() {}
