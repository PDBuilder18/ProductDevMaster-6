import type { Express } from "express";
import { createGitHubService } from "../services/github";
import { createShopifyService } from "../services/shopify";
import { generateAuthToken, authenticateToken, AuthRequest } from "../middleware/auth";
import { rateLimitMiddleware } from "../middleware/security";

export function registerAuthRoutes(app: Express) {
  // GitHub OAuth integration
  app.get("/api/auth/github/repos", authenticateToken, rateLimitMiddleware, async (req: AuthRequest, res) => {
    try {
      if (req.user?.provider !== 'github') {
        return res.status(400).json({ error: 'GitHub authentication required' });
      }

      const accessToken = req.headers['x-github-token'] as string;
      if (!accessToken) {
        return res.status(400).json({ error: 'GitHub access token required' });
      }

      const githubService = createGitHubService(accessToken);
      const repos = await githubService.getUserRepositories(accessToken);

      res.json({ repositories: repos });
    } catch (error: any) {
      console.error('GitHub repos fetch failed:', error);
      res.status(500).json({ error: 'Failed to fetch repositories' });
    }
  });

  // Export session data to GitHub
  app.post("/api/auth/github/export", authenticateToken, rateLimitMiddleware, async (req: AuthRequest, res) => {
    try {
      const { repositoryConfig, sessionData, filename } = req.body;
      
      if (!repositoryConfig?.owner || !repositoryConfig?.repo) {
        return res.status(400).json({ error: 'Repository configuration required' });
      }

      const accessToken = req.headers['x-github-token'] as string;
      if (!accessToken) {
        return res.status(400).json({ error: 'GitHub access token required' });
      }

      const githubService = createGitHubService(accessToken);
      
      // Verify repository access first
      const hasAccess = await githubService.verifyRepositoryAccess({
        ...repositoryConfig,
        accessToken,
      });

      if (!hasAccess) {
        return res.status(403).json({ error: 'No access to specified repository' });
      }

      const result = await githubService.exportToRepository(
        { ...repositoryConfig, accessToken },
        sessionData,
        filename
      );

      res.json({ 
        success: true, 
        export: result,
        message: 'Successfully exported to GitHub repository'
      });
    } catch (error: any) {
      console.error('GitHub export failed:', error);
      res.status(500).json({ error: 'Failed to export to GitHub' });
    }
  });

  // Create GitHub issues from features
  app.post("/api/auth/github/issues", authenticateToken, rateLimitMiddleware, async (req: AuthRequest, res) => {
    try {
      const { repositoryConfig, features } = req.body;
      
      if (!repositoryConfig?.owner || !repositoryConfig?.repo) {
        return res.status(400).json({ error: 'Repository configuration required' });
      }

      if (!features || !Array.isArray(features)) {
        return res.status(400).json({ error: 'Features array required' });
      }

      const accessToken = req.headers['x-github-token'] as string;
      if (!accessToken) {
        return res.status(400).json({ error: 'GitHub access token required' });
      }

      const githubService = createGitHubService(accessToken);
      const issues = await githubService.createIssuesFromFeatures(
        { ...repositoryConfig, accessToken },
        features
      );

      res.json({ 
        success: true, 
        issues,
        message: `Created ${issues.length} GitHub issues`
      });
    } catch (error: any) {
      console.error('GitHub issues creation failed:', error);
      res.status(500).json({ error: 'Failed to create GitHub issues' });
    }
  });

  // Shopify customer authentication
  app.post("/api/auth/shopify/validate", rateLimitMiddleware, async (req, res) => {
    try {
      const { customerId, email, shopDomain } = req.body;

      if (!customerId || !shopDomain) {
        return res.status(400).json({ error: 'Customer ID and shop domain required' });
      }

      const storefrontToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
      if (!storefrontToken) {
        return res.status(500).json({ error: 'Shopify integration not configured' });
      }

      const shopifyService = createShopifyService({
        shopDomain,
        storefrontAccessToken: storefrontToken,
      });

      const customer = await shopifyService.validateCustomerSession(customerId, email);
      if (!customer) {
        return res.status(401).json({ error: 'Invalid Shopify customer session' });
      }

      const user = shopifyService.shopifyCustomerToAuthUser(customer);
      const token = generateAuthToken(user);

      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          email: user.email,
          provider: user.provider,
          name: `${customer.first_name || ''} ${customer.last_name || ''}`.trim(),
        }
      });
    } catch (error: any) {
      console.error('Shopify validation failed:', error);
      res.status(500).json({ error: 'Shopify authentication failed' });
    }
  });

  // Generate Shopify embed code
  app.get("/api/auth/shopify/embed-code", async (req, res) => {
    try {
      const { customerId } = req.query;
      
      const shopifyService = createShopifyService({
        shopDomain: process.env.SHOPIFY_DOMAIN || 'your-shop.myshopify.com',
        storefrontAccessToken: process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || '',
      });

      const liquidCode = shopifyService.generateLiquidSnippet(customerId as string);

      res.json({
        success: true,
        liquidCode,
        instructions: [
          '1. Copy the Liquid code below',
          '2. Create a new page in your Shopify admin (Online Store > Pages)',
          '3. Paste the code into the page content',
          '4. Save and publish the page',
          '5. Add a link to the page in your customer account navigation'
        ]
      });
    } catch (error: any) {
      console.error('Shopify embed code generation failed:', error);
      res.status(500).json({ error: 'Failed to generate embed code' });
    }
  });

  // Health check for authentication services
  app.get("/api/auth/health", async (req, res) => {
    const health = {
      github: !!process.env.GITHUB_CLIENT_ID,
      shopify: !!process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN,
      auth: true,
      timestamp: new Date().toISOString(),
    };

    res.json(health);
  });
}