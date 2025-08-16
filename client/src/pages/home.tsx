import { useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { FolderGrid } from "@/components/folder-grid";
import { RecentActivity } from "@/components/recent-activity";
import { SearchResults } from "@/components/search-results";
import { UploadModal } from "@/components/upload-modal";
import { ProcessingModal } from "@/components/processing-modal";
import { SortingCategoriesModal } from "@/components/sorting-categories-modal";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useAuth } from "@/hooks/useAuth";
import { useOcrState } from "@/hooks/useOcrState";
import { useViewMode } from "@/hooks/useViewMode";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Search, Bell, Grid3X3, List, Plus, Home as HomeIcon, LogOut, User, Settings, Scan, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Folder, Document } from "@shared/schema";

interface HomeProps {
  onUploadProgress?: (uploads: import("@/components/upload-progress-indicator").UploadProgress[]) => void;
}

export default function Home({ onUploadProgress }: HomeProps) {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingFile, setProcessingFile] = useState<string>("");
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false);
  const [ocrEnabled, setOcrEnabled] = useOcrState();
  const [viewMode, setViewMode] = useViewMode();
  const [isUploading, setIsUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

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

  const { data: folders, isLoading: foldersLoading, error: foldersError } = useQuery<(Folder & { documentCount: number })[]>({
    queryKey: ["/api/folders"],
    enabled: isAuthenticated && !debouncedSearchQuery, // Only run if authenticated and not searching
  });

  // Search query
  const { data: searchResults, isLoading: searchLoading } = useQuery<{
    folders: (Folder & { documentCount?: number })[];
    documents: (Document & { folderName: string; folderColor: string })[];
  }>({
    queryKey: ["/api/search", debouncedSearchQuery],
    queryFn: async () => {
      const response = await fetch(`/api/search?q=${encodeURIComponent(debouncedSearchQuery)}`);
      if (!response.ok) throw new Error("Search failed");
      return response.json();
    },
    enabled: isAuthenticated && debouncedSearchQuery.length > 0,
  });

  // Handle unauthorized folder errors
  useEffect(() => {
    if (foldersError && isUnauthorizedError(foldersError as Error)) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [foldersError, toast]);

  const handleUploadSuccess = () => {
    setIsUploadModalOpen(false);
    setIsProcessing(false);
    setProcessingFile("");
  };

  const handleUploadStart = (filename: string) => {
    setIsUploadModalOpen(false);
    setIsUploading(true);
    // Don't show the processing modal anymore
    // setIsProcessing(true);
    // setProcessingFile(filename);
  };

  const handleUploadComplete = () => {
    setIsUploading(false);
    // setIsProcessing(false);
    setProcessingFile("");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Global Loading Progress Bar */}
      <ProgressBar isVisible={isUploading} />
      
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <span className="text-white text-sm font-bold">DS</span>
                </div>
                <h1 className="text-xl font-semibold text-gray-900">DocuSort</h1>
              </div>
            </div>
            
            {/* Search Bar */}
            <div className="flex-1 max-w-2xl mx-8">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-4 h-4" />
                <Input
                  type="text"
                  placeholder="Search documents and folders"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-10 bg-gray-50 border-gray-300"
                />
                {searchQuery && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6"
                    onClick={() => setSearchQuery("")}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* User Menu */}
            <div className="flex items-center space-x-3">
              <Button variant="ghost" size="icon">
                <Bell className="w-5 h-5 text-gray-600" />
              </Button>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                    {user?.profileImageUrl ? (
                      <img 
                        src={user.profileImageUrl} 
                        alt="Profile" 
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                        <User className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <div className="flex items-center justify-start gap-2 p-2">
                    <div className="flex flex-col space-y-1 leading-none">
                      {user?.email && (
                        <p className="text-sm font-medium leading-none">{user.email}</p>
                      )}
                      {(user?.firstName || user?.lastName) && (
                        <p className="text-xs leading-none text-muted-foreground">
                          {user.firstName} {user.lastName}
                        </p>
                      )}
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => window.location.href = '/api/logout'}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="mb-6">
          <div className="flex items-center space-x-2 text-sm">
            <HomeIcon className="w-5 h-5 text-gray-600" />
            <span className="text-gray-700 font-medium">
              {debouncedSearchQuery ? `Search Results for "${debouncedSearchQuery}"` : "My Documents"}
            </span>
          </div>
        </nav>

        {/* Action Bar */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center space-x-4">
            {debouncedSearchQuery ? (
              <>
                <h2 className="text-2xl font-semibold text-gray-900">Search Results</h2>
                <span className="text-gray-600 text-sm">
                  {searchResults ? 
                    `${searchResults.folders.length} folders, ${searchResults.documents.length} documents` : 
                    "Searching..."}
                </span>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-semibold text-gray-900">All Folders</h2>
                <span className="text-gray-600 text-sm">
                  {folders ? `${folders.length} folders` : "Loading..."}
                </span>
              </>
            )}
          </div>
          
          <div className="flex items-center space-x-3">
            <Button
              onClick={() => setIsCategoriesModalOpen(true)}
              variant="outline"
              className="text-gray-700"
            >
              <Settings className="w-4 h-4 mr-2" />
              Sorting Categories
            </Button>
            
            <div className="flex bg-white rounded-lg border border-gray-300 p-1">
              <Button 
                variant={viewMode === 'grid' ? 'default' : 'ghost'} 
                size="icon" 
                className={`h-8 w-8 ${viewMode === 'grid' ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                onClick={() => setViewMode('grid')}
                title="Grid view"
              >
                <Grid3X3 className={`w-4 h-4 ${viewMode === 'grid' ? 'text-white' : 'text-gray-600'}`} />
              </Button>
              <Button 
                variant={viewMode === 'list' ? 'default' : 'ghost'} 
                size="icon" 
                className={`h-8 w-8 ${viewMode === 'list' ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                onClick={() => setViewMode('list')}
                title="List view"
              >
                <List className={`w-4 h-4 ${viewMode === 'list' ? 'text-white' : 'text-gray-600'}`} />
              </Button>
            </div>

            {/* OCR Toggle */}
            <div className="flex items-center space-x-2 bg-white rounded-lg border border-gray-300 px-3 py-2" title="When enabled, OCR will be used for all uploaded documents">
              <Scan className="w-4 h-4 text-gray-600" />
              <Label htmlFor="main-ocr-toggle" className="text-sm font-medium text-gray-700">
                OCR
              </Label>
              <Switch
                id="main-ocr-toggle"
                checked={ocrEnabled}
                onCheckedChange={setOcrEnabled}
                size="sm"
              />
            </div>
            
            <Button 
              onClick={() => setIsUploadModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
              disabled={isUploading}
            >
              <Plus className="w-4 h-4 mr-2" />
              Upload Documents
            </Button>
          </div>
        </div>

        {/* Search Results or Folder Grid */}
        {debouncedSearchQuery ? (
          <SearchResults
            folders={searchResults?.folders || []}
            documents={searchResults?.documents || []}
            isLoading={searchLoading}
            searchQuery={debouncedSearchQuery}
          />
        ) : (
          <>
            {/* Folder Grid */}
            <FolderGrid folders={folders} isLoading={foldersLoading} viewMode={viewMode} />

            {/* Recent Activity */}
            <RecentActivity />
          </>
        )}
      </main>

      {/* Modals */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadStart={handleUploadStart}
        onUploadSuccess={handleUploadComplete}
        ocrEnabled={ocrEnabled}
        onUploadProgress={onUploadProgress}
      />

      {/* Processing modal disabled - using floating progress indicator instead */}
      {/* <ProcessingModal
        isOpen={isProcessing}
        filename={processingFile}
        onComplete={handleUploadComplete}
      /> */}

      <SortingCategoriesModal
        isOpen={isCategoriesModalOpen}
        onClose={() => setIsCategoriesModalOpen(false)}
      />
    </div>
  );
}
