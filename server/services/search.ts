interface MarketResearchFindings {
  marketSize: string;
  competitors: string[];
  trends: string[];
  confidence: number;
}

interface ExistingSolution {
  name: string;
  description: string;
  pros: string[];
  cons: string[];
  pricing?: string;
  targetAudience?: string;
}

export class SearchService {
  private async searchWeb(query: string): Promise<any[]> {
    // If SERP_API_KEY is available, use SerpAPI
    const serpApiKey = process.env.SERP_API_KEY || process.env.SERPAPI_KEY;
    
    if (serpApiKey) {
      try {
        const response = await fetch(`https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(query)}&api_key=${serpApiKey}`);
        const data = await response.json();
        return data.organic_results || [];
      } catch (error) {
        console.warn('SerpAPI search failed:', error);
      }
    }

    // Fallback to Bing Search API
    const bingApiKey = process.env.BING_SEARCH_API_KEY || process.env.AZURE_SEARCH_API_KEY;
    
    if (bingApiKey) {
      try {
        const response = await fetch(`https://api.bing.microsoft.com/v7.0/search?q=${encodeURIComponent(query)}`, {
          headers: {
            'Ocp-Apim-Subscription-Key': bingApiKey,
          },
        });
        const data = await response.json();
        return data.webPages?.value || [];
      } catch (error) {
        console.warn('Bing Search API failed:', error);
      }
    }

    // Return empty array if no API keys available
    console.warn('No search API keys available. Market research will be limited.');
    return [];
  }

  async conductMarketResearch(problemStatement: string): Promise<MarketResearchFindings> {
    try {
      // Try to search with available APIs
      const marketSizeResults = await this.searchWeb(`"${problemStatement}" market size statistics 2024`);
      const competitorResults = await this.searchWeb(`"${problemStatement}" solutions tools companies`);
      const trendsResults = await this.searchWeb(`"${problemStatement}" trends 2024 industry report`);

      // If we have search results, extract insights
      if (marketSizeResults.length > 0 || competitorResults.length > 0 || trendsResults.length > 0) {
        const marketSize = this.extractMarketSize(marketSizeResults);
        const competitors = this.extractCompetitors(competitorResults);
        const trends = this.extractTrends(trendsResults);

        const confidence = Math.min(
          (marketSizeResults.length + competitorResults.length + trendsResults.length) / 30,
          1
        );

        return {
          marketSize,
          competitors,
          trends,
          confidence,
        };
      }

      // If no search results, provide research framework guidance
      return {
        marketSize: "Research recommended: Use industry reports (IBISWorld, Statista), government data, and competitor analysis to determine Total Addressable Market (TAM), Serviceable Addressable Market (SAM), and Serviceable Obtainable Market (SOM).",
        competitors: [
          "Direct competitors: Companies solving the exact same problem with similar solutions",
          "Indirect competitors: Companies solving the same problem with different approaches",
          "Substitute solutions: Alternative ways customers currently address this need"
        ],
        trends: [
          "Industry growth rates and market dynamics",
          "Technology adoption patterns affecting customer behavior", 
          "Regulatory changes that could impact the market",
          "Investment and funding trends in this sector"
        ],
        confidence: 0.4,
      };
    } catch (error) {
      console.error('Market research error:', error);
      // Provide helpful guidance even when search fails
      return {
        marketSize: "Market size research needed: Analyze industry reports, competitor revenues, and customer surveys to estimate market opportunity.",
        competitors: [
          "Identify direct competitors through keyword research and industry databases",
          "Find indirect competitors by analyzing customer alternatives",
          "Research substitute solutions customers currently use"
        ],
        trends: [
          "Monitor industry publications for emerging trends",
          "Track technology developments affecting your market",
          "Follow regulatory changes that could create opportunities",
          "Analyze investment patterns in your industry"
        ],
        confidence: 0.3,
      };
    }
  }

  async findExistingSolutions(problemStatement: string): Promise<ExistingSolution[]> {
    try {
      const solutionsQuery = `"${problemStatement}" software tools solutions platforms`;
      const results = await this.searchWeb(solutionsQuery);

      if (results.length > 0) {
        return this.extractSolutions(results);
      }

      // Provide research guidance when no search results available
      return [
        {
          name: "Research Framework",
          description: "Use this framework to identify existing solutions in your market",
          pros: [
            "Systematic approach to competitive analysis",
            "Helps identify market gaps and opportunities",
            "Provides baseline for feature comparison"
          ],
          cons: [
            "Requires manual research effort",
            "May miss newer or niche solutions",
            "Analysis quality depends on research depth"
          ],
          pricing: "Research tools: G2 ($), Crunchbase ($), industry reports ($$)",
          targetAudience: "Entrepreneurs conducting market validation"
        }
      ];
    } catch (error) {
      console.error('Finding existing solutions failed:', error);
      return [
        {
          name: "Manual Research Required",
          description: "Conduct thorough competitive analysis using available resources",
          pros: [
            "Complete control over research depth",
            "Can access latest market information",
            "Direct competitor interaction possible"
          ],
          cons: [
            "Time-intensive process",
            "Requires multiple data sources",
            "May have information gaps"
          ],
          pricing: "Free with manual effort, paid tools available for automation",
          targetAudience: "Startups with limited research budget"
        }
      ];
    }
  }

  private extractMarketSize(results: any[]): string {
    // Look for market size indicators in search results
    const sizeIndicators = ['billion', 'million', 'market size', 'revenue', 'worth'];
    
    for (const result of results.slice(0, 5)) {
      const content = (result.snippet || result.description || '').toLowerCase();
      if (sizeIndicators.some(indicator => content.includes(indicator))) {
        // Extract the first sentence that mentions size
        const sentences = content.split('.');
        for (const sentence of sentences) {
          if (sizeIndicators.some(indicator => sentence.includes(indicator))) {
            return sentence.trim();
          }
        }
      }
    }
    
    return 'Market size data not readily available';
  }

  private extractCompetitors(results: any[]): string[] {
    const competitors: string[] = [];
    
    for (const result of results.slice(0, 10)) {
      const title = result.title || result.name || '';
      const content = result.snippet || result.description || '';
      
      // Look for company/product names in titles
      if (title.toLowerCase().includes('best ') || title.toLowerCase().includes('top ')) {
        const words = title.split(' ');
        competitors.push(...words.filter(word => 
          word.length > 3 && 
          !['best', 'top', 'for', 'the', 'and', 'with'].includes(word.toLowerCase())
        ));
      }
      
      // Extract domain names as potential competitors
      if (result.link || result.url) {
        const url = result.link || result.url;
        const domain = url.replace(/^https?:\/\//, '').split('/')[0].replace('www.', '');
        if (!domain.includes('google') && !domain.includes('bing')) {
          competitors.push(domain);
        }
      }
    }
    
    return [...new Set(competitors)].slice(0, 5);
  }

  private extractTrends(results: any[]): string[] {
    const trends: string[] = [];
    const trendKeywords = ['trend', 'growing', 'increasing', 'rising', 'emerging', 'future'];
    
    for (const result of results.slice(0, 5)) {
      const content = (result.snippet || result.description || '').toLowerCase();
      const sentences = content.split('.');
      
      for (const sentence of sentences) {
        if (trendKeywords.some(keyword => sentence.includes(keyword))) {
          trends.push(sentence.trim());
        }
      }
    }
    
    return trends.slice(0, 3);
  }

  private extractSolutions(results: any[]): ExistingSolution[] {
    const solutions: ExistingSolution[] = [];
    
    for (const result of results.slice(0, 5)) {
      const title = result.title || result.name || '';
      const description = result.snippet || result.description || '';
      const url = result.link || result.url || '';
      
      if (title && description) {
        const domain = url.replace(/^https?:\/\//, '').split('/')[0].replace('www.', '');
        
        solutions.push({
          name: title.split('-')[0].trim() || domain,
          description: description,
          pros: ['Available solution'],
          cons: ['May not fit exact needs'],
          targetAudience: 'General users',
        });
      }
    }
    
    return solutions;
  }
}

export const searchService = new SearchService();
