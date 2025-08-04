import * as vscode from "vscode"
import { spawn } from "child_process"
import * as path from "path"
import * as fs from "fs"

export interface RunResult {
  success: boolean
  output: string
  error?: string
  executionTime: number
}

export class PythonRunner {
  private pythonPath: string

  constructor() {
    this.pythonPath = this.getPythonPath()
  }

  private getPythonPath(): string {
    // Try to get Python path from VS Code settings or use default
    const config = vscode.workspace.getConfiguration("python")
    const pythonPath = config.get<string>("pythonPath") || config.get<string>("defaultInterpreterPath") || "python"
    return pythonPath
  }

  async runCode(code: string): Promise<RunResult> {
    const startTime = Date.now()

    return new Promise((resolve) => {
      // Create a temporary file
      const tempDir = path.join(__dirname, "..", "temp")
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true })
      }

      const tempFile = path.join(tempDir, `temp_${Date.now()}.py`)

      try {
        fs.writeFileSync(tempFile, code)

        const pythonProcess = spawn(this.pythonPath, [tempFile], {
          cwd: vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || process.cwd(),
        })

        let output = ""
        let errorOutput = ""

        pythonProcess.stdout.on("data", (data) => {
          output += data.toString()
        })

        pythonProcess.stderr.on("data", (data) => {
          errorOutput += data.toString()
        })

        pythonProcess.on("close", (code) => {
          const executionTime = Date.now() - startTime

          // Clean up temp file
          try {
            fs.unlinkSync(tempFile)
          } catch (e) {
            console.error("Failed to delete temp file:", e)
          }

          if (code === 0) {
            resolve({
              success: true,
              output: output || "Code executed successfully (no output)",
              executionTime,
            })
          } else {
            resolve({
              success: false,
              output: output,
              error: errorOutput || `Process exited with code ${code}`,
              executionTime,
            })
          }
        })

        pythonProcess.on("error", (error) => {
          const executionTime = Date.now() - startTime

          // Clean up temp file
          try {
            fs.unlinkSync(tempFile)
          } catch (e) {
            console.error("Failed to delete temp file:", e)
          }

          resolve({
            success: false,
            output: "",
            error: `Failed to start Python process: ${error.message}`,
            executionTime,
          })
        })
      } catch (error) {
        const executionTime = Date.now() - startTime
        resolve({
          success: false,
          output: "",
          error: `Failed to create temp file: ${error}`,
          executionTime,
        })
      }
    })
  }
}
