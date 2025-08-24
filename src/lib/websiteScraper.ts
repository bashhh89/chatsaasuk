/**
 * Website Scraper Utility
 * Handles website content extraction and AI-powered company information analysis
 */

export interface ScrapedCompanyInfo {
  companyName: string | null
  industry: string | null
  description: string | null
  teamSize: string | null
  services: string[]
  confidence: 'high' | 'medium' | 'low'
  websiteUrl: string
}

export interface ScrapeResponse {
  data: ScrapedCompanyInfo
}

export interface ScrapeError {
  error: string
  details?: string
  rawResponse?: string
}

class WebsiteScraper {
  private readonly API_BASE_URL: string

  constructor() {
    this.API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
  }

  /**
   * Scrape website and extract company information using AI
   */
  async scrapeWebsite(url: string): Promise<ScrapedCompanyInfo> {
    if (!url) {
      throw new Error('Website URL is required')
    }

    // Preprocess URL - add https:// if no protocol is provided
    let processedUrl = url.trim()
    if (!processedUrl.match(/^https?:\/\//i)) {
      processedUrl = `https://${processedUrl}`
    }

    // Validate URL format
    let urlObj: URL
    try {
      urlObj = new URL(processedUrl)
      if (!['http:', 'https:'].includes(urlObj.protocol)) {
        throw new Error('URL must use HTTP or HTTPS protocol')
      }
    } catch (error) {
      throw new Error('Invalid URL format. Please enter a valid website URL (e.g., yourcompany.com or https://yourcompany.com).')
    }

    try {
      const response = await fetch(`${this.API_BASE_URL}/api/scrape-website`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: urlObj.href })
      })

      if (!response.ok) {
        const errorData: ScrapeError = await response.json()
        throw new Error(errorData.error || `Failed to scrape website: ${response.status}`)
      }

      const result: ScrapeResponse = await response.json()
      return result.data
    } catch (error) {
      if (error instanceof Error) {
        throw error
      }
      throw new Error('Failed to scrape website. Please check the URL and try again.')
    }
  }

  /**
   * Validate if a URL is scrapeable
   */
  isValidUrl(url: string): boolean {
    try {
      // Preprocess URL - add https:// if no protocol is provided
      let processedUrl = url.trim()
      if (!processedUrl.match(/^https?:\/\//i)) {
        processedUrl = `https://${processedUrl}`
      }
      
      const urlObj = new URL(processedUrl)
      return ['http:', 'https:'].includes(urlObj.protocol)
    } catch {
      return false
    }
  }

  /**
   * Suggest industry based on company description and services
   */
  suggestIndustry(description: string | null, services: string[]): string | null {
    if (!description && services.length === 0) return null

    const content = `${description || ''} ${services.join(' ')}`.toLowerCase()

    const industryKeywords = {
      healthcare: ['health', 'medical', 'hospital', 'clinic', 'doctor', 'patient', 'treatment', 'therapy', 'medicine', 'pharmaceutical'],
      ecommerce: ['ecommerce', 'online store', 'retail', 'shop', 'products', 'marketplace', 'buying', 'selling', 'commerce'],
      legal: ['legal', 'law', 'attorney', 'lawyer', 'court', 'litigation', 'compliance', 'contracts', 'judicial'],
      'real-estate': ['real estate', 'property', 'homes', 'houses', 'apartments', 'rental', 'buying', 'selling', 'broker', 'realtor'],
      restaurant: ['restaurant', 'food', 'dining', 'cafe', 'catering', 'menu', 'chef', 'cooking', 'cuisine', 'bar'],
      education: ['education', 'school', 'university', 'learning', 'teaching', 'course', 'training', 'academic', 'student'],
      finance: ['finance', 'banking', 'investment', 'insurance', 'loan', 'credit', 'financial', 'money', 'accounting'],
      technology: ['technology', 'software', 'app', 'development', 'IT', 'tech', 'digital', 'programming', 'system'],
      consulting: ['consulting', 'advisory', 'consulting', 'strategy', 'expert', 'guidance', 'professional services']
    }

    for (const [industry, keywords] of Object.entries(industryKeywords)) {
      if (keywords.some(keyword => content.includes(keyword))) {
        return industry
      }
    }

    return null
  }

  /**
   * Format company description for form display
   */
  formatDescription(description: string | null): string {
    if (!description) return ''
    
    // Limit to reasonable length for form field
    if (description.length > 200) {
      return description.substring(0, 197) + '...'
    }
    
    return description
  }

  /**
   * Extract company name variants for better matching
   */
  extractCompanyNameVariants(companyName: string | null): string[] {
    if (!companyName) return []

    const variants = [companyName]
    
    // Remove common business suffixes for matching
    const suffixes = ['Inc', 'Inc.', 'LLC', 'Ltd', 'Ltd.', 'Corp', 'Corp.', 'Company', 'Co.', 'Co']
    for (const suffix of suffixes) {
      const pattern = new RegExp(`\\s+${suffix}$`, 'i')
      if (pattern.test(companyName)) {
        variants.push(companyName.replace(pattern, '').trim())
      }
    }

    return [...new Set(variants)] // Remove duplicates
  }
}

// Export singleton instance
export const websiteScraper = new WebsiteScraper()

// Export type for external use
export type { WebsiteScraper }