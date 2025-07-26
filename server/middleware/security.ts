import helmet from 'helmet';
import cors from 'cors';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { Request, Response, NextFunction } from 'express';

// Rate limiting configuration
const rateLimiter = new RateLimiterMemory({
  points: 100, // Number of requests
  duration: 60, // Per 60 seconds
});

const aiRateLimiter = new RateLimiterMemory({
  points: 20, // Number of AI requests
  duration: 60, // Per 60 seconds
});

// Security headers middleware
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
      fontSrc: ["'self'", "fonts.gstatic.com"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.openai.com", "https://api.github.com"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
});

// CORS configuration
export const corsOptions = cors({
  origin: function (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
    // Allow requests with no origin (mobile apps, etc.)
    if (!origin) return callback(null, true);
    
    // Allow Replit domains and localhost for development
    const allowedOrigins = [
      /\.replit\.app$/,
      /\.replit\.dev$/,
      /localhost:\d+$/,
      /127\.0\.0\.1:\d+$/,
    ];

    // Add Shopify domains if configured
    if (process.env.SHOPIFY_DOMAIN) {
      allowedOrigins.push(new RegExp(process.env.SHOPIFY_DOMAIN.replace('.', '\\.')));
    }

    const isAllowed = allowedOrigins.some(pattern => pattern.test(origin));
    callback(null, isAllowed);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
});

// General rate limiting middleware
export async function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const key = req.ip || 'unknown';
    await rateLimiter.consume(key);
    next();
  } catch (rejRes: any) {
    const secs = Math.round(rejRes.msBeforeNext / 1000) || 1;
    res.set('Retry-After', String(secs));
    res.status(429).json({
      error: 'Too many requests',
      retryAfter: secs
    });
  }
}

// AI endpoint rate limiting
export async function aiRateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const key = `ai_${req.ip || 'unknown'}`;
    await aiRateLimiter.consume(key);
    next();
  } catch (rejRes: any) {
    const secs = Math.round(rejRes.msBeforeNext / 1000) || 1;
    res.set('Retry-After', String(secs));
    res.status(429).json({
      error: 'Too many AI requests. Please slow down.',
      retryAfter: secs
    });
  }
}

// Request validation middleware
export function validateRequest(req: Request, res: Response, next: NextFunction) {
  // Skip validation for certain endpoints that don't require request bodies
  const skipValidationPaths = [
    '/api/sessions/',
    '/root-cause',
    '/existing-solutions',
    '/customer-profile', 
    '/use-case',
    '/product-requirements',
    '/prioritization'
  ];
  
  const shouldSkip = skipValidationPaths.some(path => req.path.includes(path));
  
  // Basic request validation
  if ((req.method === 'POST' || req.method === 'PATCH') && !shouldSkip) {
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ error: 'Request body is required' });
    }
  }

  // Check for common attack patterns
  const suspiciousPatterns = [
    /<script[^>]*>.*?<\/script>/gi,
    /javascript:/gi,
    /vbscript:/gi,
    /onload=/gi,
    /onerror=/gi,
  ];

  const bodyStr = JSON.stringify(req.body);
  const hasSuspiciousContent = suspiciousPatterns.some(pattern => pattern.test(bodyStr));

  if (hasSuspiciousContent) {
    console.warn('Suspicious content detected:', req.ip, req.body);
    return res.status(400).json({ error: 'Invalid request content' });
  }

  next();
}

// HMAC signature validation for webhook endpoints
export function validateWebhookSignature(secret: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const signature = req.headers['x-hub-signature-256'] as string;
    
    if (!signature) {
      return res.status(401).json({ error: 'Missing signature' });
    }

    const crypto = require('crypto');
    const computedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    const expectedSignature = `sha256=${computedSignature}`;

    if (signature !== expectedSignature) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    next();
  };
}