import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Plus, Edit2, Trash2, Check, X } from "lucide-react";
import type { Category } from "@shared/schema";

interface SortingCategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SortingCategoriesModal({ isOpen, onClose }: SortingCategoriesModalProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#1a73e8");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
    enabled: isOpen,
  });

  const createCategoryMutation = useMutation({
    mutationFn: async ({ name, color }: { name: string; color: string }) => {
      const response = await apiRequest('POST', '/api/categories', { name, color });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Category created",
        description: "New category has been added successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      setIsAdding(false);
      setNewName("");
      setNewColor("#1a73e8");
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
        title: "Error",
        description: "Failed to create category.",
        variant: "destructive",
      });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, name, color }: { id: number; name: string; color: string }) => {
      const response = await apiRequest('PUT', `/api/categories/${id}`, { name, color });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Category updated",
        description: "Category has been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      setEditingId(null);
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
        title: "Error",
        description: "Failed to update category.",
        variant: "destructive",
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest('DELETE', `/api/categories/${id}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete category');
      }
      return response.json();
    },
    onMutate: async (categoryId: number) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/categories"] });
      
      // Snapshot the previous value
      const previousCategories = queryClient.getQueryData(["/api/categories"]);
      
      // Optimistically update to remove the category
      queryClient.setQueryData(["/api/categories"], (old: any) => {
        return old?.filter((category: any) => category.id !== categoryId) || [];
      });
      
      // Return a context with the previous value
      return { previousCategories };
    },
    onSuccess: () => {
      toast({
        title: "Category deleted",
        description: "Category has been removed successfully.",
      });
    },
    onError: (error, categoryId, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      queryClient.setQueryData(["/api/categories"], context?.previousCategories);
      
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
        title: "Error",
        description: error.message || "Failed to delete category.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      // Always refetch after error or success to ensure consistency
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
    }
  });

  const startEditing = (category: Category) => {
    setEditingId(category.id);
    setEditName(category.name);
    setEditColor(category.color);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditName("");
    setEditColor("");
  };

  const saveEdit = () => {
    if (editingId && editName.trim()) {
      updateCategoryMutation.mutate({
        id: editingId,
        name: editName.trim(),
        color: editColor,
      });
    }
  };

  const handleCreate = () => {
    if (newName.trim()) {
      createCategoryMutation.mutate({
        name: newName.trim(),
        color: newColor,
      });
    }
  };

  const predefinedColors = [
    "#ea4335", // red
    "#fbbc04", // yellow
    "#34a853", // green
    "#9c27b0", // purple
    "#1a73e8", // blue
    "#ff9800", // orange
    "#607d8b", // blue-gray
    "#795548", // brown
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Sorting Categories</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Manage the categories used to automatically organize your documents. These categories help the AI determine where to place new documents.
          </p>

          {/* Add new category */}
          <div className="border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium">Add New Category</h3>
              {!isAdding && (
                <Button onClick={() => setIsAdding(true)} size="sm">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Category
                </Button>
              )}
            </div>
            
            {isAdding && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="new-name">Name</Label>
                    <Input
                      id="new-name"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g., Personal Documents"
                    />
                  </div>
                  <div>
                    <Label htmlFor="new-color">Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="new-color"
                        type="color"
                        value={newColor}
                        onChange={(e) => setNewColor(e.target.value)}
                        className="w-16 h-10 p-1"
                      />
                      <div className="flex gap-1">
                        {predefinedColors.map((color) => (
                          <button
                            key={color}
                            onClick={() => setNewColor(color)}
                            className="w-8 h-8 rounded border-2 border-gray-300 hover:border-gray-500"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleCreate}
                    disabled={!newName.trim() || createCategoryMutation.isPending}
                    size="sm"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    Create
                  </Button>
                  <Button
                    onClick={() => {
                      setIsAdding(false);
                      setNewName("");
                      setNewColor("#1a73e8");
                    }}
                    variant="outline"
                    size="sm"
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Existing categories */}
          <div className="space-y-2">
            <h3 className="font-medium">Current Categories</h3>
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="border rounded-lg p-3 animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {categories?.map((category) => (
                  <div key={category.id} className="border rounded-lg p-3">
                    {editingId === category.id ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label>Name</Label>
                            <Input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                            />
                          </div>
                          <div>
                            <Label>Color</Label>
                            <div className="flex gap-2">
                              <Input
                                type="color"
                                value={editColor}
                                onChange={(e) => setEditColor(e.target.value)}
                                className="w-16 h-10 p-1"
                              />
                              <div className="flex gap-1">
                                {predefinedColors.map((color) => (
                                  <button
                                    key={color}
                                    onClick={() => setEditColor(color)}
                                    className="w-8 h-8 rounded border-2 border-gray-300 hover:border-gray-500"
                                    style={{ backgroundColor: color }}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={saveEdit}
                            disabled={!editName.trim() || updateCategoryMutation.isPending}
                            size="sm"
                          >
                            <Check className="w-4 h-4 mr-2" />
                            Save
                          </Button>
                          <Button onClick={cancelEditing} variant="outline" size="sm">
                            <X className="w-4 h-4 mr-2" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-4 h-4 rounded"
                            style={{ backgroundColor: category.color }}
                          />
                          <span className="font-medium">{category.name}</span>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => startEditing(category)}
                            variant="ghost"
                            size="sm"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            onClick={() => deleteCategoryMutation.mutate(category.id)}
                            variant="ghost"
                            size="sm"
                            disabled={deleteCategoryMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}