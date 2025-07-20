import { 
  folders, 
  documents, 
  users,
  type Folder, 
  type Document, 
  type User,
  type InsertFolder, 
  type InsertDocument,
  type UpsertUser 
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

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
    return result.rowCount > 0;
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
    return result.rowCount > 0;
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
}

export const storage = new DatabaseStorage();
