import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertFolderSchema, insertDocumentSchema } from "@shared/schema";
import { setupAuth, isAuthenticated } from "./replitAuth";
import multer from "multer";
import path from "path";
import fs from "fs";
import { extractTextFromPDF } from "./services/pdfParser";
import { categorizeDocument } from "./services/openai";
import { OCRService } from "./services/ocr";
import archiver from "archiver";

// Helper function to create safe Content-Disposition header for non-ASCII filenames
function getSafeContentDisposition(filename: string, type: 'inline' | 'attachment' = 'inline'): string {
  // Check if filename contains non-ASCII characters
  const hasNonAscii = /[^\x00-\x7F]/.test(filename);
  
  if (!hasNonAscii) {
    // Simple ASCII filename
    return `${type}; filename="${filename}"`;
  }
  
  // For non-ASCII filenames, provide both ASCII fallback and UTF-8 encoded version
  // Create ASCII fallback by replacing non-ASCII chars with underscores
  const asciiFilename = filename.replace(/[^\x00-\x7F]/g, '_');
  
  // Encode the UTF-8 filename for RFC 5987
  const utf8Filename = encodeURIComponent(filename)
    .replace(/['()]/g, escape)
    .replace(/\*/g, '%2A');
  
  // Return with both fallback and UTF-8 encoded version
  return `${type}; filename="${asciiFilename}"; filename*=UTF-8''${utf8Filename}`;
}

// Setup multer for file uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
  }),
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Get all folders with document counts (protected route)
  app.get("/api/folders", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const folders = await storage.getFolderWithDocumentCount(userId);
      res.json(folders);
    } catch (error) {
      console.error("Failed to get folders:", error);
      res.status(500).json({ message: "Failed to retrieve folders" });
    }
  });

  // Get folder by ID (protected route)
  app.get("/api/folders/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid folder ID" });
      }

      const folder = await storage.getFolderById(id, userId);
      if (!folder) {
        return res.status(404).json({ message: "Folder not found" });
      }

      res.json(folder);
    } catch (error) {
      console.error("Failed to get folder:", error);
      res.status(500).json({ message: "Failed to retrieve folder" });
    }
  });

  // Get documents in a folder (protected route)
  app.get("/api/folders/:id/documents", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid folder ID" });
      }

      const documents = await storage.getDocumentsByFolderId(id, userId);
      res.json(documents);
    } catch (error) {
      console.error("Failed to get documents:", error);
      res.status(500).json({ message: "Failed to retrieve documents" });
    }
  });

  // Get recent activity (protected route)
  app.get("/api/recent-activity", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const documents = await storage.getRecentDocuments(10, userId);
      const folders = await storage.getAllFolders(userId);
      
      const activity = documents.map(doc => {
        const folder = folders.find(f => f.id === doc.folderId);
        return {
          id: doc.id,
          fileName: doc.originalName,
          folderName: folder?.name || "Unknown",
          action: `Added to ${folder?.name || "Unknown"}`,
          timestamp: doc.createdAt,
        };
      });
      
      res.json(activity);
    } catch (error) {
      console.error("Failed to get recent activity:", error);
      res.status(500).json({ message: "Failed to retrieve recent activity" });
    }
  });

  // Search documents and folders (protected route)
  app.get("/api/search", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const query = req.query.q as string;
      
      if (!query || query.trim().length === 0) {
        return res.json({ folders: [], documents: [] });
      }

      const searchResults = await storage.searchDocumentsAndFolders(query, userId);
      
      // Enhance document results with folder information
      const allFolders = await storage.getAllFolders(userId);
      const enhancedDocuments = searchResults.documents.map(doc => {
        const folder = allFolders.find(f => f.id === doc.folderId);
        return {
          ...doc,
          folderName: folder?.name || "Unknown",
          folderColor: folder?.color || "#6c757d",
        };
      });

      res.json({
        folders: searchResults.folders,
        documents: enhancedDocuments,
      });
    } catch (error) {
      console.error("Search failed:", error);
      res.status(500).json({ message: "Search failed" });
    }
  });

  // Category routes
  app.get('/api/categories', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      let categories = await storage.getAllCategories(userId);
      
      // Initialize default categories only if none exist AND user hasn't initialized them before
      if (categories.length === 0) {
        const user = await storage.getUser(userId);
        if (!user?.categoriesInitialized) {
          await storage.initializeDefaultCategories(userId);
          await storage.markCategoriesAsInitialized(userId);
          categories = await storage.getAllCategories(userId);
        }
      }

      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.status(500).json({ message: "Failed to fetch categories" });
    }
  });

  app.post('/api/categories', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { name, color } = req.body;
      
      if (!name || !color) {
        return res.status(400).json({ message: "Name and color are required" });
      }

      const category = await storage.createCategory({ name, color, userId });
      res.json(category);
    } catch (error) {
      console.error("Error creating category:", error);
      res.status(500).json({ message: "Failed to create category" });
    }
  });

  app.put('/api/categories/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const id = parseInt(req.params.id);
      const { name, color } = req.body;
      
      const category = await storage.updateCategory(id, { name, color }, userId);
      if (!category) {
        return res.status(404).json({ message: "Category not found" });
      }

      res.json(category);
    } catch (error) {
      console.error("Error updating category:", error);
      res.status(500).json({ message: "Failed to update category" });
    }
  });

  app.delete('/api/categories/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const id = parseInt(req.params.id);
      const success = await storage.deleteCategory(id, userId);
      
      if (!success) {
        return res.status(404).json({ message: "Category not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting category:", error);
      res.status(500).json({ message: "Failed to delete category" });
    }
  });

  // Middleware to fix Hebrew filename encoding
  const fixHebrewFilenames = (req: any, res: any, next: any) => {
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((file: any) => {
        if (file.originalname) {
          // Try to decode Hebrew filenames that might be encoded incorrectly
          try {
            const decoded = decodeURIComponent(escape(file.originalname));
            file.originalname = decoded;
          } catch (e) {
            // If decoding fails, keep original
            console.log('Could not decode filename:', file.originalname);
          }
        }
      });
    }
    next();
  };

  // Upload documents directly to a specific folder (protected route)
  app.post("/api/folders/:folderId/upload", isAuthenticated, upload.array('files'), fixHebrewFilenames, async (req: any, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      const folderId = parseInt(req.params.folderId);
      const userId = req.user.claims.sub;
      
      if (!files || files.length === 0) {
        return res.status(400).json({ message: "No files uploaded" });
      }

      if (isNaN(folderId)) {
        return res.status(400).json({ message: "Invalid folder ID" });
      }

      // Verify folder exists and belongs to user
      const folder = await storage.getFolderById(folderId, userId);
      if (!folder) {
        return res.status(404).json({ message: "Folder not found" });
      }

      const results = [];

      for (const file of files) {
        try {
          // Extract basic text for storage (no AI processing)
          const buffer = fs.readFileSync(file.path);
          let extractedText = '';
          
          try {
            extractedText = await extractTextFromPDF(buffer);
          } catch (error) {
            console.log(`Text extraction failed for ${file.originalname}, storing without text`);
            extractedText = '[Text extraction failed - scanned document]';
          }

          // Use original filename as document name (remove .pdf extension)
          const documentName = file.originalname.replace('.pdf', '');

          // Create document directly in the specified folder
          const document = await storage.createDocument({
            filename: file.filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            extractedText,
            category: folder.name, // Use folder name as category
            folderId: folder.id,
            userId
          });

          results.push({
            document,
            folder: {
              id: folder.id,
              name: folder.name,
              color: folder.color
            }
          });

          console.log(`Document ${file.originalname} uploaded directly to folder ${folder.name}`);
        } catch (error) {
          console.error(`Failed to process file ${file.originalname}:`, error);
          // Delete the uploaded file if processing failed
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
          results.push({
            error: `Failed to process ${file.originalname}: ${error}`,
            filename: file.originalname
          });
        }
      }

      res.json({ results });
    } catch (error) {
      console.error("Direct upload failed:", error);
      res.status(500).json({ message: "Upload failed" });
    }
  });

  // Upload and categorize documents (protected route)
  app.post("/api/documents/upload", isAuthenticated, upload.array('files'), fixHebrewFilenames, async (req: any, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      
      if (!files || files.length === 0) {
        return res.status(400).json({ message: "No files uploaded" });
      }

      const results = [];
      const userId = req.user.claims.sub;
      
      // Get categories once at the beginning
      let categories = await storage.getAllCategories(userId);
      if (categories.length === 0) {
        const user = await storage.getUser(userId);
        if (!user?.categoriesInitialized) {
          await storage.initializeDefaultCategories(userId);
          await storage.markCategoriesAsInitialized(userId);
          categories = await storage.getAllCategories(userId);
        }
      }

      for (const file of files) {
        try {
          // Check if OCR is enabled
          const ocrEnabled = req.body.ocrEnabled === 'true';
          
          // Try to extract text from PDF
          const buffer = fs.readFileSync(file.path);
          let extractedText = '';
          let needsOCR = false;
          
          try {
            extractedText = await extractTextFromPDF(buffer);
          } catch (error) {
            console.log(`Regular text extraction failed for ${file.originalname}: ${error}`);
            needsOCR = true;
          }
          
          // Check if we need OCR (either extraction failed or text is minimal)
          let isUnrecognized = false;
          let folder: any;
          let documentName: string;
          let categoryResult: any;

          if (ocrEnabled) {
            if (needsOCR || await OCRService.isScannedPDF(extractedText)) {
              console.log(`Document ${file.originalname} appears to be scanned, using Mistral OCR...`);
              try {
                extractedText = await OCRService.extractTextFromScannedPDF(file.path);
                console.log(`Mistral OCR completed for ${file.originalname}, extracted ${extractedText.length} characters`);
              } catch (ocrError) {
                console.error(`Mistral OCR failed for ${file.originalname}:`, ocrError);
                // If OCR fails, place in unrecognized folder
                isUnrecognized = true;
                extractedText = `[Failed to extract text using Mistral OCR: ${ocrError}]`;
              }
            } else {
              console.log(`Document ${file.originalname} has searchable text, skipping OCR`);
            }
          } else if (needsOCR || !extractedText || extractedText.length === 0) {
            // OCR is disabled but the document needs it - mark as unrecognized
            isUnrecognized = true;
            extractedText = '[Scanned document - OCR was not enabled]';
          }

          if (isUnrecognized) {
            // Place in unrecognized folder
            folder = await storage.getOrCreateUnrecognizedFolder(userId);
            documentName = file.originalname; // Keep original filename for unrecognized documents
            categoryResult = {
              category: "Unrecognized",
              folderName: "Unrecognized",
              folderColor: "#6c757d",
              documentName: file.originalname.replace('.pdf', ''), // Remove extension for display
            };
            console.log(`Document ${file.originalname} placed in unrecognized folder due to processing failure`);
          } else {
            // Get fresh folder list for each file to include any folders created by previous files
            const currentFolders = await storage.getAllFolders(userId);
            // Filter out "Unrecognized" folder from AI consideration - we don't want AI to choose it
            const folderInfo = currentFolders
              .filter(f => f.name !== "Unrecognized")
              .map(f => ({ name: f.name, color: f.color }));
            
            // Categorize document using OpenAI with current folder context and user categories
            const categoryInfo = categories.map(c => ({ name: c.name, color: c.color }));
            try {
              console.log(`Starting AI categorization for ${file.originalname} with ${extractedText.length} characters of extracted text`);
              console.log(`Available folders: ${folderInfo.map(f => f.name).join(', ')}`);
              console.log(`Available categories: ${categoryInfo.map(c => c.name).join(', ')}`);
              
              categoryResult = await categorizeDocument(extractedText, folderInfo, categoryInfo);
              
              console.log(`AI categorization successful for ${file.originalname}:`, {
                category: categoryResult.category,
                folderName: categoryResult.folderName,
                documentName: categoryResult.documentName,
                confidence: categoryResult.confidence
              });
              
              // Find or create folder
              folder = await storage.getFolderByName(categoryResult.folderName, userId);
              if (!folder) {
                console.log(`Creating new folder: ${categoryResult.folderName} with color ${categoryResult.folderColor}`);
                folder = await storage.createFolder({
                  name: categoryResult.folderName,
                  color: categoryResult.folderColor,
                  userId,
                });
              } else {
                console.log(`Using existing folder: ${folder.name}`);
              }

              // Create document name with AI-generated name
              documentName = categoryResult.documentName + '.pdf';
            } catch (aiError) {
              console.error(`AI categorization failed for ${file.originalname}:`, aiError);
              console.error(`Error details:`, {
                message: (aiError as Error).message,
                stack: (aiError as Error).stack,
                extractedTextLength: extractedText.length,
                extractedTextPreview: extractedText.substring(0, 200)
              });
              // If AI categorization fails, also place in unrecognized folder
              folder = await storage.getOrCreateUnrecognizedFolder(userId);
              documentName = file.originalname;
              categoryResult = {
                category: "Unrecognized",
                folderName: "Unrecognized", 
                folderColor: "#6c757d",
                documentName: file.originalname.replace('.pdf', ''),
              };
            }
          }

          // Create document record
          const document = await storage.createDocument({
            filename: file.filename, // Keep the actual stored filename
            originalName: documentName, // Use AI-generated name or original name for display
            folderId: folder.id,
            userId,
            size: file.size,
            mimeType: file.mimetype,
            extractedText,
            category: categoryResult.category,
          });

          results.push({
            document,
            folder,
            categoryResult,
          });

        } catch (error) {
          console.error(`Failed to process file ${file.originalname}:`, error);
          // Clean up the uploaded file if processing failed
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
          results.push({
            error: `Failed to process ${file.originalname}: ${(error as Error).message}`,
            filename: file.originalname,
          });
        }
      }

      res.json({ results });
    } catch (error) {
      console.error("Upload failed:", error);
      res.status(500).json({ message: "Upload failed: " + (error as Error).message });
    }
  });

  // View document (serve PDF for viewing) - protected route
  app.get("/api/documents/:id/view", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocumentById(id, userId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const filePath = path.join(uploadDir, document.filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "File not found on disk" });
      }

      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Disposition', getSafeContentDisposition(document.originalName, 'inline'));
      res.sendFile(filePath);
    } catch (error) {
      console.error("View failed:", error);
      res.status(500).json({ message: "View failed" });
    }
  });

  // Download document - protected route
  app.get("/api/documents/:id/download", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocumentById(id, userId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const filePath = path.join(uploadDir, document.filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "File not found on disk" });
      }

      res.setHeader('Content-Disposition', getSafeContentDisposition(document.originalName, 'attachment'));
      res.setHeader('Content-Type', document.mimeType);
      res.sendFile(filePath);
    } catch (error) {
      console.error("Download failed:", error);
      res.status(500).json({ message: "Download failed" });
    }
  });

  // Delete document - protected route
  app.delete("/api/documents/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocumentById(id, userId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Delete physical file
      const filePath = path.join(uploadDir, document.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      // Delete from database
      const deleted = await storage.deleteDocument(id, userId);
      if (deleted) {
        res.json({ message: "Document deleted successfully" });
      } else {
        res.status(500).json({ message: "Failed to delete document from database" });
      }
    } catch (error) {
      console.error("Delete document failed:", error);
      res.status(500).json({ message: "Delete failed" });
    }
  });

  // Download folder as zip - protected route
  app.get("/api/folders/:id/download", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid folder ID" });
      }

      const folder = await storage.getFolderById(id, userId);
      if (!folder) {
        return res.status(404).json({ message: "Folder not found" });
      }

      const documents = await storage.getDocumentsByFolderId(id, userId);
      if (documents.length === 0) {
        return res.status(400).json({ message: "Folder contains no documents" });
      }

      // Create zip filename with proper encoding
      const zipFilename = `${folder.name}.zip`;
      
      // Set headers for zip download
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', getSafeContentDisposition(zipFilename, 'attachment'));

      // Create archiver instance
      const archive = archiver('zip', {
        zlib: { level: 9 } // Best compression
      });

      // Handle archiver errors
      archive.on('error', (err) => {
        console.error('Archive error:', err);
        if (!res.headersSent) {
          res.status(500).json({ message: "Failed to create zip file" });
        }
      });

      // Pipe archive to response
      archive.pipe(res);

      // Add files to archive
      for (const document of documents) {
        const filePath = path.join(uploadDir, document.filename);
        if (fs.existsSync(filePath)) {
          // Use original document name for the file in the zip
          archive.file(filePath, { name: document.originalName });
        } else {
          console.warn(`File not found on disk: ${filePath}`);
        }
      }

      // Finalize the archive
      await archive.finalize();
    } catch (error) {
      console.error("Download folder failed:", error);
      if (!res.headersSent) {
        res.status(500).json({ message: "Download failed" });
      }
    }
  });

  // Bulk download documents (protected route)
  app.post("/api/documents/bulk-download", isAuthenticated, async (req: any, res) => {
    try {
      const { documentIds } = req.body;
      const userId = req.user.claims.sub;
      
      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        return res.status(400).json({ message: "No document IDs provided" });
      }

      // Verify all documents belong to the user
      const documents = [];
      for (const id of documentIds) {
        const document = await storage.getDocumentById(parseInt(id), userId);
        if (document) {
          documents.push(document);
        }
      }

      if (documents.length === 0) {
        return res.status(404).json({ message: "No valid documents found" });
      }

      // Create zip filename
      const zipFilename = documents.length === 1 
        ? `${documents[0].originalName.replace('.pdf', '')}.zip`
        : `selected-documents-${Date.now()}.zip`;
      
      // Set headers for zip download
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', getSafeContentDisposition(zipFilename, 'attachment'));

      // Create archiver instance
      const archive = archiver('zip', {
        zlib: { level: 9 } // Best compression
      });

      // Handle archiver errors
      archive.on('error', (err) => {
        console.error('Archive error:', err);
        if (!res.headersSent) {
          res.status(500).json({ message: "Failed to create zip file" });
        }
      });

      // Pipe archive to response
      archive.pipe(res);

      // Add files to archive
      for (const document of documents) {
        const filePath = path.join(uploadDir, document.filename);
        if (fs.existsSync(filePath)) {
          // Use original document name for the file in the zip
          archive.file(filePath, { name: document.originalName });
        } else {
          console.warn(`File not found on disk: ${filePath}`);
        }
      }

      // Finalize the archive
      await archive.finalize();
    } catch (error) {
      console.error("Bulk download failed:", error);
      if (!res.headersSent) {
        res.status(500).json({ message: "Bulk download failed" });
      }
    }
  });

  // Bulk delete documents (protected route) - using POST to avoid issues with DELETE + body
  app.post("/api/documents/bulk-delete", isAuthenticated, async (req: any, res) => {
    try {
      const { documentIds } = req.body;
      const userId = req.user.claims.sub;
      
      console.log('Bulk delete request - Raw body:', req.body);
      console.log('Bulk delete request - documentIds:', documentIds, 'type:', typeof documentIds);
      console.log('Bulk delete request - userId:', userId);
      
      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        console.log('Invalid documentIds provided');
        return res.status(400).json({ message: "No document IDs provided" });
      }

      const validDocuments = [];
      const invalidIds = [];
      
      // Verify all documents belong to the user and collect them
      for (const id of documentIds) {
        const numericId = parseInt(id);
        console.log(`Checking document ID: ${id} -> ${numericId}`);
        
        if (isNaN(numericId)) {
          console.log(`Invalid document ID: ${id}`);
          invalidIds.push(id);
          continue;
        }
        
        const document = await storage.getDocumentById(numericId, userId);
        if (document) {
          validDocuments.push(document);
          console.log(`Found valid document: ${document.id} - ${document.originalName}`);
        } else {
          console.log(`Document not found or access denied: ${numericId}`);
          invalidIds.push(id);
        }
      }
      
      if (invalidIds.length > 0) {
        console.log('Invalid or inaccessible document IDs:', invalidIds);
      }

      if (validDocuments.length === 0) {
        return res.status(400).json({ 
          message: invalidIds.length > 0 
            ? `Invalid document IDs: ${invalidIds.join(', ')}`
            : "No valid documents found" 
        });
      }

      let deletedCount = 0;

      // Delete each document (both file and database record)
      for (const document of validDocuments) {
        try {
          // Delete physical file
          const filePath = path.join(uploadDir, document.filename);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }

          // Delete from database
          const deleted = await storage.deleteDocument(document.id, userId);
          if (deleted) {
            deletedCount++;
          }
        } catch (error) {
          console.error(`Failed to delete document ${document.id}:`, error);
          // Continue with other documents even if one fails
        }
      }

      res.json({ 
        message: `Successfully deleted ${deletedCount} of ${validDocuments.length} documents`,
        deletedCount,
        totalRequested: validDocuments.length
      });
    } catch (error) {
      console.error("Bulk delete failed:", error);
      res.status(500).json({ message: "Bulk delete failed" });
    }
  });

  // Delete folder - protected route
  app.delete("/api/folders/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid folder ID" });
      }

      const folder = await storage.getFolderById(id, userId);
      if (!folder) {
        return res.status(404).json({ message: "Folder not found" });
      }

      // Get all documents in the folder to delete physical files
      const documents = await storage.getDocumentsByFolderId(id, userId);
      
      // Delete all physical files
      for (const document of documents) {
        const filePath = path.join(uploadDir, document.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      // Delete folder (this will also delete all documents via CASCADE in storage)
      const deleted = await storage.deleteFolder(id, userId);
      if (deleted) {
        res.json({ message: "Folder and all documents deleted successfully" });
      } else {
        res.status(500).json({ message: "Failed to delete folder from database" });
      }
    } catch (error) {
      console.error("Delete folder failed:", error);
      res.status(500).json({ message: "Delete failed" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
