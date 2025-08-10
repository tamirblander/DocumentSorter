import { useParams, Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { UploadModal } from "@/components/upload-modal";
import { ProcessingModal } from "@/components/processing-modal";
import { useAuth } from "@/hooks/useAuth";
import { useOcrState } from "@/hooks/useOcrState";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator 
} from "@/components/ui/dropdown-menu";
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
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, FileText, MoreVertical, SortAsc, Filter, Eye, Download, Trash2, FileSearch, FolderDown } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Folder, Document } from "@shared/schema";

interface FolderPageProps {
  id?: string;
  onUploadProgress?: (uploads: import("@/components/upload-progress-indicator").UploadProgress[]) => void;
}

export default function FolderPage({ id: propId, onUploadProgress }: FolderPageProps) {
  const { id: paramsId } = useParams<{ id: string }>();
  const id = propId || paramsId;
  const folderId = parseInt(id || "0");
  const [, setLocation] = useLocation();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingFile, setProcessingFile] = useState<string>("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ type: 'document' | 'folder', id: number, name: string } | null>(null);
  const [ocrEnabled, setOcrEnabled] = useOcrState();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading } = useAuth();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: folder, isLoading: folderLoading, error: folderError } = useQuery<Folder>({
    queryKey: ["/api/folders", folderId],
    enabled: isAuthenticated && !!folderId,
  });

  const { data: documents, isLoading: documentsLoading, error: documentsError } = useQuery<Document[]>({
    queryKey: ["/api/folders", folderId, "documents"],
    enabled: isAuthenticated && !!folderId,
  });

  // Handle unauthorized errors
  useEffect(() => {
    if ((folderError && isUnauthorizedError(folderError as Error)) ||
        (documentsError && isUnauthorizedError(documentsError as Error))) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [folderError, documentsError, toast]);

  const deleteDocumentMutation = useMutation({
    mutationFn: async (documentId: number) => {
      const response = await apiRequest('DELETE', `/api/documents/${documentId}`);
      return response.json();
    },
    onMutate: async (documentId: number) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/folders", folderId, "documents"] });
      
      // Snapshot the previous value
      const previousDocuments = queryClient.getQueryData(["/api/folders", folderId, "documents"]);
      
      // Optimistically update to remove the document
      queryClient.setQueryData(["/api/folders", folderId, "documents"], (old: any) => {
        return old?.filter((doc: any) => doc.id !== documentId) || [];
      });
      
      // Return a context with the previous value
      return { previousDocuments };
    },
    onSuccess: () => {
      toast({
        title: "Document deleted",
        description: "The document has been successfully deleted.",
      });
      // Refresh all related queries to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["/api/folders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
    },
    onError: (error, documentId, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      queryClient.setQueryData(["/api/folders", folderId, "documents"], context?.previousDocuments);
      
      toast({
        title: "Delete failed",
        description: error.message,
        variant: "destructive",
      });
    },
    onSettled: () => {
      // Always refetch after error or success to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["/api/folders", folderId, "documents"] });
    }
  });

  const deleteFolderMutation = useMutation({
    mutationFn: async (folderId: number) => {
      const response = await apiRequest('DELETE', `/api/folders/${folderId}`);
      return response.json();
    },
    onMutate: async (folderId: number) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/folders"] });
      
      // Snapshot the previous value
      const previousFolders = queryClient.getQueryData(["/api/folders"]);
      
      // Optimistically update to remove the folder
      queryClient.setQueryData(["/api/folders"], (old: any) => {
        return old?.filter((folder: any) => folder.id !== folderId) || [];
      });
      
      // Return a context with the previous value
      return { previousFolders };
    },
    onSuccess: () => {
      toast({
        title: "Folder deleted",
        description: "The folder and all its documents have been successfully deleted.",
      });
      // Navigate back to home after successful deletion
      setLocation('/');
    },
    onError: (error, folderId, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      queryClient.setQueryData(["/api/folders"], context?.previousFolders);
      
      toast({
        title: "Delete failed",
        description: error.message,
        variant: "destructive",
      });
    },
    onSettled: () => {
      // Always refetch after error or success to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["/api/folders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
    }
  });

  const handleUploadSuccess = () => {
    setIsUploadModalOpen(false);
    // setIsProcessing(false);
    // setProcessingFile("");
  };

  const handleUploadStart = (filename: string) => {
    setIsUploadModalOpen(false);
    // Don't show the processing modal anymore
    // setIsProcessing(true);
    // setProcessingFile(filename);
  };

  const handleViewDocument = (documentId: number) => {
    window.open(`/api/documents/${documentId}/view`, '_blank');
  };

  const handleDownloadDocument = (documentId: number) => {
    window.location.href = `/api/documents/${documentId}/download`;
  };

  const handleDownloadFolder = () => {
    window.location.href = `/api/folders/${folderId}/download`;
  };

  const handleDeleteClick = (type: 'document' | 'folder', id: number, name: string) => {
    setItemToDelete({ type, id, name });
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) return;
    
    if (itemToDelete.type === 'document') {
      deleteDocumentMutation.mutate(itemToDelete.id);
    } else {
      deleteFolderMutation.mutate(itemToDelete.id);
    }
    
    setDeleteDialogOpen(false);
    setItemToDelete(null);
  };

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString("en-US", { 
      month: "short", 
      day: "numeric", 
      year: "numeric" 
    });
  };

  const formatTime = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleTimeString("en-US", { 
      hour: "numeric", 
      minute: "2-digit", 
      hour12: true 
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  if (folderLoading || documentsLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading folder...</p>
        </div>
      </div>
    );
  }

  if (!folder) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Folder Not Found</h1>
          <p className="text-gray-600 mb-4">The folder you're looking for doesn't exist.</p>
          <Link href="/">
            <Button>Back to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <Button variant="ghost" size="icon" className="hover:bg-gray-100">
                  <ArrowLeft className="w-5 h-5 text-gray-600" />
                </Button>
              </Link>
              <div className="flex items-center space-x-3">
                <div 
                  className="w-8 h-8 rounded flex items-center justify-center"
                  style={{ backgroundColor: folder.color }}
                >
                  <span className="text-white text-sm font-bold">📁</span>
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-gray-900 doc-name">{folder.name}</h1>
                  <p className="text-sm text-gray-600">
                    {documents ? `${documents.length} documents` : "Loading..."}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <Switch
                  id="ocr-mode"
                  checked={ocrEnabled}
                  onCheckedChange={setOcrEnabled}
                  className="data-[state=checked]:bg-blue-600"
                />
                <Label htmlFor="ocr-mode" className="text-sm text-gray-700 flex items-center gap-1 cursor-pointer">
                  <FileSearch className="w-4 h-4" />
                  OCR Mode
                </Label>
              </div>
              
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleDownloadFolder}
                className="text-gray-700"
                title="Download entire folder as ZIP"
              >
                <FolderDown className="w-4 h-4 mr-2" />
                Download Folder
              </Button>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem 
                    onClick={() => handleDeleteClick('folder', folder.id, folder.name)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Folder
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              
              <Button 
                onClick={() => setIsUploadModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Documents
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Documents List */}
      <main className="flex-1 overflow-auto bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="bg-white rounded-lg border border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-gray-900">Documents</h3>
                <div className="flex items-center space-x-2">
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <SortAsc className="w-4 h-4 text-gray-600" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <Filter className="w-4 h-4 text-gray-600" />
                  </Button>
                </div>
              </div>
            </div>
            
            {documents && documents.length > 0 ? (
              <div className="divide-y divide-gray-200">
                {documents.map((document) => (
                  <div 
                    key={document.id} 
                    className="p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                        <FileText className="w-5 h-5 text-red-600" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900 doc-name">{document.originalName}</h4>
                        <p className="text-sm text-gray-600">{formatFileSize(document.size)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-900">{formatDate(document.createdAt)}</p>
                        <p className="text-xs text-gray-600">{formatTime(document.createdAt)}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8"
                          onClick={() => handleViewDocument(document.id)}
                          title="View PDF"
                        >
                          <Eye className="w-4 h-4 text-gray-600" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8"
                          onClick={() => handleDownloadDocument(document.id)}
                          title="Download"
                        >
                          <Download className="w-4 h-4 text-gray-600" />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="w-4 h-4 text-gray-600" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem 
                              onClick={() => handleDeleteClick('document', document.id, document.originalName)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete Document
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No documents yet</h3>
                <p className="text-gray-600 mb-4">Upload some documents to get started.</p>
                <Button 
                  onClick={() => setIsUploadModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Upload Documents
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Modals */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadStart={handleUploadStart}
        onUploadSuccess={handleUploadSuccess}
        ocrEnabled={ocrEnabled}
        onUploadProgress={onUploadProgress}
      />

      {/* Processing modal disabled - using floating progress indicator instead */}
      {/* <ProcessingModal
        isOpen={isProcessing}
        filename={processingFile}
        onComplete={handleUploadSuccess}
      /> */}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {itemToDelete?.type === 'folder' ? 'Folder' : 'Document'}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {itemToDelete?.type === 'folder' 
                ? `Are you sure you want to delete "${itemToDelete.name}" and all its documents? This action cannot be undone.`
                : `Are you sure you want to delete "${itemToDelete?.name}"? This action cannot be undone.`
              }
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
