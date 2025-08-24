/**
 * Serper.dev Integration Service
 * Provides industry-specific web search for chatbot knowledge enhancement
 */

export interface SerperSearchResult {
  title: string
  link: string
  snippet: string
  position: number
  date?: string
}

export interface SerperResponse {
  searchParameters: {
    q: string
    type: string
  }
  organic: SerperSearchResult[]
  knowledgeGraph?: {
    title: string
    description: string
    attributes: Record<string, string>
  }
  answerBox?: {
    answer: string
    snippet: string
    title: string
  }
}

export interface IndustryKnowledge {
  industry: string
  searchQuery: string
  results: SerperSearchResult[]
  summary: string
  lastUpdated: string
}

class SerperService {
  private readonly API_BASE_URL = 'https://google.serper.dev'
  private readonly API_KEY: string

  constructor() {
    this.API_KEY = import.meta.env.VITE_SERPER_API_KEY || process.env.SERPER_API_KEY || ''
  }

  /**
   * Search for industry-specific information
   */
  async searchIndustry(industry: string, query: string): Promise<SerperResponse> {
    const searchQuery = `${industry} ${query} 2024 trends best practices`
    
    const response = await fetch(`${this.API_BASE_URL}/search`, {
      method: 'POST',
      headers: {
        'X-API-KEY': this.API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        q: searchQuery,
        num: 10,
        hl: 'en',
        gl: 'us'
      })
    })

    if (!response.ok) {
      throw new Error(`Serper API error: ${response.status}`)
    }

    return await response.json()
  }

  /**
   * Get comprehensive industry knowledge
   */
  async getIndustryKnowledge(industry: string, keywords: string[]): Promise<IndustryKnowledge> {
    const searchQuery = `${industry} ${keywords.join(' ')} latest information`
    
    try {
      const results = await this.searchIndustry(industry, searchQuery)
      
      // Extract top results
      const topResults = results.organic?.slice(0, 5) || []
      
      // Generate summary from results
      const summary = this.generateSummary(topResults, results.answerBox)
      
      return {
        industry,
        searchQuery,
        results: topResults,
        summary,
        lastUpdated: new Date().toISOString()
      }
    } catch (error) {
      console.error('Industry knowledge search failed:', error)
      throw new Error(`Failed to fetch ${industry} knowledge: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Search for specific industry regulations
   */
  async searchRegulations(industry: string): Promise<SerperSearchResult[]> {
    const searchQuery = `${industry} regulations compliance requirements 2024`
    
    try {
      const results = await this.searchIndustry(industry, 'regulations compliance')
      return results.organic?.slice(0, 3) || []
    } catch (error) {
      console.warn('Regulations search failed:', error)
      return []
    }
  }

  /**
   * Search for industry trends
   */
  async searchTrends(industry: string): Promise<SerperSearchResult[]> {
    const searchQuery = `${industry} trends 2024 market analysis forecast`
    
    try {
      const results = await this.searchIndustry(industry, 'trends market analysis')
      return results.organic?.slice(0, 3) || []
    } catch (error) {
      console.warn('Trends search failed:', error)
      return []
    }
  }

  /**
   * Search for industry trends (alias for compatibility)
   */
  async searchIndustryTrends(query: string): Promise<SerperResponse> {
    const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
    
    const response = await fetch(`${API_BASE_URL}/api/industry/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        query,
        type: 'trends'
      })
    })

    if (!response.ok) {
      throw new Error(`Backend API error: ${response.status}`)
    }

    const data = await response.json()
    return {
      searchParameters: {
        q: data.query,
        type: 'search'
      },
      organic: data.organic || [],
      knowledgeGraph: data.knowledgeGraph,
      answerBox: data.answerBox
    }
  }

  /**
   * Search for best practices in industry
   */
  async searchBestPractices(industry: string): Promise<SerperSearchResult[]> {
    const searchQuery = `${industry} best practices standards procedures 2024`
    
    try {
      const results = await this.searchIndustry(industry, 'best practices standards')
      return results.organic?.slice(0, 3) || []
    } catch (error) {
      console.warn('Best practices search failed:', error)
      return []
    }
  }

  /**
   * Generate summary from search results
   */
  private generateSummary(results: SerperSearchResult[], answerBox?: any): string {
    if (answerBox?.answer) {
      return answerBox.answer
    }

    if (results.length === 0) {
      return 'No recent information available for this industry.'
    }

    // Combine snippets from top results
    const snippets = results
      .map(result => result.snippet)
      .filter(snippet => snippet && snippet.length > 20)
      .slice(0, 3)
      .join(' ')

    return snippets || 'Limited information available.'
  }

  /**
   * Get cached industry knowledge (for faster responses)
   */
  getCachedKnowledge(industry: string): IndustryKnowledge | null {
    try {
      const cached = localStorage.getItem(`industry_knowledge_${industry}`)
      if (cached) {
        const knowledge = JSON.parse(cached) as IndustryKnowledge
        // Check if cached data is less than 24 hours old
        const cacheAge = Date.now() - new Date(knowledge.lastUpdated).getTime()
        if (cacheAge < 24 * 60 * 60 * 1000) { // 24 hours
          return knowledge
        }
      }
    } catch (error) {
      console.warn('Failed to get cached knowledge:', error)
    }
    return null
  }

  /**
   * Cache industry knowledge
   */
  cacheKnowledge(knowledge: IndustryKnowledge): void {
    try {
      localStorage.setItem(
        `industry_knowledge_${knowledge.industry}`,
        JSON.stringify(knowledge)
      )
    } catch (error) {
      console.warn('Failed to cache knowledge:', error)
    }
  }

  /**
   * Get comprehensive industry data with caching
   */
  async getComprehensiveIndustryData(industry: string, keywords: string[]): Promise<{
    knowledge: IndustryKnowledge
    regulations: SerperSearchResult[]
    trends: SerperSearchResult[]
    bestPractices: SerperSearchResult[]
  }> {
    // Try to get cached knowledge first
    let knowledge = this.getCachedKnowledge(industry)
    
    if (!knowledge) {
      knowledge = await this.getIndustryKnowledge(industry, keywords)
      this.cacheKnowledge(knowledge)
    }

    // Get additional specialized searches
    const [regulations, trends, bestPractices] = await Promise.all([
      this.searchRegulations(industry),
      this.searchTrends(industry),
      this.searchBestPractices(industry)
    ])

    return {
      knowledge,
      regulations,
      trends,
      bestPractices
    }
  }
}

// Export singleton instance
export const serperService = new SerperService()

// Export types
export type { SerperService }