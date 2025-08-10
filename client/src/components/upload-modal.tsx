import { useState, useCallback, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { CloudUpload, X, FileText, RefreshCw, Scan } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadStart: (filename: string) => void;
  onUploadSuccess: () => void;
  ocrEnabled: boolean;
  onUploadProgress?: (uploads: import("@/components/upload-progress-indicator").UploadProgress[]) => void;
  folderId?: number; // Optional folder ID for direct upload
}

export function UploadModal({ isOpen, onClose, onUploadStart, onUploadSuccess, ocrEnabled, onUploadProgress, folderId }: UploadModalProps) {
  const [dragActive, setDragActive] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<Array<{ name: string; progress: number; status: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('files', file);
      });
      
      // Choose endpoint based on whether we're uploading to a specific folder
      let endpoint = '/api/documents/upload';
      if (folderId) {
        endpoint = `/api/folders/${folderId}/upload`;
      } else {
        formData.append('ocrEnabled', ocrEnabled.toString());
      }

      const response = await apiRequest('POST', endpoint, formData);
      return response.json();
    },
    onSuccess: (data) => {
      const hasErrors = data.results.some((result: any) => result.error);
      
      if (hasErrors) {
        const errorMessages = data.results
          .filter((result: any) => result.error)
          .map((result: any) => result.error)
          .join(', ');
        
        toast({
          title: "Upload partially failed",
          description: errorMessages,
          variant: "destructive",
        });
      } else {
        const action = folderId ? "uploaded directly to folder" : "uploaded and categorized";
        toast({
          title: "Upload successful",
          description: `${data.results.length} documents ${action} successfully.`,
        });
      }

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/folders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
      if (folderId) {
        queryClient.invalidateQueries({ queryKey: ["/api/folders", folderId] });
        queryClient.invalidateQueries({ queryKey: [`/api/folders/${folderId}/documents`] });
      }
      
      setUploadingFiles([]);
      onUploadSuccess();
    },
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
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
      
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
      setUploadingFiles([]);
    }
  });

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const pdfFiles = Array.from(files).filter(file => file.type === 'application/pdf');
      if (pdfFiles.length > 0) {
        processFiles(pdfFiles);
      } else {
        toast({
          title: "Invalid file type",
          description: "Only PDF files are supported.",
          variant: "destructive",
        });
      }
    }
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFiles(Array.from(files));
    }
  }, []);

  const processFiles = useCallback((files: File[]) => {
    // Initialize upload progress
    const fileProgresses = files.map(file => ({
      name: file.name,
      progress: 0,
      status: "Preparing..."
    }));
    setUploadingFiles(fileProgresses);

    // Report progress to parent
    if (onUploadProgress) {
      const progressData = files.map(file => ({
        filename: file.name,
        progress: 0,
        status: 'uploading' as const
      }));
      onUploadProgress(progressData);
    }

    // Start upload for first file to show processing
    if (files.length > 0) {
      onUploadStart(files[0].name);
    }

    // Simulate progress updates
    const progressInterval = setInterval(() => {
      setUploadingFiles(prev => {
        const updated = prev.map(file => ({
          ...file,
          progress: Math.min(file.progress + Math.random() * 20, 90),
          status: file.progress < 20 ? "Uploading..." : 
                  file.progress < 40 ? (folderId ? "Extracting text..." : (ocrEnabled ? "Processing with OCR..." : "Extracting text...")) : 
                  file.progress < 70 ? (folderId ? "Storing document..." : "Analyzing with AI...") : 
                  (folderId ? "Finalizing..." : "Organizing document...")
        }));
        
        // Report progress to parent
        if (onUploadProgress) {
          const progressData = updated.map(file => ({
            filename: file.name,
            progress: file.progress,
            status: file.progress < 90 ? 'processing' as const : 'complete' as const
          }));
          onUploadProgress(progressData);
        }
        
        return updated;
      });
    }, 500);

    // Create FileList-like object for mutation
    const fileList = {
      ...files,
      length: files.length,
      item: (index: number) => files[index] || null,
      [Symbol.iterator]: function* () {
        for (let i = 0; i < files.length; i++) {
          yield files[i];
        }
      }
    } as FileList;

    uploadMutation.mutate(fileList, {
      onSettled: () => {
        clearInterval(progressInterval);
        // Mark all as complete
        if (onUploadProgress) {
          const progressData = files.map(file => ({
            filename: file.name,
            progress: 100,
            status: 'complete' as const
          }));
          onUploadProgress(progressData);
          // Clear progress after a delay
          setTimeout(() => {
            onUploadProgress([]);
          }, 3000);
        }
      }
    });
  }, [uploadMutation, onUploadStart, ocrEnabled, onUploadProgress]);

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  const handleClose = () => {
    if (!uploadMutation.isPending) {
      setUploadingFiles([]);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {folderId ? "Add Documents to Folder" : "Upload Documents"}
          </DialogTitle>
        </DialogHeader>

        {uploadingFiles.length > 0 ? (
          <div className="space-y-4">
            {uploadingFiles.map((file, index) => (
              <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                  <FileText className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{file.name}</p>
                  <Progress value={file.progress} className="w-full h-2 mt-1" />
                  <p className="text-xs text-gray-600 mt-1">{file.status}</p>
                </div>
                <div className="animate-spin">
                  <RefreshCw className="w-4 h-4 text-gray-400" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-all duration-200 cursor-pointer ${
              dragActive 
                ? "border-blue-600 bg-blue-50" 
                : "border-gray-300 hover:border-blue-600 hover:bg-blue-50"
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={handleBrowseClick}
          >
            <div className="flex flex-col items-center space-y-4">
              <div className="w-16 h-16 bg-blue-600 bg-opacity-10 rounded-full flex items-center justify-center">
                <CloudUpload className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <p className="text-lg font-medium text-gray-900 mb-1">Drop your PDFs here</p>
                <p className="text-sm text-gray-600">or click to browse files</p>
                {folderId && (
                  <p className="text-xs text-gray-500 mt-2">
                    Files will be added directly to this folder without AI processing
                  </p>
                )}
              </div>
              <p className="text-xs text-gray-500">Supports: PDF files up to 10MB</p>
              
              {/* OCR Status Display - only show for regular uploads */}
              {ocrEnabled && !folderId && (
                <div className="flex items-center space-x-2 pt-4 border-t border-gray-200">
                  <Scan className="w-4 h-4 text-green-600" />
                  <p className="text-sm text-green-700 font-medium">
                    OCR enabled for scanned documents
                  </p>
                </div>
              )}
            </div>
            
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
          </div>
        )}

        <div className="flex justify-end space-x-3 pt-4">
          <Button 
            variant="outline" 
            onClick={handleClose}
            disabled={uploadMutation.isPending}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleBrowseClick}
            disabled={uploadMutation.isPending || uploadingFiles.length > 0}
            className="bg-blue-600 hover:bg-blue-700"
          >
            Upload Files
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
