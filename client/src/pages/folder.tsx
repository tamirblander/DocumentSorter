import { useParams, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { UploadModal } from "@/components/upload-modal";
import { ProcessingModal } from "@/components/processing-modal";
import { ArrowLeft, Plus, FileText, MoreVertical, SortAsc, Filter } from "lucide-react";
import type { Folder, Document } from "@shared/schema";

export default function FolderPage() {
  const { id } = useParams<{ id: string }>();
  const folderId = parseInt(id || "0");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingFile, setProcessingFile] = useState<string>("");

  const { data: folder, isLoading: folderLoading } = useQuery<Folder>({
    queryKey: ["/api/folders", folderId],
  });

  const { data: documents, isLoading: documentsLoading } = useQuery<Document[]>({
    queryKey: ["/api/folders", folderId, "documents"],
  });

  const handleUploadSuccess = () => {
    setIsUploadModalOpen(false);
    setIsProcessing(false);
    setProcessingFile("");
  };

  const handleUploadStart = (filename: string) => {
    setIsUploadModalOpen(false);
    setIsProcessing(true);
    setProcessingFile(filename);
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
                  <h1 className="text-xl font-semibold text-gray-900">{folder.name}</h1>
                  <p className="text-sm text-gray-600">
                    {documents ? `${documents.length} documents` : "Loading..."}
                  </p>
                </div>
              </div>
            </div>
            <Button 
              onClick={() => setIsUploadModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Documents
            </Button>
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
                    className="p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                        <FileText className="w-5 h-5 text-red-600" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900">{document.originalName}</h4>
                        <p className="text-sm text-gray-600">{formatFileSize(document.size)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-900">{formatDate(document.createdAt)}</p>
                        <p className="text-xs text-gray-600">{formatTime(document.createdAt)}</p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="w-4 h-4 text-gray-600" />
                      </Button>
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
      />

      <ProcessingModal
        isOpen={isProcessing}
        filename={processingFile}
        onComplete={handleUploadSuccess}
      />
    </div>
  );
}
