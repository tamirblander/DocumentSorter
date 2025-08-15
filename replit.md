# DocuSort - Document Management System

## Overview

DocuSort is a modern full-stack document management application built with React and Express. It features AI-powered document categorization, automated folder organization, and a clean Google-inspired interface. The system allows users to upload PDF documents, which are then processed using OpenAI's API to automatically categorize and organize them into appropriate folders.

## User Preferences

```
Preferred communication style: Simple, everyday language.
```

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **Routing**: Wouter for lightweight client-side routing
- **UI Framework**: Radix UI components with shadcn/ui styling system
- **Styling**: Tailwind CSS with custom design tokens inspired by Google's Material Design
- **State Management**: TanStack Query (React Query) for server state management

### Backend Architecture
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js for RESTful API
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **File Processing**: Multer for file uploads, pdf-parse for text extraction
- **AI Integration**: OpenAI API for document categorization

## Key Components

### Database Schema
- **Users Table**: Stores user information from Replit Auth (ID, email, profile data)
- **Sessions Table**: Manages user sessions for authentication persistence
- **Categories Table**: User-configurable document categories with customizable names and colors
- **Folders Table**: Stores folder information with name, color, timestamps, and user ownership
- **Documents Table**: Stores document metadata including filename, extracted text, category, folder association, and user ownership
- **Relationships**: Users have many categories, folders, and documents; folders have many documents (all with proper user isolation)

### API Endpoints
- `GET /api/folders` - Retrieve all folders with document counts
- `GET /api/folders/:id` - Get specific folder details
- `GET /api/folders/:id/documents` - Get documents in a folder
- `POST /api/documents/upload` - Upload and process PDF documents
- `GET /api/recent-activity` - Get recent document activity
- `GET /api/categories` - Retrieve user's sorting categories
- `POST /api/categories` - Create new sorting category
- `PUT /api/categories/:id` - Update existing category
- `DELETE /api/categories/:id` - Delete category

### File Processing Pipeline
1. **Upload**: PDF files received via multipart form data with optional OCR toggle
2. **Storage**: Files stored in local uploads directory
3. **Text Extraction**: PDF content extracted using pdf-parse-fork library
4. **OCR Processing** (Optional): For scanned documents, uses Mistral OCR API for superior text extraction
   - Fixed: Mistral OCR response format correctly parsed from `pages[].markdown` structure
   - Full support for Hebrew text extraction and processing
5. **Error Handling**: Documents that fail OCR or AI processing are placed in "Unrecognized" folder
6. **Category Initialization**: System ensures user has default categories (Tax, Insurance, Medical, etc.)
7. **Context Gathering**: System retrieves user's existing folders and customizable categories
8. **AI Analysis**: OpenAI API analyzes extracted text to:
   - Categorize document using user-specific categories and existing folders
   - Generate short, intuitive document names (2-5 words) based on content
   - Strongly prefer existing folders over creating new ones
   - Full support for Hebrew document categorization with bilingual prompts
9. **Database Storage**: Document saved with AI-generated name, metadata, and extracted text with user association

### Authentication & Authorization
- **Authentication**: Fully integrated Replit Auth with OpenID Connect for secure user authentication
- **Session Management**: Uses connect-pg-simple with PostgreSQL for reliable session storage
- **User Isolation**: All data (folders, documents) is now user-specific with proper authorization checks
- **Frontend Auth**: Landing page for unauthenticated users, authenticated routes with error handling
- **Security**: All API endpoints protected with authentication middleware, unauthorized errors handled gracefully

### Database Configuration
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Connection**: Uses @neondatabase/serverless with WebSocket connection
- **Storage**: Replaced in-memory storage with DatabaseStorage implementation
- **Schema**: Deployed to production database with `npm run db:push`

## Data Flow

1. **Authentication**: User signs in via Replit Auth (OpenID Connect) or sees landing page
2. **Document Upload**: Authenticated user selects PDF files through drag-and-drop interface with optional OCR toggle for scanned documents
3. **Processing**: Files are uploaded to server, text is extracted (using OCR for scanned documents when enabled - first page only for efficiency)
4. **Smart Categorization & Naming**: AI analyzes document content to:
   - Categorize using user's configurable categories and existing folders
   - Generate intuitive document names based on content (e.g., "John Smith Resume", "Math 101 Syllabus")
   - Prefer existing folders over creating new ones
5. **Secure Storage**: Document saved with AI-generated name, metadata stored in database with user association, files saved to disk
6. **Organization**: Documents are automatically assigned to folders based on intelligent AI analysis
7. **Management**: Users can view PDFs in browser, download documents, and delete documents/folders (only their own)
8. **Display**: Frontend displays organized folders and documents with AI-generated names and real-time updates, all user-specific data

## External Dependencies

### Core Libraries
- **Database**: @neondatabase/serverless, drizzle-orm for PostgreSQL connectivity
- **File Processing**: multer, pdf-parse for handling PDF uploads and text extraction
- **OCR Processing**: Mistral OCR API for advanced scanned document text extraction (supports Hebrew)
- **AI Integration**: OpenAI SDK for document categorization and intelligent naming (bilingual Hebrew/English support)
- **UI Components**: Extensive Radix UI component library with custom styling

### Development Tools
- **TypeScript**: Full type safety across frontend and backend
- **Vite**: Fast development server with hot module replacement
- **ESBuild**: Production bundling for backend
- **Drizzle Kit**: Database migrations and schema management

## Deployment Strategy

### Development Setup
- Frontend served by Vite dev server with proxy to backend
- Backend runs on Express with file watching via tsx
- Database migrations managed through Drizzle Kit
- Environment variables for database URL and OpenAI API key

### Production Build
- Frontend built to static assets via Vite
- Backend bundled with ESBuild for Node.js deployment
- Static files served by Express in production
- Database schema pushed using Drizzle migrations

### Environment Configuration
- `NODE_ENV` determines development vs production mode
- `DATABASE_URL` for PostgreSQL connection
- `OPENAI_API_KEY` for AI document categorization and intelligent naming
- `MISTRAL_API_KEY` for advanced OCR processing of scanned documents
- File uploads stored in local `uploads` directory

The application follows a clean separation of concerns with shared TypeScript types between frontend and backend, comprehensive error handling, and a responsive design that works across desktop and mobile devices.

## Recent Changes (January 2025)

### Hebrew Text Support (Critical Feature)
- **Fixed Mistral OCR API Response Parsing**: Corrected extraction of text from `pages[].markdown` structure instead of incorrect response formats
- **Added RTL Support**: Implemented right-to-left text display for Hebrew documents throughout the UI
- **Bilingual AI Processing**: Enhanced OpenAI categorization to handle Hebrew documents with bilingual prompts
- **UI Updates**: Added `.doc-name` CSS class with `unicode-bidi: plaintext` for proper Hebrew text rendering
- **OCR Toggle**: Added OCR mode switch in both main header and folder page for easy access
- **Fixed Hebrew PDF Viewing/Downloading**: Implemented RFC 5987 encoding for Content-Disposition headers to properly handle Hebrew filenames in HTTP responses

### UI Optimization & User Experience Improvements
- **Optimistic Updates**: Implemented immediate UI feedback for all deletions (documents, folders, categories) without waiting for server response
- **Fixed Floating Progress Indicator**: Clean top-right corner progress tracker for document uploads with no intrusive center modals
- **Category Auto-Recreation Fix**: Added `categoriesInitialized` flag to prevent automatic recreation of default categories after user deletion
- **Improved Error Handling**: Enhanced category deletion with better error messages and rollback on failure

### Folder Download & Direct Upload Features (August 2025)
- **Folder Download as ZIP**: Added download functionality that creates ZIP files of entire folders with proper Hebrew filename support using archiver library
- **Direct Folder Upload**: Added "Add Documents" option in folder three-dot menu for uploading files directly to specific folders without AI/OCR processing
- **Hebrew Filename Support**: Implemented proper UTF-8 encoding handling and filename decoding middleware to fix Hebrew character corruption in uploaded document names
- **Dual Upload Modes**: System now supports both AI-powered categorization (main upload) and direct folder uploads (no processing)
- **Right-Click Context Menu**: Added context menu functionality to both grid and list folder views with delete options and confirmation dialogs
- **Bulk Document Selection**: Implemented comprehensive bulk selection system for search results:
  - Checkboxes on all document cards for individual selection
  - "Select All" button when no documents are selected
  - Visual feedback with blue highlighting for selected documents
  - Bulk action toolbar appears when documents are selected showing count and options
  - Bulk download as ZIP file with proper Hebrew filename encoding support
  - Bulk delete with confirmation dialog and optimistic UI updates
  - Eye icon view buttons matching folder page design for consistency