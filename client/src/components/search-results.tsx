import { Link } from "wouter";
import { Folder, FileText, FolderOpen } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { Folder as FolderType, Document } from "@shared/schema";

interface SearchResultsProps {
  folders: (FolderType & { documentCount?: number })[];
  documents: (Document & { folderName: string; folderColor: string })[];
  isLoading: boolean;
  searchQuery: string;
}

export function SearchResults({ folders, documents, isLoading, searchQuery }: SearchResultsProps) {
  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Searching...</span>
        </div>
      </div>
    );
  }

  const hasResults = folders.length > 0 || documents.length > 0;

  if (!hasResults) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <FileText className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No results found</h3>
          <p className="text-gray-600">
            No documents or folders match "{searchQuery}"
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Folders Section */}
      {folders.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center mb-4">
            <FolderOpen className="w-5 h-5 text-gray-600 mr-2" />
            <h3 className="text-lg font-medium text-gray-900">Folders</h3>
            <span className="ml-2 text-sm text-gray-500">({folders.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {folders.map((folder) => (
              <Link href={`/folder/${folder.id}`} key={folder.id}>
                <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer border-gray-200">
                  <div className="flex items-start">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: folder.color + '20' }}
                    >
                      <Folder className="w-5 h-5" style={{ color: folder.color }} />
                    </div>
                    <div className="ml-3 flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {folder.name}
                      </h4>
                      {folder.documentCount !== undefined && (
                        <p className="text-xs text-gray-500 mt-1">
                          {folder.documentCount} document{folder.documentCount !== 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Documents Section */}
      {documents.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center mb-4">
            <FileText className="w-5 h-5 text-gray-600 mr-2" />
            <h3 className="text-lg font-medium text-gray-900">Documents</h3>
            <span className="ml-2 text-sm text-gray-500">({documents.length})</span>
          </div>
          <div className="space-y-3">
            {documents.map((doc) => (
              <Card 
                key={doc.id} 
                className="p-4 hover:shadow-md transition-shadow border-gray-200"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center flex-1 min-w-0">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: doc.folderColor + '20' }}
                    >
                      <FileText className="w-5 h-5" style={{ color: doc.folderColor }} />
                    </div>
                    <div className="ml-3 flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {doc.originalName}
                      </h4>
                      <div className="flex items-center mt-1">
                        <Link href={`/folder/${doc.folderId}`} className="inline-flex items-center">
                          <Folder className="w-3 h-3 mr-1" style={{ color: doc.folderColor }} />
                          <span className="text-xs text-gray-600 hover:text-gray-900">
                            {doc.folderName}
                          </span>
                        </Link>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 ml-4">
                    <a
                      href={`/api/documents/${doc.id}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                    >
                      View
                    </a>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}