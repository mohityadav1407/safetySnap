-- Create storage bucket for uploaded images
INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO NOTHING;

-- Create images table
CREATE TABLE IF NOT EXISTS public.images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  upload_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  detections_hash TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create detections table
CREATE TABLE IF NOT EXISTS public.detections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_id UUID NOT NULL REFERENCES public.images(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  bbox_x DECIMAL(5,4) NOT NULL CHECK (bbox_x >= 0 AND bbox_x <= 1),
  bbox_y DECIMAL(5,4) NOT NULL CHECK (bbox_y >= 0 AND bbox_y <= 1),
  bbox_width DECIMAL(5,4) NOT NULL CHECK (bbox_width >= 0 AND bbox_width <= 1),
  bbox_height DECIMAL(5,4) NOT NULL CHECK (bbox_height >= 0 AND bbox_height <= 1),
  confidence DECIMAL(4,3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_detections_image_id ON public.detections(image_id);
CREATE INDEX IF NOT EXISTS idx_detections_label ON public.detections(label);
CREATE INDEX IF NOT EXISTS idx_images_upload_date ON public.images(upload_date);

-- Enable RLS
ALTER TABLE public.images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detections ENABLE ROW LEVEL SECURITY;

-- Public read policies (no authentication required for this app)
CREATE POLICY "Images are publicly readable"
  ON public.images FOR SELECT
  USING (true);

CREATE POLICY "Images are publicly insertable"
  ON public.images FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Images are publicly deletable"
  ON public.images FOR DELETE
  USING (true);

CREATE POLICY "Detections are publicly readable"
  ON public.detections FOR SELECT
  USING (true);

CREATE POLICY "Detections are publicly insertable"
  ON public.detections FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Detections are publicly deletable"
  ON public.detections FOR DELETE
  USING (true);

-- Storage policies
CREATE POLICY "Images are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'images');

CREATE POLICY "Anyone can upload images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'images');

CREATE POLICY "Anyone can delete images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'images');