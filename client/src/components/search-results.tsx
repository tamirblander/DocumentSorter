import { Link } from "wouter";
import { Folder, FileText, FolderOpen, Eye, Trash2, Download, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useState } from "react";
import type { Folder as FolderType, Document } from "@shared/schema";

interface SearchResultsProps {
  folders: (FolderType & { documentCount?: number })[];
  documents: (Document & { folderName: string; folderColor: string })[];
  isLoading: boolean;
  searchQuery: string;
}

export function SearchResults({ folders, documents, isLoading, searchQuery }: SearchResultsProps) {
  const [selectedDocuments, setSelectedDocuments] = useState<Set<number>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const toggleDocumentSelection = (docId: number) => {
    setSelectedDocuments(prev => {
      const newSelection = new Set(prev);
      if (newSelection.has(docId)) {
        newSelection.delete(docId);
      } else {
        newSelection.add(docId);
      }
      return newSelection;
    });
  };

  const selectAllDocuments = () => {
    setSelectedDocuments(new Set(documents.map(doc => doc.id)));
  };

  const clearSelection = () => {
    setSelectedDocuments(new Set());
  };

  const handleBulkDownload = async () => {
    if (selectedDocuments.size === 0) return;

    try {
      const selectedIds = Array.from(selectedDocuments);
      const response = await fetch('/api/documents/bulk-download', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ documentIds: selectedIds }),
      });

      if (!response.ok) {
        throw new Error('Failed to download documents');
      }

      // Get filename from response headers
      const contentDisposition = response.headers.get('content-disposition');
      let filename = 'selected-documents.zip';
      if (contentDisposition) {
        const matches = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (matches && matches[1]) {
          filename = matches[1].replace(/['"]/g, '');
        }
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Download started",
        description: `Downloading ${selectedDocuments.size} document${selectedDocuments.size === 1 ? '' : 's'} as ZIP file.`,
      });

      clearSelection();
    } catch (error) {
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download documents",
        variant: "destructive",
      });
    }
  };

  // Delete documents mutation with optimistic updates
  const deleteDocumentsMutation = useMutation({
    mutationFn: async (documentIds: number[]) => {
      console.log('Frontend sending delete request for IDs:', documentIds);
      const response = await apiRequest('DELETE', '/api/documents/bulk-delete', {
        documentIds,
      });
      return response.json();
    },
    onMutate: async (documentIds: number[]) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/search", searchQuery] });
      
      // Snapshot the previous value
      const previousSearchResults = queryClient.getQueryData(["/api/search", searchQuery]);
      
      // Optimistically update to remove the documents
      queryClient.setQueryData(["/api/search", searchQuery], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          documents: old.documents?.filter((doc: Document) => !documentIds.includes(doc.id)) || []
        };
      });
      
      // Return a context with the previous value
      return { previousSearchResults };
    },
    onSuccess: (data) => {
      toast({
        title: "Documents deleted",
        description: `Successfully deleted ${data.deletedCount} document${data.deletedCount === 1 ? '' : 's'}.`,
      });
      clearSelection();
    },
    onError: (error, documentIds, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      queryClient.setQueryData(["/api/search", searchQuery], context?.previousSearchResults);
      
      toast({
        title: "Delete failed",
        description: error.message,
        variant: "destructive",
      });
    },
    onSettled: () => {
      // Always refetch after error or success to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["/api/search", searchQuery] });
      queryClient.invalidateQueries({ queryKey: ["/api/folders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
    }
  });

  const handleBulkDelete = () => {
    if (selectedDocuments.size === 0) return;
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    const selectedIds = Array.from(selectedDocuments);
    deleteDocumentsMutation.mutate(selectedIds);
    setDeleteDialogOpen(false);
  };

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
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <FileText className="w-5 h-5 text-gray-600 mr-2" />
              <h3 className="text-lg font-medium text-gray-900">Documents</h3>
              <span className="ml-2 text-sm text-gray-500">({documents.length})</span>
            </div>
            
            {/* Bulk Actions - only show when documents are selected */}
            {selectedDocuments.size > 0 && (
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">
                  {selectedDocuments.size} selected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkDownload}
                  className="h-8"
                >
                  <Download className="w-4 h-4 mr-1" />
                  Download ZIP
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkDelete}
                  className="h-8 text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Delete
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSelection}
                  className="h-8"
                >
                  Clear
                </Button>
              </div>
            )}

            {/* Select All/None when no documents are selected */}
            {selectedDocuments.size === 0 && documents.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={selectAllDocuments}
                className="h-8 text-gray-600 hover:text-gray-900"
              >
                <Check className="w-4 h-4 mr-1" />
                Select All
              </Button>
            )}
          </div>
          
          <div className="space-y-3">
            {documents.map((doc) => (
              <Card 
                key={doc.id} 
                className={`p-4 hover:shadow-md transition-all border-gray-200 ${
                  selectedDocuments.has(doc.id) 
                    ? 'border-blue-200 bg-blue-50' 
                    : 'hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center flex-1 min-w-0">
                    {/* Checkbox for selection */}
                    <Checkbox
                      checked={selectedDocuments.has(doc.id)}
                      onCheckedChange={() => toggleDocumentSelection(doc.id)}
                      className="mr-3 flex-shrink-0"
                    />
                    
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: doc.folderColor + '20' }}
                    >
                      <FileText className="w-5 h-5" style={{ color: doc.folderColor }} />
                    </div>
                    <div className="ml-3 flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 truncate doc-name" style={{ unicodeBidi: 'plaintext' }}>
                        {doc.originalName}
                      </h4>
                      <div className="flex items-center mt-1">
                        <Link href={`/folder/${doc.folderId}`} className="inline-flex items-center">
                          <Folder className="w-3 h-3 mr-1" style={{ color: doc.folderColor }} />
                          <span className="text-xs text-gray-600 hover:text-gray-900 doc-name" style={{ unicodeBidi: 'plaintext' }}>
                            {doc.folderName}
                          </span>
                        </Link>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center ml-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                      className="h-8 w-8 p-0"
                    >
                      <a
                        href={`/api/documents/${doc.id}/view`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View document"
                      >
                        <Eye className="w-4 h-4" />
                      </a>
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Selected Documents?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedDocuments.size} document{selectedDocuments.size === 1 ? '' : 's'}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}