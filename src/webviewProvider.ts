import * as vscode from "vscode"
import type { PythonRunner, RunResult } from "./pythonRunner"
import type { ChallengeProvider, Challenge } from "./challengeProvider"

export class WebviewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "pythonRunner.challengeView"
  private _view?: vscode.WebviewView

  constructor(
    private readonly _extensionUri: vscode.Uri,
    private readonly pythonRunner: PythonRunner,
    private readonly challengeProvider: ChallengeProvider,
  ) {}

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken,
  ) {
    this._view = webviewView

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri],
    }

    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview)

    // Handle messages from webview
    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case "fetchChallenges":
          await this.handleFetchChallenges(data.page || 1)
          break
        case "runCode":
          await this.handleRunCode(data.code)
          break
        case "openChallenge":
          await this.handleOpenChallenge(data.challengeId)
          break
        case "searchChallenges":
          await this.handleSearchChallenges(data.query, data.difficulty)
          break
      }
    })

    // Initial load
    this.handleFetchChallenges(1)
  }

  private async handleFetchChallenges(page: number) {
    try {
      const result = await this.challengeProvider.fetchChallenges(page)
      this._view?.webview.postMessage({
        type: "challengesLoaded",
        data: result,
      })
    } catch (error) {
      this._view?.webview.postMessage({
        type: "error",
        message: `Failed to fetch challenges: ${error}`,
      })
    }
  }

  private async handleRunCode(code: string) {
    const result = await this.pythonRunner.runCode(code)
    this._view?.webview.postMessage({
      type: "codeResult",
      data: result,
    })
  }

  private async handleOpenChallenge(challengeId: string) {
    const challenge = this.challengeProvider.getChallengeById(challengeId)
    if (challenge) {
      // Create a new Python file with challenge template
      const template = this.generateChallengeTemplate(challenge)
      const doc = await vscode.workspace.openTextDocument({
        content: template,
        language: "python",
      })
      await vscode.window.showTextDocument(doc)
    }
  }

  private async handleSearchChallenges(query: string, difficulty?: string) {
    try {
      const results = await this.challengeProvider.searchChallenges(query, difficulty)
      this._view?.webview.postMessage({
        type: "searchResults",
        data: results,
      })
    } catch (error) {
      this._view?.webview.postMessage({
        type: "error",
        message: `Search failed: ${error}`,
      })
    }
  }

  private generateChallengeTemplate(challenge: Challenge): string {
    let template = `"""
${challenge.title}
Difficulty: ${challenge.difficulty}

${challenge.description}

`

    if (challenge.examples && challenge.examples.length > 0) {
      template += `Examples:
`
      challenge.examples.forEach((example, index) => {
        template += `Example ${index + 1}:
Input: ${example.input}
Output: ${example.output}
${example.explanation ? `Explanation: ${example.explanation}` : ""}

`
      })
    }

    if (challenge.constraints && challenge.constraints.length > 0) {
      template += `Constraints:
${challenge.constraints.map((c) => `- ${c}`).join("\n")}

`
    }

    template += `Tags: ${challenge.tags.join(", ")}
"""

def solution():
    # Write your solution here
    pass

if __name__ == "__main__":
    # Test your solution
    result = solution()
    print(result)
`

    return template
  }

  public updateOutput(result: RunResult) {
    this._view?.webview.postMessage({
      type: "codeResult",
      data: result,
    })
  }

  public refreshChallenges() {
    this.handleFetchChallenges(1)
  }

  private _getHtmlForWebview(webview: vscode.Webview) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Python Runner & Codynn Challenges</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            margin: 0;
            padding: 16px;
        }
        
        .header {
            margin-bottom: 20px;
            border-bottom: 1px solid var(--vscode-panel-border);
            padding-bottom: 16px;
        }
        
        .search-container {
            display: flex;
            gap: 8px;
            margin-bottom: 16px;
        }
        
        input, select, button {
            padding: 6px 12px;
            border: 1px solid var(--vscode-input-border);
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border-radius: 4px;
        }
        
        button {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            cursor: pointer;
            border: none;
        }
        
        button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        
        .challenge-card {
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            padding: 16px;
            margin-bottom: 12px;
            background-color: var(--vscode-editor-background);
        }
        
        .challenge-title {
            font-weight: bold;
            font-size: 16px;
            margin-bottom: 8px;
            color: var(--vscode-textLink-foreground);
            cursor: pointer;
        }
        
        .challenge-title:hover {
            text-decoration: underline;
        }
        
        .challenge-meta {
            display: flex;
            gap: 12px;
            margin-bottom: 8px;
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
        }
        
        .difficulty {
            padding: 2px 6px;
            border-radius: 3px;
            font-weight: bold;
        }
        
        .difficulty.easy { background-color: #28a745; color: white; }
        .difficulty.medium { background-color: #ffc107; color: black; }
        .difficulty.hard { background-color: #dc3545; color: white; }
        
        .challenge-description {
            margin-bottom: 8px;
            line-height: 1.4;
        }
        
        .tags {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
        }
        
        .tag {
            background-color: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
            padding: 2px 6px;
            border-radius: 3px;
            font-size: 11px;
        }
        
        .output-container {
            margin-top: 20px;
            border-top: 1px solid var(--vscode-panel-border);
            padding-top: 16px;
        }
        
        .output {
            background-color: var(--vscode-terminal-background);
            color: var(--vscode-terminal-foreground);
            padding: 12px;
            border-radius: 4px;
            font-family: var(--vscode-editor-font-family);
            white-space: pre-wrap;
            margin-top: 8px;
        }
        
        .output.success {
            border-left: 4px solid #28a745;
        }
        
        .output.error {
            border-left: 4px solid #dc3545;
        }
        
        .loading {
            text-align: center;
            padding: 20px;
            color: var(--vscode-descriptionForeground);
        }
        
        .pagination {
            display: flex;
            justify-content: center;
            gap: 8px;
            margin-top: 16px;
        }
        
        .pagination button {
            padding: 4px 8px;
            font-size: 12px;
        }
        
        .pagination button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    </style>
</head>
<body>
    <div class="header">
        <h2>Python Runner & Codynn Challenges</h2>
        <div class="search-container">
            <input type="text" id="searchInput" placeholder="Search challenges..." />
            <select id="difficultyFilter">
                <option value="">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
            </select>
            <button onclick="searchChallenges()">Search</button>
            <button onclick="fetchChallenges()">Refresh</button>
        </div>
    </div>
    
    <div id="challengesList">
        <div class="loading">Loading challenges...</div>
    </div>
    
    <div class="pagination" id="pagination" style="display: none;">
        <button id="prevBtn" onclick="changePage(-1)">Previous</button>
        <span id="pageInfo"></span>
        <button id="nextBtn" onclick="changePage(1)">Next</button>
    </div>
    
    <div class="output-container" id="outputContainer" style="display: none;">
        <h3>Execution Result:</h3>
        <div id="executionOutput" class="output"></div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        let currentPage = 1;
        let totalPages = 1;
        let challenges = [];

        // Listen for messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            
            switch (message.type) {
                case 'challengesLoaded':
                    displayChallenges(message.data);
                    break;
                case 'searchResults':
                    displaySearchResults(message.data);
                    break;
                case 'codeResult':
                    displayOutput(message.data);
                    break;
                case 'error':
                    showError(message.message);
                    break;
            }
        });

        function fetchChallenges(page = 1) {
            currentPage = page;
            vscode.postMessage({
                type: 'fetchChallenges',
                page: page
            });
        }

        function searchChallenges() {
            const query = document.getElementById('searchInput').value;
            const difficulty = document.getElementById('difficultyFilter').value;
            
            vscode.postMessage({
                type: 'searchChallenges',
                query: query,
                difficulty: difficulty
            });
        }

        function openChallenge(challengeId) {
            vscode.postMessage({
                type: 'openChallenge',
                challengeId: challengeId
            });
        }

        function displayChallenges(data) {
            challenges = data.challenges;
            totalPages = data.totalPages;
            currentPage = data.currentPage;
            
            const container = document.getElementById('challengesList');
            
            if (challenges.length === 0) {
                container.innerHTML = '<div class="loading">No challenges found.</div>';
                return;
            }
            
            container.innerHTML = challenges.map(challenge => 
                \`<div class="challenge-card">
                    <div class="challenge-title" onclick="openChallenge('\${challenge.id}')">
                        \${challenge.title}
                    </div>
                    <div class="challenge-meta">
                        <span class="difficulty \${challenge.difficulty.toLowerCase()}">\${challenge.difficulty}</span>
                        <span>ID: \${challenge.id}</span>
                    </div>
                    <div class="challenge-description">
                        \${challenge.description.substring(0, 200)}\${challenge.description.length > 200 ? '...' : ''}
                    </div>
                    <div class="tags">
                        \${challenge.tags.map(tag => \`<span class="tag">\${tag}</span>\`).join('')}
                    </div>
                </div>\`
            ).join('');
            
            updatePagination();
        }

        function displaySearchResults(results) {
            const container = document.getElementById('challengesList');
            
            if (results.length === 0) {
                container.innerHTML = '<div class="loading">No challenges found matching your search.</div>';
                document.getElementById('pagination').style.display = 'none';
                return;
            }
            
            container.innerHTML = results.map(challenge => 
                \`<div class="challenge-card">
                    <div class="challenge-title" onclick="openChallenge('\${challenge.id}')">
                        \${challenge.title}
                    </div>
                    <div class="challenge-meta">
                        <span class="difficulty \${challenge.difficulty.toLowerCase()}">\${challenge.difficulty}</span>
                        <span>ID: \${challenge.id}</span>
                    </div>
                    <div class="challenge-description">
                        \${challenge.description.substring(0, 200)}\${challenge.description.length > 200 ? '...' : ''}
                    </div>
                    <div class="tags">
                        \${challenge.tags.map(tag => \`<span class="tag">\${tag}</span>\`).join('')}
                    </div>
                </div>\`
            ).join('');
            
            document.getElementById('pagination').style.display = 'none';
        }

        function displayOutput(result) {
            const container = document.getElementById('outputContainer');
            const output = document.getElementById('executionOutput');
            
            container.style.display = 'block';
            output.className = \`output \${result.success ? 'success' : 'error'}\`;
            
            let content = '';
            if (result.success) {
                content = \`✅ Execution successful (\${result.executionTime}ms)\\n\\n\${result.output}\`;
            } else {
                content = \`❌ Execution failed (\${result.executionTime}ms)\\n\\n\`;
                if (result.output) {
                    content += \`Output:\\n\${result.output}\\n\\n\`;
                }
                if (result.error) {
                    content += \`Error:\\n\${result.error}\`;
                }
            }
            
            output.textContent = content;
        }

        function showError(message) {
            const container = document.getElementById('challengesList');
            container.innerHTML = \`<div class="loading" style="color: var(--vscode-errorForeground);">Error: \${message}</div>\`;
        }

        function updatePagination() {
            const pagination = document.getElementById('pagination');
            const pageInfo = document.getElementById('pageInfo');
            const prevBtn = document.getElementById('prevBtn');
            const nextBtn = document.getElementById('nextBtn');
            
            if (totalPages > 1) {
                pagination.style.display = 'flex';
                pageInfo.textContent = \`Page \${currentPage} of \${totalPages}\`;
                prevBtn.disabled = currentPage <= 1;
                nextBtn.disabled = currentPage >= totalPages;
            } else {
                pagination.style.display = 'none';
            }
        }

        function changePage(delta) {
            const newPage = currentPage + delta;
            if (newPage >= 1 && newPage <= totalPages) {
                fetchChallenges(newPage);
            }
        }

        // Handle Enter key in search input
        document.getElementById('searchInput').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                searchChallenges();
            }
        });

        // Initial load
        fetchChallenges();
    </script>
</body>
</html>`
  }
}
