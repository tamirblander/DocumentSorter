import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FolderGrid } from "@/components/folder-grid";
import { RecentActivity } from "@/components/recent-activity";
import { UploadModal } from "@/components/upload-modal";
import { ProcessingModal } from "@/components/processing-modal";
import { Search, Bell, Grid3X3, List, Plus, Home as HomeIcon } from "lucide-react";
import type { Folder } from "@shared/schema";

export default function Home() {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingFile, setProcessingFile] = useState<string>("");

  const { data: folders, isLoading: foldersLoading } = useQuery<(Folder & { documentCount: number })[]>({
    queryKey: ["/api/folders"],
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

  return (
    <div className="min-h-screen bg-gray-50">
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
                  className="pl-10 bg-gray-50 border-gray-300"
                />
              </div>
            </div>

            {/* User Menu */}
            <div className="flex items-center space-x-3">
              <Button variant="ghost" size="icon">
                <Bell className="w-5 h-5 text-gray-600" />
              </Button>
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">U</span>
              </div>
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
            <span className="text-gray-700 font-medium">My Documents</span>
          </div>
        </nav>

        {/* Action Bar */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center space-x-4">
            <h2 className="text-2xl font-semibold text-gray-900">All Folders</h2>
            <span className="text-gray-600 text-sm">
              {folders ? `${folders.length} folders` : "Loading..."}
            </span>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="flex bg-white rounded-lg border border-gray-300 p-1">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Grid3X3 className="w-4 h-4 text-gray-600" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <List className="w-4 h-4 text-gray-600" />
              </Button>
            </div>
            
            <Button 
              onClick={() => setIsUploadModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="w-4 h-4 mr-2" />
              Upload Documents
            </Button>
          </div>
        </div>

        {/* Folder Grid */}
        <FolderGrid folders={folders} isLoading={foldersLoading} />

        {/* Recent Activity */}
        <RecentActivity />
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
