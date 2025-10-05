import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Filter, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface ImageRecord {
  id: string;
  filename: string;
  file_path: string;
  upload_date: string;
  detections: { label: string }[];
}

const History = () => {
  const navigate = useNavigate();
  const [images, setImages] = useState<ImageRecord[]>([]);
  const [filteredImages, setFilteredImages] = useState<ImageRecord[]>([]);
  const [labelFilter, setLabelFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadImages();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [images, labelFilter, dateFrom, dateTo]);

  const loadImages = async () => {
    try {
      const { data: imagesData, error } = await supabase
        .from('images')
        .select(`
          id,
          filename,
          file_path,
          upload_date,
          detections (label)
        `)
        .order('upload_date', { ascending: false });

      if (error) throw error;
      setImages(imagesData || []);
    } catch (error) {
      console.error('Error loading images:', error);
      toast.error("Failed to load images");
    } finally {
      setIsLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...images];

    if (labelFilter !== "all") {
      filtered = filtered.filter(img =>
        img.detections.some(d => d.label === labelFilter)
      );
    }

    if (dateFrom) {
      filtered = filtered.filter(img =>
        new Date(img.upload_date) >= new Date(dateFrom)
      );
    }

    if (dateTo) {
      filtered = filtered.filter(img =>
        new Date(img.upload_date) <= new Date(dateTo)
      );
    }

    setFilteredImages(filtered);
  };

  const handleDelete = async (id: string, filePath: string) => {
    try {
      await supabase.storage.from('images').remove([filePath]);
      await supabase.from('images').delete().eq('id', id);
      toast.success("Image deleted");
      loadImages();
    } catch (error) {
      console.error('Error deleting:', error);
      toast.error("Failed to delete image");
    }
  };

  const getImageUrl = (path: string) => {
    const { data } = supabase.storage.from('images').getPublicUrl(path);
    return data.publicUrl;
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-4xl font-bold text-foreground mb-2">History</h1>
          <p className="text-muted-foreground">View and filter your uploaded images</p>
        </div>

        <Card className="p-6">
          <div className="flex items-center gap-4 mb-6">
            <Filter className="w-5 h-5 text-muted-foreground" />
            <Select value={labelFilter} onValueChange={setLabelFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by label" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Labels</SelectItem>
                <SelectItem value="helmet">Helmet</SelectItem>
                <SelectItem value="vest">Vest</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-muted-foreground" />
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-40"
                placeholder="From"
              />
              <span className="text-muted-foreground">to</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-40"
                placeholder="To"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Loading...</div>
          ) : filteredImages.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No images found
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredImages.map((image) => (
                <Card
                  key={image.id}
                  className="overflow-hidden hover:ring-2 ring-accent transition-all cursor-pointer"
                  onClick={() => navigate(`/result/${image.id}`)}
                >
                  <img
                    src={getImageUrl(image.file_path)}
                    alt={image.filename}
                    className="w-full h-48 object-cover"
                  />
                  <div className="p-4">
                    <p className="font-medium text-foreground truncate mb-2">
                      {image.filename}
                    </p>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        {new Date(image.upload_date).toLocaleDateString()}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(image.id, image.file_path);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default History;