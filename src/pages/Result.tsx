import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Download } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Detection {
  label: string;
  bbox_x: number;
  bbox_y: number;
  bbox_width: number;
  bbox_height: number;
  confidence: number;
}

interface ImageData {
  id: string;
  filename: string;
  file_path: string;
  upload_date: string;
  detections_hash: string;
}

const Result = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [image, setImage] = useState<ImageData | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (id) loadImageData(id);
  }, [id]);

  useEffect(() => {
    if (image && detections.length > 0 && imageRef.current?.complete) {
      drawBoundingBoxes();
    }
  }, [image, detections]);

  const loadImageData = async (imageId: string) => {
    try {
      const { data: imageData, error: imageError } = await supabase
        .from('images')
        .select('*')
        .eq('id', imageId)
        .single();

      if (imageError) throw imageError;

      const { data: detectionsData, error: detectionsError } = await supabase
        .from('detections')
        .select('*')
        .eq('image_id', imageId);

      if (detectionsError) throw detectionsError;

      setImage(imageData);
      setDetections(detectionsData || []);
    } catch (error) {
      console.error('Error loading image data:', error);
      toast.error("Failed to load image data");
    } finally {
      setIsLoading(false);
    }
  };

  const drawBoundingBoxes = () => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    ctx.drawImage(img, 0, 0);

    detections.forEach((det) => {
      const x = det.bbox_x * canvas.width;
      const y = det.bbox_y * canvas.height;
      const w = det.bbox_width * canvas.width;
      const h = det.bbox_height * canvas.height;

      ctx.strokeStyle = det.label === 'helmet' ? '#10b981' : '#f59e0b';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = det.label === 'helmet' ? '#10b981' : '#f59e0b';
      ctx.fillRect(x, y - 30, 150, 30);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`${det.label} ${(det.confidence * 100).toFixed(0)}%`, x + 5, y - 8);
    });
  };

  const downloadJSON = () => {
    const data = {
      image_id: image?.id,
      filename: image?.filename,
      upload_date: image?.upload_date,
      detections_hash: image?.detections_hash,
      detections: detections.map(d => ({
        label: d.label,
        bbox: [d.bbox_x, d.bbox_y, d.bbox_width, d.bbox_height],
        confidence: d.confidence
      }))
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${image?.filename}_detections.json`;
    a.click();
  };

  const getImageUrl = (path: string) => {
    const { data } = supabase.storage.from('images').getPublicUrl(path);
    return data.publicUrl;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!image) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Image not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate('/history')}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-4xl font-bold text-foreground">{image.filename}</h1>
              <p className="text-muted-foreground">
                Uploaded {new Date(image.upload_date).toLocaleString()}
              </p>
            </div>
          </div>
          <Button onClick={downloadJSON}>
            <Download className="w-4 h-4 mr-2" />
            Download JSON
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6">
            <div className="relative">
              <img
                ref={imageRef}
                src={getImageUrl(image.file_path)}
                alt={image.filename}
                className="hidden"
                onLoad={drawBoundingBoxes}
                crossOrigin="anonymous"
              />
              <canvas ref={canvasRef} className="w-full rounded-lg" />
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-2xl font-bold text-foreground">Detections</h2>
            <div className="space-y-3">
              {detections.map((det, idx) => (
                <Card key={idx} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant={det.label === 'helmet' ? 'default' : 'secondary'}>
                      {det.label}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {(det.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>X: {det.bbox_x.toFixed(4)}</p>
                    <p>Y: {det.bbox_y.toFixed(4)}</p>
                    <p>Width: {det.bbox_width.toFixed(4)}</p>
                    <p>Height: {det.bbox_height.toFixed(4)}</p>
                  </div>
                </Card>
              ))}
              {detections.length === 0 && (
                <p className="text-muted-foreground text-center py-8">
                  No detections found
                </p>
              )}
            </div>
            <div className="pt-4 border-t border-border">
              <p className="text-xs text-muted-foreground">
                Hash: {image.detections_hash}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Result;