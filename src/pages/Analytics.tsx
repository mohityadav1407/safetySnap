import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Stats {
  totalImages: number;
  totalDetections: number;
  helmetCount: number;
  vestCount: number;
  avgConfidence: number;
  dailyUploads: { date: string; count: number }[];
}

const Analytics = () => {
  const [stats, setStats] = useState<Stats>({
    totalImages: 0,
    totalDetections: 0,
    helmetCount: 0,
    vestCount: 0,
    avgConfidence: 0,
    dailyUploads: []
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      const { data: images, error: imagesError } = await supabase
        .from('images')
        .select('upload_date');

      if (imagesError) throw imagesError;

      const { data: detections, error: detectionsError } = await supabase
        .from('detections')
        .select('label, confidence');

      if (detectionsError) throw detectionsError;

      const helmetCount = detections?.filter(d => d.label === 'helmet').length || 0;
      const vestCount = detections?.filter(d => d.label === 'vest').length || 0;
      const avgConfidence = detections?.length
        ? detections.reduce((sum, d) => sum + Number(d.confidence), 0) / detections.length
        : 0;

      // Group by date
      const dateMap = new Map<string, number>();
      images?.forEach(img => {
        const date = new Date(img.upload_date).toLocaleDateString();
        dateMap.set(date, (dateMap.get(date) || 0) + 1);
      });

      const dailyUploads = Array.from(dateMap.entries())
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .slice(-7);

      setStats({
        totalImages: images?.length || 0,
        totalDetections: detections?.length || 0,
        helmetCount,
        vestCount,
        avgConfidence,
        dailyUploads
      });
    } catch (error) {
      console.error('Error loading analytics:', error);
      toast.error("Failed to load analytics");
    } finally {
      setIsLoading(false);
    }
  };

  const labelData = [
    { name: 'Helmet', value: stats.helmetCount, color: '#10b981' },
    { name: 'Vest', value: stats.vestCount, color: '#f59e0b' }
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading analytics...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-4xl font-bold text-foreground mb-2">Analytics</h1>
          <p className="text-muted-foreground">Overview of PPE detection statistics</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-6">
            <p className="text-sm text-muted-foreground mb-2">Total Images</p>
            <p className="text-3xl font-bold text-foreground">{stats.totalImages}</p>
          </Card>
          <Card className="p-6">
            <p className="text-sm text-muted-foreground mb-2">Total Detections</p>
            <p className="text-3xl font-bold text-foreground">{stats.totalDetections}</p>
          </Card>
          <Card className="p-6">
            <p className="text-sm text-muted-foreground mb-2">Avg Confidence</p>
            <p className="text-3xl font-bold text-foreground">
              {(stats.avgConfidence * 100).toFixed(1)}%
            </p>
          </Card>
          <Card className="p-6">
            <p className="text-sm text-muted-foreground mb-2">Detection Rate</p>
            <p className="text-3xl font-bold text-foreground">
              {stats.totalImages > 0
                ? (stats.totalDetections / stats.totalImages).toFixed(1)
                : '0'}
            </p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h2 className="text-xl font-bold text-foreground mb-4">Detection Distribution</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={labelData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {labelData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-6">
            <h2 className="text-xl font-bold text-foreground mb-4">Daily Uploads (Last 7 Days)</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={stats.dailyUploads}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                <YAxis stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '0.5rem'
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--accent))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Analytics;