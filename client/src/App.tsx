import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import { UploadProgressIndicator, type UploadProgress } from "@/components/upload-progress-indicator";
import Home from "@/pages/home";
import FolderPage from "@/pages/folder";
import Landing from "@/pages/landing";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const [showProgress, setShowProgress] = useState(false);

  const handleUploadProgress = (uploads: UploadProgress[]) => {
    setUploadProgress(uploads);
    setShowProgress(uploads.length > 0);
  };

  return (
    <>
      <UploadProgressIndicator 
        uploads={uploadProgress} 
        isVisible={showProgress} 
      />
      <Switch>
        {isLoading || !isAuthenticated ? (
          <Route path="/" component={Landing} />
        ) : (
          <>
            <Route path="/">
              <Home onUploadProgress={handleUploadProgress} />
            </Route>
            <Route path="/folder/:id">
              {(params: { id: string }) => (
                <FolderPage 
                  id={params.id} 
                  onUploadProgress={handleUploadProgress} 
                />
              )}
            </Route>
          </>
        )}
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
