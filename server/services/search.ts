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
      // Search for market size information
      const marketSizeQuery = `"${problemStatement}" market size statistics 2024`;
      const marketSizeResults = await this.searchWeb(marketSizeQuery);

      // Search for competitors
      const competitorQuery = `"${problemStatement}" solutions tools companies`;
      const competitorResults = await this.searchWeb(competitorQuery);

      // Search for trends
      const trendsQuery = `"${problemStatement}" trends 2024 industry report`;
      const trendsResults = await this.searchWeb(trendsQuery);

      // Extract insights from search results
      const marketSize = this.extractMarketSize(marketSizeResults);
      const competitors = this.extractCompetitors(competitorResults);
      const trends = this.extractTrends(trendsResults);

      // Calculate confidence based on amount of data found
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
    } catch (error) {
      console.error('Market research failed:', error);
      return {
        marketSize: 'Unable to determine market size',
        competitors: [],
        trends: [],
        confidence: 0,
      };
    }
  }

  async findExistingSolutions(problemStatement: string): Promise<ExistingSolution[]> {
    try {
      const solutionsQuery = `"${problemStatement}" software tools solutions platforms`;
      const results = await this.searchWeb(solutionsQuery);

      return this.extractSolutions(results);
    } catch (error) {
      console.error('Finding existing solutions failed:', error);
      return [];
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
