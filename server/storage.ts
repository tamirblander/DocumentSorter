import { folders, documents, type Folder, type Document, type InsertFolder, type InsertDocument } from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  // Folder operations
  getAllFolders(): Promise<Folder[]>;
  getFolderById(id: number): Promise<Folder | undefined>;
  getFolderByName(name: string): Promise<Folder | undefined>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, updates: Partial<InsertFolder>): Promise<Folder | undefined>;
  deleteFolder(id: number): Promise<boolean>;

  // Document operations
  getDocumentsByFolderId(folderId: number): Promise<Document[]>;
  getDocumentById(id: number): Promise<Document | undefined>;
  createDocument(document: InsertDocument): Promise<Document>;
  deleteDocument(id: number): Promise<boolean>;
  getRecentDocuments(limit?: number): Promise<Document[]>;
  getFolderWithDocumentCount(): Promise<(Folder & { documentCount: number })[]>;
}

export class DatabaseStorage implements IStorage {
  async getAllFolders(): Promise<Folder[]> {
    return await db.select().from(folders).orderBy(desc(folders.updatedAt));
  }

  async getFolderById(id: number): Promise<Folder | undefined> {
    const [folder] = await db.select().from(folders).where(eq(folders.id, id));
    return folder || undefined;
  }

  async getFolderByName(name: string): Promise<Folder | undefined> {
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

  async updateFolder(id: number, updates: Partial<InsertFolder>): Promise<Folder | undefined> {
    const [folder] = await db
      .update(folders)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(folders.id, id))
      .returning();
    return folder || undefined;
  }

  async deleteFolder(id: number): Promise<boolean> {
    // First, delete all documents in the folder
    await db.delete(documents).where(eq(documents.folderId, id));
    
    // Then delete the folder
    const result = await db.delete(folders).where(eq(folders.id, id));
    return result.rowCount > 0;
  }

  async getDocumentsByFolderId(folderId: number): Promise<Document[]> {
    return await db
      .select()
      .from(documents)
      .where(eq(documents.folderId, folderId))
      .orderBy(desc(documents.createdAt));
  }

  async getDocumentById(id: number): Promise<Document | undefined> {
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

  async deleteDocument(id: number): Promise<boolean> {
    const result = await db.delete(documents).where(eq(documents.id, id));
    return result.rowCount > 0;
  }

  async getRecentDocuments(limit: number = 10): Promise<Document[]> {
    return await db
      .select()
      .from(documents)
      .orderBy(desc(documents.createdAt))
      .limit(limit);
  }

  async getFolderWithDocumentCount(): Promise<(Folder & { documentCount: number })[]> {
    const allFolders = await this.getAllFolders();
    const result = [];
    
    for (const folder of allFolders) {
      const folderDocuments = await db
        .select()
        .from(documents)
        .where(eq(documents.folderId, folder.id));
      
      result.push({
        ...folder,
        documentCount: folderDocuments.length,
      });
    }
    
    return result;
  }
}

export const storage = new DatabaseStorage();
