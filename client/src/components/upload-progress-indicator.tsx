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

  return (
    <div className={cn(
      "fixed top-20 right-4 z-40 w-80 bg-white rounded-lg shadow-lg border border-gray-200 transition-opacity duration-300",
      show ? "opacity-100" : "opacity-0 pointer-events-none"
    )}>
      <div className="p-3 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
            <h3 className="text-sm font-medium text-gray-900">Processing Documents</h3>
          </div>
          <span className="text-xs text-gray-500">
            {uploads.filter(u => u.status === 'complete').length}/{uploads.length}
          </span>
        </div>
      </div>
      
      <div className="max-h-64 overflow-y-auto">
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
        <div className="p-2 bg-gray-50 rounded-b-lg">
          <p className="text-xs text-center text-gray-600">
            All documents processed
          </p>
        </div>
      )}
    </div>
  );
}