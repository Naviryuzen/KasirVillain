import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Filter, ChevronDown, Search } from 'lucide-react';
import { extractAllTags } from '@/lib/tags/tag-generator';

interface TagFilterProps {
  products: any[];
  selectedTags: string[];
  onTagsChange: (tags: string[]) => void;
}

export function TagFilter({ products, selectedTags, onTagsChange }: TagFilterProps) {
  const [allTags, setAllTags] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Extract all unique tags from products
  useEffect(() => {
    const tags = extractAllTags(products);
    setAllTags(tags);
  }, [products]);

  // Filter tags based on search term
  const filteredTags = allTags.filter(tag =>
    tag.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Handle tag selection
  const handleTagChange = (tag: string) => {
    if (selectedTags.includes(tag)) {
      onTagsChange(selectedTags.filter(t => t !== tag));
    } else {
      onTagsChange([...selectedTags, tag]);
    }
  };

  // Clear all selected tags
  const handleClearAll = () => {
    onTagsChange([]);
  };

  // Remove a single tag
  const handleRemoveTag = (tag: string) => {
    onTagsChange(selectedTags.filter(t => t !== tag));
  };

  // Get display text for the trigger button
  const getTriggerText = () => {
    if (selectedTags.length === 0) return "Filter by tags";
    if (selectedTags.length === 1) return selectedTags[0];
    return `${selectedTags.length} tags selected`;
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="relative">
        <Button
          variant="outline"
          className="flex items-center gap-2 h-10"
          onClick={() => setIsOpen(!isOpen)}
        >
          <Filter className="h-4 w-4" />
          <span className="truncate">{getTriggerText()}</span>
          <ChevronDown className="h-4 w-4" />
        </Button>
        
        {isOpen && (
          <div className="absolute top-full mt-1 z-10 w-64 bg-white border border-gray-200 rounded-md shadow-lg">
            <div className="p-3 border-b">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-sm">Filter by Tags</h3>
                {selectedTags.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleClearAll}
                    className="h-auto p-1 text-xs"
                  >
                    Clear all
                  </Button>
                )}
              </div>
            </div>
            
            {/* Tag search input */}
            <div className="p-3 border-b">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search tags..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 h-8"
                />
              </div>
            </div>
            
            {allTags.length === 0 ? (
              <div className="p-3 text-center text-sm text-gray-500">
                No tags available
              </div>
            ) : filteredTags.length === 0 ? (
              <div className="p-3 text-center text-sm text-gray-500">
                No tags match "{searchTerm}"
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto p-2">
                <div className="flex flex-wrap gap-2">
                  {filteredTags.map(tag => (
                    <Badge
                      key={tag}
                      variant={selectedTags.includes(tag) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => handleTagChange(tag)}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected tags as removable badges */}
      {selectedTags.length > 0 && (
        <div className="flex items-center gap-1 flex-wrap">
          {selectedTags.slice(0, 3).map(tag => (
            <Badge key={tag} variant="secondary" className="gap-1">
              {tag}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => handleRemoveTag(tag)}
              />
            </Badge>
          ))}
          {selectedTags.length > 3 && (
            <Badge variant="secondary" className="gap-1">
              +{selectedTags.length - 3}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={handleClearAll}
              />
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}