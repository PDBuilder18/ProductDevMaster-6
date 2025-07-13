# MVP Development Tool - PDBUILDER

## Overview

PDBUILDER is an AI-powered MVP development tool designed for first-time founders and non-technical entrepreneurs. The application guides users through a 10-step workflow to create investor-ready product requirements documents. Built as a full-stack TypeScript application with a React frontend and Express backend, it provides an intuitive interface for transforming business ideas into structured product specifications.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query for server state management
- **UI Framework**: Tailwind CSS with shadcn/ui component library
- **Styling**: CSS variables for theming, Radix UI primitives for accessibility
- **Build Tool**: Vite for development and production builds

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Session Management**: In-memory storage with fallback to database persistence
- **API Design**: RESTful endpoints with structured error handling

## Key Components

### Workflow Engine
The application centers around a 10-step workflow system:
1. Problem Definition - AI-powered problem statement refinement
2. Market Research - Automated market analysis with search integration
3. Root Cause Analysis - Structured problem investigation
4. Existing Solutions - Competitor analysis and research
5. Customer Profile - Ideal Customer Profile (ICP) development
6. Use Case Definition - User journey mapping
7. Product Requirements - Feature specification generation
8. Prioritization - AI-assisted feature prioritization
9. Export - Document generation (PDF/DOCX)
10. Feedback - User experience collection

### AI Integration
- **OpenAI GPT-4o**: Primary AI service for content analysis and generation
- **Problem Analysis**: Refines user-submitted problems into actionable statements
- **Market Research**: Analyzes market trends and competitive landscape
- **Content Generation**: Creates structured product requirements and documentation

### Database Schema
- **Sessions Table**: Tracks user progress through workflow steps
- **Feedback Table**: Collects user ratings and improvement suggestions
- **Workflow Data**: JSON-based storage for flexible step data persistence
- **Type Safety**: Drizzle ORM with Zod validation for runtime type checking

## Data Flow

1. **Session Initialization**: User creates session with unique ID stored in localStorage
2. **Step Navigation**: Progress tracked in database with completed steps array
3. **AI Processing**: User inputs sent to OpenAI API for analysis and refinement
4. **State Persistence**: All workflow data automatically saved to database
5. **Document Generation**: Final output compiled into professional PDF/DOCX format

## External Dependencies

### Core Services
- **OpenAI API**: Content analysis, problem refinement, and document generation
- **Search APIs**: SerpAPI (primary) or Bing Search API (fallback) for market research
- **Neon Database**: Serverless PostgreSQL hosting for production deployment

### Development Tools
- **Replit Integration**: Development environment with hot reload and error overlay
- **TypeScript**: End-to-end type safety across shared schemas
- **ESBuild**: Fast bundling for production server builds

### UI Libraries
- **Radix UI**: Accessible component primitives (40+ components)
- **Tailwind CSS**: Utility-first styling with custom design system
- **Lucide React**: Consistent icon library throughout application

## Deployment Strategy

### Development Environment
- **Vite Dev Server**: Hot module replacement with proxy to Express backend
- **TSX Runtime**: Direct TypeScript execution without compilation step
- **File Watching**: Automatic restart on server file changes

### Production Build
- **Frontend**: Vite builds optimized React bundle to `dist/public`
- **Backend**: ESBuild compiles TypeScript server to `dist/index.js`
- **Database**: Drizzle migrations handle schema updates automatically
- **Environment**: Single-process deployment with static file serving

### Configuration Management
- **Environment Variables**: Database URL, API keys, and service credentials
- **Path Aliases**: Shared imports between client, server, and common code
- **Build Scripts**: Unified commands for development and production workflows

## Changelog

```
Changelog:
- July 01, 2025. Initial setup
- July 13, 2025. Enhanced use case generation with detailed narratives (300-500 words), extended step sequences (8-12 steps), emotional elements, business metrics, and realistic scenarios
- July 13, 2025. Implemented knowledge graph-based conversational AI interface with 10 stages: Problem Discovery → Customer Interviews → ICP Definition → Use Case → Market Research → Product Requirements → MVP Scope → Prototype → User Testing → Product-Market Fit. AI assistant now asks clarifying questions and waits for user input before proceeding.
- July 13, 2025. Reverted back to original linear workflow design at user request. Fixed feedback submission endpoint bug (undefined session variable). All workflow functionality verified and working correctly.
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
```