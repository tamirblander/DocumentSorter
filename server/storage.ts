import { 
  folders, 
  documents, 
  users,
  categories,
  type Folder, 
  type Document, 
  type User,
  type Category,
  type InsertFolder, 
  type InsertDocument,
  type InsertCategory,
  type UpsertUser 
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, ilike } from "drizzle-orm";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Folder operations
  getAllFolders(userId?: string): Promise<Folder[]>;
  getFolderById(id: number, userId?: string): Promise<Folder | undefined>;
  getFolderByName(name: string, userId?: string): Promise<Folder | undefined>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, updates: Partial<InsertFolder>, userId?: string): Promise<Folder | undefined>;
  deleteFolder(id: number, userId?: string): Promise<boolean>;

  // Document operations
  getDocumentsByFolderId(folderId: number, userId?: string): Promise<Document[]>;
  getDocumentById(id: number, userId?: string): Promise<Document | undefined>;
  createDocument(document: InsertDocument): Promise<Document>;
  deleteDocument(id: number, userId?: string): Promise<boolean>;
  getRecentDocuments(limit?: number, userId?: string): Promise<Document[]>;
  getFolderWithDocumentCount(userId?: string): Promise<(Folder & { documentCount: number })[]>;

  // Category operations
  getAllCategories(userId: string): Promise<Category[]>;
  createCategory(category: InsertCategory): Promise<Category>;
  updateCategory(id: number, updates: Partial<InsertCategory>, userId: string): Promise<Category | undefined>;
  deleteCategory(id: number, userId: string): Promise<boolean>;
  initializeDefaultCategories(userId: string): Promise<void>;
  markCategoriesAsInitialized(userId: string): Promise<void>;

  // Search operations
  searchDocumentsAndFolders(query: string, userId: string): Promise<{
    folders: Folder[];
    documents: Document[];
  }>;
}

export class DatabaseStorage implements IStorage {
  // User operations (mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getAllFolders(userId?: string): Promise<Folder[]> {
    if (userId) {
      return await db.select().from(folders).where(eq(folders.userId, userId)).orderBy(desc(folders.updatedAt));
    }
    return await db.select().from(folders).orderBy(desc(folders.updatedAt));
  }

  async getFolderById(id: number, userId?: string): Promise<Folder | undefined> {
    if (userId) {
      const [folder] = await db.select().from(folders).where(and(eq(folders.id, id), eq(folders.userId, userId)));
      return folder || undefined;
    }
    const [folder] = await db.select().from(folders).where(eq(folders.id, id));
    return folder || undefined;
  }

  async getFolderByName(name: string, userId?: string): Promise<Folder | undefined> {
    if (userId) {
      const [folder] = await db.select().from(folders).where(and(eq(folders.name, name), eq(folders.userId, userId)));
      return folder || undefined;
    }
    const [folder] = await db.select().from(folders).where(eq(folders.name, name));
    return folder || undefined;
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    const [folder] = await db
      .insert(folders)
      .values(insertFolder)
      .returning();
    return folder;
  }

  async updateFolder(id: number, updates: Partial<InsertFolder>, userId?: string): Promise<Folder | undefined> {
    const whereClause = userId ? and(eq(folders.id, id), eq(folders.userId, userId)) : eq(folders.id, id);
    const [folder] = await db
      .update(folders)
      .set({ ...updates, updatedAt: new Date() })
      .where(whereClause)
      .returning();
    return folder || undefined;
  }

  async deleteFolder(id: number, userId?: string): Promise<boolean> {
    // First, delete all documents in the folder
    const documentsWhereClause = userId ? 
      and(eq(documents.folderId, id), eq(documents.userId, userId)) : 
      eq(documents.folderId, id);
    await db.delete(documents).where(documentsWhereClause);
    
    // Then delete the folder
    const folderWhereClause = userId ? and(eq(folders.id, id), eq(folders.userId, userId)) : eq(folders.id, id);
    const result = await db.delete(folders).where(folderWhereClause);
    return (result.rowCount ?? 0) > 0;
  }

  async getDocumentsByFolderId(folderId: number, userId?: string): Promise<Document[]> {
    if (userId) {
      return await db
        .select()
        .from(documents)
        .where(and(eq(documents.folderId, folderId), eq(documents.userId, userId)))
        .orderBy(desc(documents.createdAt));
    }
    return await db
      .select()
      .from(documents)
      .where(eq(documents.folderId, folderId))
      .orderBy(desc(documents.createdAt));
  }

  async getDocumentById(id: number, userId?: string): Promise<Document | undefined> {
    if (userId) {
      const [document] = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.userId, userId)));
      return document || undefined;
    }
    const [document] = await db.select().from(documents).where(eq(documents.id, id));
    return document || undefined;
  }

  async createDocument(insertDocument: InsertDocument): Promise<Document> {
    const [document] = await db
      .insert(documents)
      .values(insertDocument)
      .returning();
    return document;
  }

  async deleteDocument(id: number, userId?: string): Promise<boolean> {
    const whereClause = userId ? and(eq(documents.id, id), eq(documents.userId, userId)) : eq(documents.id, id);
    const result = await db.delete(documents).where(whereClause);
    return (result.rowCount ?? 0) > 0;
  }

  async getRecentDocuments(limit: number = 10, userId?: string): Promise<Document[]> {
    if (userId) {
      return await db
        .select()
        .from(documents)
        .where(eq(documents.userId, userId))
        .orderBy(desc(documents.createdAt))
        .limit(limit);
    }
    return await db
      .select()
      .from(documents)
      .orderBy(desc(documents.createdAt))
      .limit(limit);
  }

  async getFolderWithDocumentCount(userId?: string): Promise<(Folder & { documentCount: number })[]> {
    const allFolders = await this.getAllFolders(userId);
    const result = [];
    
    for (const folder of allFolders) {
      const whereClause = userId ? 
        and(eq(documents.folderId, folder.id), eq(documents.userId, userId)) :
        eq(documents.folderId, folder.id);
      
      const folderDocuments = await db
        .select()
        .from(documents)
        .where(whereClause);
      
      result.push({
        ...folder,
        documentCount: folderDocuments.length,
      });
    }
    
    return result;
  }

  // Category operations
  async getAllCategories(userId: string): Promise<Category[]> {
    return await db
      .select()
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(categories.name);
  }

  async createCategory(insertCategory: InsertCategory): Promise<Category> {
    const [category] = await db
      .insert(categories)
      .values(insertCategory)
      .returning();
    return category;
  }

  async updateCategory(id: number, updates: Partial<InsertCategory>, userId: string): Promise<Category | undefined> {
    const [category] = await db
      .update(categories)
      .set({ ...updates, updatedAt: new Date() })
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .returning();
    return category || undefined;
  }

  async deleteCategory(id: number, userId: string): Promise<boolean> {
    const result = await db
      .delete(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)));
    return (result.rowCount ?? 0) > 0;
  }

  async initializeDefaultCategories(userId: string): Promise<void> {
    const defaultCategories = [
      { name: "Tax Documents / מסמכי מס", color: "#ea4335" },
      { name: "Insurance / ביטוח", color: "#fbbc04" },
      { name: "Bank/Financial / בנק/פיננסי", color: "#34a853" },
      { name: "Medical / רפואי", color: "#9c27b0" },
      { name: "Legal / משפטי", color: "#1a73e8" },
      { name: "Utilities / חשבונות", color: "#ff9800" },
      { name: "Employment / תעסוקה", color: "#607d8b" },
      { name: "Education / חינוך", color: "#00bcd4" },
      { name: "Other / אחר", color: "#1a73e8" },
    ];

    for (const category of defaultCategories) {
      await this.createCategory({
        ...category,
        userId,
      });
    }
  }

  async markCategoriesAsInitialized(userId: string): Promise<void> {
    await db
      .update(users)
      .set({ categoriesInitialized: true })
      .where(eq(users.id, userId));
  }

  // Get or create the "unrecognized" folder for documents that fail processing
  async getOrCreateUnrecognizedFolder(userId: string): Promise<Folder> {
    let folder = await this.getFolderByName("Unrecognized", userId);
    if (!folder) {
      folder = await this.createFolder({
        name: "Unrecognized",
        color: "#6c757d", // Gray color for unrecognized documents
        userId,
      });
    }
    return folder;
  }

  // Search operations
  async searchDocumentsAndFolders(query: string, userId: string): Promise<{
    folders: Folder[];
    documents: Document[];
  }> {
    const searchPattern = `%${query.toLowerCase()}%`;
    
    // Search folders by name
    const matchingFolders = await db
      .select()
      .from(folders)
      .where(
        and(
          eq(folders.userId, userId),
          ilike(folders.name, searchPattern)
        )
      )
      .orderBy(desc(folders.updatedAt));
    
    // Search documents by filename, originalName, category, and extracted text content
    const matchingDocuments = await db
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.userId, userId),
          or(
            ilike(documents.filename, searchPattern),
            ilike(documents.originalName, searchPattern),
            documents.category ? ilike(documents.category, searchPattern) : undefined,
            documents.extractedText ? ilike(documents.extractedText, searchPattern) : undefined
          )
        )
      )
      .orderBy(desc(documents.createdAt));
    
    return {
      folders: matchingFolders,
      documents: matchingDocuments,
    };
  }
}

export const storage = new DatabaseStorage();
