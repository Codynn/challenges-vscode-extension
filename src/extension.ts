// File: extension.ts
import * as vscode from "vscode"
import { PythonRunner } from "./pythonRunner"
import { ChallengeProvider } from "./challengeProvider"
import { WebviewProvider } from "./webviewProvider"

export function activate(context: vscode.ExtensionContext) {
  console.log("Python Runner extension is now active!")

  const pythonRunner = new PythonRunner()
  const challengeProvider = new ChallengeProvider()
  const webviewProvider = new WebviewProvider(context.extensionUri, pythonRunner, challengeProvider)

  // Register webview provider
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("pythonRunner.challengeView", webviewProvider)
  )

  // Activate command to open the Python Runner panel
  const activateCommand = vscode.commands.registerCommand("pythonRunner.activate", () => {
    vscode.commands.executeCommand("setContext", "pythonRunner.activated", true)
    vscode.commands.executeCommand("workbench.view.extension.pythonRunner")
  })

  // Run code from the active Python file
  const runCodeCommand = vscode.commands.registerCommand("pythonRunner.runCode", async () => {
    const editor = vscode.window.activeTextEditor
    if (!editor) {
      vscode.window.showErrorMessage("No active Python file found")
      return
    }

    if (editor.document.languageId !== "python") {
      vscode.window.showErrorMessage("Current file is not a Python file")
      return
    }

    const code = editor.document.getText()
    const result = await pythonRunner.runCode(code)
    webviewProvider.updateOutput(result)
  })

  // Fetch challenges from Codynn
  const fetchChallengesCommand = vscode.commands.registerCommand("pythonRunner.fetchChallenges", async () => {
    try {
      await challengeProvider.fetchChallenges()
      webviewProvider.refreshChallenges()
      vscode.window.showInformationMessage("Challenges fetched successfully!")
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to fetch challenges: ${error}`)
    }
  })

  // Run fetch from command ID declared in package.json (for Codynn menu)
  const challengeFetchCommand = vscode.commands.registerCommand("challengeProvider.fetchChallenges", async () => {
    try {
      await challengeProvider.fetchChallenges()
      webviewProvider.refreshChallenges()
      vscode.window.showInformationMessage("Challenges fetched via challengeProvider command")
    } catch (error) {
      vscode.window.showErrorMessage(`Fetch failed: ${error}`)
    }
  })

  context.subscriptions.push(
    activateCommand,
    runCodeCommand,
    fetchChallengesCommand,
    challengeFetchCommand
  )
}

export function deactivate() {}
