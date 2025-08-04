import axios from "axios"

export interface Challenge {
  id: string
  title: string
  description: string
  difficulty: string
  tags: string[]
  examples?: Array<{
    input: string
    output: string
    explanation?: string
  }>
  constraints?: string[]
  language: string
}

export interface ChallengesResponse {
  challenges: Challenge[]
  totalCount: number
  currentPage: number
  totalPages: number
}

export class ChallengeProvider {
  private challenges: Challenge[] = []
  private readonly apiUrl = "https://api.codynn.com/api/challengesPaginated?language=python"

  async fetchChallenges(page = 1, limit = 20): Promise<ChallengesResponse> {
    try {
      const response = await axios.get(this.apiUrl, {
        params: {
          language: "python",
          page,
          limit,
        },
        timeout: 10000,
      })

      const data = response.data
      this.challenges = data.challenges || []

      return {
        challenges: this.challenges,
        totalCount: data.totalCount || 0,
        currentPage: data.currentPage || 1,
        totalPages: data.totalPages || 1,
      }
    } catch (error) {
      console.error("Failed to fetch challenges:", error)
      throw new Error(`Failed to fetch challenges: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  getChallenges(): Challenge[] {
    return this.challenges
  }

  getChallengeById(id: string): Challenge | undefined {
    return this.challenges.find((challenge) => challenge.id === id)
  }

  async searchChallenges(query: string, difficulty?: string): Promise<Challenge[]> {
    // Filter local challenges first
    let filtered = this.challenges.filter(
      (challenge) =>
        challenge.title.toLowerCase().includes(query.toLowerCase()) ||
        challenge.description.toLowerCase().includes(query.toLowerCase()) ||
        challenge.tags.some((tag) => tag.toLowerCase().includes(query.toLowerCase())),
    )

    if (difficulty) {
      filtered = filtered.filter((challenge) => challenge.difficulty.toLowerCase() === difficulty.toLowerCase())
    }

    return filtered
  }
}
