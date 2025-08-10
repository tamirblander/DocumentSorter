import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Folder as FolderIcon, FileText, Clock, FolderDown } from "lucide-react";
import type { Folder } from "@shared/schema";
import type { ViewMode } from "@/hooks/useViewMode";

interface FolderGridProps {
  folders: (Folder & { documentCount: number })[] | undefined;
  isLoading: boolean;
  viewMode?: ViewMode;
}

const handleDownloadFolder = (folderId: number, event: React.MouseEvent) => {
  event.preventDefault();
  event.stopPropagation();
  window.location.href = `/api/folders/${folderId}/download`;
};

export function FolderGrid({ folders, isLoading, viewMode = 'grid' }: FolderGridProps) {
  const formatLastModified = (date: Date | string) => {
    const d = new Date(date);
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return "Updated today";
    if (diffInDays === 1) return "Updated 1 day ago";
    if (diffInDays < 7) return `Updated ${diffInDays} days ago`;
    if (diffInDays < 30) return `Updated ${Math.floor(diffInDays / 7)} weeks ago`;
    return `Updated ${Math.floor(diffInDays / 30)} months ago`;
  };

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString("en-US", { 
      month: "short", 
      day: "numeric", 
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  };

  if (isLoading) {
    if (viewMode === 'list') {
      return (
        <div className="bg-white rounded-lg border border-gray-200 mb-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center p-4 border-b border-gray-100 last:border-b-0">
              <Skeleton className="w-10 h-10 mr-4 rounded" />
              <div className="flex-1">
                <Skeleton className="h-4 w-32 mb-1" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </div>
      );
    }
    
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 mb-8">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex flex-col items-center text-center">
              <Skeleton className="w-12 h-12 mb-3 rounded" />
              <Skeleton className="h-4 w-24 mb-1" />
              <Skeleton className="h-3 w-16 mb-1" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!folders || folders.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-12 text-center mb-8">
        <FolderIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">No folders yet</h3>
        <p className="text-gray-600">Upload some documents to automatically create organized folders.</p>
      </div>
    );
  }

  // List View
  if (viewMode === 'list') {
    return (
      <div className="bg-white rounded-lg border border-gray-200 mb-8 overflow-hidden">
        <div className="divide-y divide-gray-100">
          {folders.map((folder) => (
            <Link key={folder.id} href={`/folder/${folder.id}`}>
              <div className="flex items-center p-4 hover:bg-gray-50 transition-colors cursor-pointer">
                <div className="w-8 h-8 mr-3 flex items-center justify-center flex-shrink-0">
                  <FolderIcon 
                    className="w-6 h-6" 
                    style={{ color: folder.color }}
                    fill={folder.color}
                  />
                </div>
                
                <div className="flex-1 min-w-0 mr-4">
                  <h3 className="font-medium text-gray-900 doc-name truncate text-sm" style={{ unicodeBidi: 'plaintext' }}>
                    {folder.name}
                  </h3>
                </div>
                
                <div className="flex items-center text-xs text-gray-600 mr-4 flex-shrink-0 min-w-[80px]">
                  <FileText className="w-3 h-3 mr-1" />
                  <span>{folder.documentCount} {folder.documentCount === 1 ? 'file' : 'files'}</span>
                </div>
                
                <div className="flex items-center text-xs text-gray-600 mr-4 flex-shrink-0 min-w-[120px]">
                  <Clock className="w-3 h-3 mr-1" />
                  <span>{formatLastModified(folder.updatedAt)}</span>
                </div>
                
                <div className="text-right text-xs text-gray-500 flex-shrink-0 min-w-[130px]">
                  {formatDate(folder.updatedAt)}
                </div>
                
                <div className="flex items-center space-x-2 flex-shrink-0 ml-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(e) => handleDownloadFolder(folder.id, e)}
                    title="Download folder as ZIP"
                  >
                    <FolderDown className="w-4 h-4 text-gray-600" />
                  </Button>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  // Grid View (default)
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 mb-8">
      {folders.map((folder) => (
        <Link key={folder.id} href={`/folder/${folder.id}`}>
          <div className="group cursor-pointer">
            <div className="bg-white rounded-lg p-4 hover:shadow-lg transition-all duration-200 border border-gray-200 hover:border-gray-300">
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 mb-3 flex items-center justify-center">
                  <FolderIcon 
                    className="w-10 h-10" 
                    style={{ color: folder.color }}
                    fill={folder.color}
                  />
                </div>
                <h3 className="font-medium text-gray-900 text-sm mb-1 doc-name">{folder.name}</h3>
                <p className="text-gray-600 text-xs">
                  {folder.documentCount} {folder.documentCount === 1 ? 'file' : 'files'}
                </p>
                <p className="text-gray-500 text-xs mt-1">
                  {formatLastModified(folder.updatedAt)}
                </p>
              </div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
