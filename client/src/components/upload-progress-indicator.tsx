import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { FileText, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface UploadProgress {
  filename: string;
  progress: number;
  status: 'uploading' | 'processing' | 'complete' | 'error';
  error?: string;
}

interface UploadProgressIndicatorProps {
  uploads: UploadProgress[];
  isVisible: boolean;
}

export function UploadProgressIndicator({ uploads, isVisible }: UploadProgressIndicatorProps) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (isVisible && uploads.length > 0) {
      setShow(true);
    } else if (!isVisible && uploads.length === 0) {
      // Delay hiding to show completion
      const timer = setTimeout(() => setShow(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, uploads.length]);

  if (!show || uploads.length === 0) return null;

  const hasActiveUploads = uploads.some(u => u.status === 'uploading' || u.status === 'processing');

  return (
    <div className={cn(
      "fixed top-20 right-4 z-40 w-80 bg-white rounded-lg shadow-lg border-2 transition-all duration-300 relative",
      hasActiveUploads ? "border-transparent" : "border-gray-200",
      show ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
    )}>
      {/* Animated moving border when processing */}
      {hasActiveUploads && (
        <>
          <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-cyan-400 to-purple-400 rounded-lg opacity-30 animate-moving-border pointer-events-none" />
          <div className="absolute inset-0 bg-white rounded-lg" />
        </>
      )}
      <div className="p-3 border-b border-gray-100 relative z-10">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-gray-900">Processing Documents</h3>
          <span className="text-xs text-gray-500">
            {uploads.filter(u => u.status === 'complete').length}/{uploads.length}
          </span>
        </div>
      </div>
      
      <div className="max-h-64 overflow-y-auto relative z-10">
        {uploads.map((upload, index) => (
          <div key={index} className="p-3 border-b border-gray-50 last:border-0">
            <div className="flex items-start space-x-2 mb-2">
              <div className="mt-0.5">
                {upload.status === 'complete' ? (
                  <CheckCircle className="w-4 h-4 text-green-500" />
                ) : upload.status === 'error' ? (
                  <XCircle className="w-4 h-4 text-red-500" />
                ) : upload.status === 'processing' ? (
                  <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4 text-gray-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-900 truncate doc-name">
                  {upload.filename}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {upload.status === 'uploading' && 'Uploading...'}
                  {upload.status === 'processing' && 'Organizing...'}
                  {upload.status === 'complete' && 'Complete'}
                  {upload.status === 'error' && (upload.error || 'Failed')}
                </p>
              </div>
            </div>
            
            {(upload.status === 'uploading' || upload.status === 'processing') && (
              <Progress 
                value={upload.progress} 
                className="h-1.5"
              />
            )}
          </div>
        ))}
      </div>
      
      {uploads.every(u => u.status === 'complete' || u.status === 'error') && (
        <div className="p-2 bg-gray-50 rounded-b-lg relative z-10">
          <p className="text-xs text-center text-gray-600">
            All documents processed
          </p>
        </div>
      )}
    </div>
  );
}