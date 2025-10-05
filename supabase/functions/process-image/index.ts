import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { fileName, filePath } = await req.json();
    console.log('Processing image:', fileName);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Simulate PPE detection (in production, call actual ML model)
    const mockDetections = generateMockDetections();
    
    // Generate detection hash
    const detectionsHash = await generateHash(mockDetections);

    // Insert image record
    const { data: imageData, error: imageError } = await supabase
      .from('images')
      .insert({
        filename: fileName,
        file_path: filePath,
        detections_hash: detectionsHash
      })
      .select()
      .single();

    if (imageError) {
      console.error('Image insert error:', imageError);
      throw imageError;
    }

    // Insert detections
    const detectionsToInsert = mockDetections.map(d => ({
      image_id: imageData.id,
      ...d
    }));

    const { error: detectionsError } = await supabase
      .from('detections')
      .insert(detectionsToInsert);

    if (detectionsError) {
      console.error('Detections insert error:', detectionsError);
      throw detectionsError;
    }

    console.log('Image processed successfully:', imageData.id);

    return new Response(
      JSON.stringify({ 
        imageId: imageData.id,
        detectionsCount: mockDetections.length,
        detectionsHash
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in process-image function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});

function generateMockDetections() {
  // Generate 1-3 random detections
  const numDetections = Math.floor(Math.random() * 3) + 1;
  const labels = ['helmet', 'vest'];
  const detections = [];

  for (let i = 0; i < numDetections; i++) {
    detections.push({
      label: labels[Math.floor(Math.random() * labels.length)],
      bbox_x: parseFloat((Math.random() * 0.6).toFixed(4)),
      bbox_y: parseFloat((Math.random() * 0.6).toFixed(4)),
      bbox_width: parseFloat((Math.random() * 0.3 + 0.1).toFixed(4)),
      bbox_height: parseFloat((Math.random() * 0.3 + 0.1).toFixed(4)),
      confidence: parseFloat((Math.random() * 0.3 + 0.7).toFixed(3))
    });
  }

  return detections;
}

async function generateHash(detections: any[]) {
  const data = JSON.stringify(detections);
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}