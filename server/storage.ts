import { folders, documents, type Folder, type Document, type InsertFolder, type InsertDocument } from "@shared/schema";

export interface IStorage {
  // Folder operations
  getAllFolders(): Promise<Folder[]>;
  getFolderById(id: number): Promise<Folder | undefined>;
  getFolderByName(name: string): Promise<Folder | undefined>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, updates: Partial<InsertFolder>): Promise<Folder | undefined>;

  // Document operations
  getDocumentsByFolderId(folderId: number): Promise<Document[]>;
  getDocumentById(id: number): Promise<Document | undefined>;
  createDocument(document: InsertDocument): Promise<Document>;
  getRecentDocuments(limit?: number): Promise<Document[]>;
  getFolderWithDocumentCount(): Promise<(Folder & { documentCount: number })[]>;
}

export class MemStorage implements IStorage {
  private folders: Map<number, Folder>;
  private documents: Map<number, Document>;
  private currentFolderId: number;
  private currentDocumentId: number;

  constructor() {
    this.folders = new Map();
    this.documents = new Map();
    this.currentFolderId = 1;
    this.currentDocumentId = 1;
  }

  async getAllFolders(): Promise<Folder[]> {
    return Array.from(this.folders.values());
  }

  async getFolderById(id: number): Promise<Folder | undefined> {
    return this.folders.get(id);
  }

  async getFolderByName(name: string): Promise<Folder | undefined> {
    return Array.from(this.folders.values()).find(folder => folder.name === name);
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    const id = this.currentFolderId++;
    const now = new Date();
    const folder: Folder = {
      ...insertFolder,
      id,
      createdAt: now,
      updatedAt: now,
    };
    this.folders.set(id, folder);
    return folder;
  }

  async updateFolder(id: number, updates: Partial<InsertFolder>): Promise<Folder | undefined> {
    const folder = this.folders.get(id);
    if (!folder) return undefined;

    const updatedFolder: Folder = {
      ...folder,
      ...updates,
      updatedAt: new Date(),
    };
    this.folders.set(id, updatedFolder);
    return updatedFolder;
  }

  async getDocumentsByFolderId(folderId: number): Promise<Document[]> {
    return Array.from(this.documents.values())
      .filter(doc => doc.folderId === folderId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getDocumentById(id: number): Promise<Document | undefined> {
    return this.documents.get(id);
  }

  async createDocument(insertDocument: InsertDocument): Promise<Document> {
    const id = this.currentDocumentId++;
    const document: Document = {
      ...insertDocument,
      id,
      createdAt: new Date(),
    };
    this.documents.set(id, document);
    return document;
  }

  async getRecentDocuments(limit: number = 10): Promise<Document[]> {
    return Array.from(this.documents.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async getFolderWithDocumentCount(): Promise<(Folder & { documentCount: number })[]> {
    const folders = await this.getAllFolders();
    return folders.map(folder => ({
      ...folder,
      documentCount: Array.from(this.documents.values()).filter(doc => doc.folderId === folder.id).length,
    }));
  }
}

export const storage = new MemStorage();
