import { useState, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Upload, Image as ImageIcon, Loader2, Download, RefreshCw, Wand2, SlidersHorizontal } from 'lucide-react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function App() {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [filters, setFilters] = useState({
    brightness: 100,
    contrast: 100,
    saturation: 100,
  });
  const [activeFilter, setActiveFilter] = useState<'brightness' | 'contrast' | 'saturation'>('brightness');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setOriginalImage(reader.result as string);
      setMimeType(file.type);
      setGeneratedImage(null);
      setError(null);
      setFilters({ brightness: 100, contrast: 100, saturation: 100 });
    };
    reader.readAsDataURL(file);
  };

  const getFilteredImageData = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!originalImage) {
        reject('No image');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%)`;
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL(mimeType || 'image/png'));
        } else {
          reject('Could not get canvas context');
        }
      };
      img.onerror = () => reject('Failed to load image for filtering');
      img.src = originalImage;
    });
  };

  const generateSketch = async () => {
    if (!originalImage || !mimeType) return;

    setIsGenerating(true);
    setError(null);

    try {
      const filteredDataUrl = await getFilteredImageData();
      const base64Data = filteredDataUrl.split(',')[1];
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
            {
              text: 'Convert this image into a highly detailed, realistic black and white pencil sketch. Focus on shading, line work, and texture to make it look like a hand-drawn artwork. Do not add any new objects, just style transfer.',
            },
          ],
        },
      });

      let newImageUrl = null;
      if (response.candidates && response.candidates.length > 0) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            newImageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
            break;
          }
        }
      }

      if (newImageUrl) {
        setGeneratedImage(newImageUrl);
      } else {
        setError('Failed to generate sketch. Please try again.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred during generation.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setOriginalImage(reader.result as string);
      setMimeType(file.type);
      setGeneratedImage(null);
      setError(null);
      setFilters({ brightness: 100, contrast: 100, saturation: 100 });
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const downloadImage = () => {
    if (!generatedImage) return;
    const a = document.createElement('a');
    a.href = generatedImage;
    a.download = 'sketch.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans p-6 md:p-12">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="text-center space-y-4">
          <div className="inline-flex items-center justify-center p-3 bg-stone-200/50 rounded-full mb-2">
            <Wand2 className="w-8 h-8 text-stone-700" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-stone-900">Image to Sketch</h1>
          <p className="text-lg text-stone-500 max-w-2xl mx-auto">
            Upload any photo and instantly transform it into a beautiful, detailed pencil sketch using AI.
          </p>
        </header>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl text-center border border-red-100 max-w-2xl mx-auto">
            {error}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-8">
          {/* Original Image Column */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-stone-700 flex items-center gap-2">
              <ImageIcon className="w-5 h-5" /> Original Photo
            </h2>
            
            {!originalImage ? (
              <div 
                className="aspect-square md:aspect-[4/5] border-2 border-dashed border-stone-300 rounded-2xl bg-white flex flex-col items-center justify-center p-8 text-center hover:bg-stone-100 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
              >
                <Upload className="w-12 h-12 text-stone-400 mb-4" />
                <h3 className="text-lg font-medium text-stone-700 mb-1">Upload an image</h3>
                <p className="text-sm text-stone-500 mb-4">Drag and drop or click to browse</p>
                <button className="px-4 py-2 bg-stone-900 text-white rounded-lg text-sm font-medium hover:bg-stone-800 transition-colors">
                  Select File
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative aspect-square md:aspect-[4/5] rounded-2xl overflow-hidden bg-stone-200 border border-stone-200 group">
                  <img 
                    src={originalImage} 
                    alt="Original" 
                    className="w-full h-full object-cover"
                    style={{ 
                      filter: `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%)` 
                    }}
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-2 px-4 py-2 bg-white text-stone-900 rounded-lg font-medium hover:bg-stone-100 transition-colors"
                    >
                      <RefreshCw className="w-4 h-4" /> Change Image
                    </button>
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      className="hidden" 
                      accept="image/*"
                      onChange={handleImageUpload}
                    />
                  </div>
                </div>
                
                <div className="p-4 bg-white rounded-xl border border-stone-200 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-stone-700">
                    <SlidersHorizontal className="w-4 h-4" />
                    Adjust Image
                  </div>
                  <div className="flex gap-3 items-center">
                    <select 
                      value={activeFilter}
                      onChange={(e) => setActiveFilter(e.target.value as any)}
                      className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                    >
                      <option value="brightness">Brightness</option>
                      <option value="contrast">Contrast</option>
                      <option value="saturation">Saturation</option>
                    </select>
                    <input 
                      type="range" 
                      min="0" 
                      max="200" 
                      value={filters[activeFilter]}
                      onChange={(e) => setFilters(prev => ({ ...prev, [activeFilter]: parseInt(e.target.value) }))}
                      className="flex-1 accent-stone-900"
                    />
                    <span className="text-sm text-stone-500 w-10 text-right">
                      {filters[activeFilter]}%
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Generated Sketch Column */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-stone-700 flex items-center gap-2">
              <Wand2 className="w-5 h-5" /> Pencil Sketch
            </h2>
            
            <div className="aspect-square md:aspect-[4/5] rounded-2xl border border-stone-200 bg-white overflow-hidden relative flex flex-col items-center justify-center">
              {isGenerating ? (
                <div className="flex flex-col items-center text-stone-500">
                  <Loader2 className="w-10 h-10 animate-spin mb-4 text-stone-900" />
                  <p className="font-medium animate-pulse">Drawing your sketch...</p>
                </div>
              ) : generatedImage ? (
                <div className="w-full h-full relative group">
                  <img src={generatedImage} alt="Generated Sketch" className="w-full h-full object-cover" />
                  <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={downloadImage}
                      className="flex items-center gap-2 px-4 py-2 bg-stone-900 text-white rounded-lg font-medium hover:bg-stone-800 shadow-lg transition-colors"
                    >
                      <Download className="w-4 h-4" /> Download
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center p-8 text-stone-400">
                  <ImageIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Your sketch will appear here</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-center pt-4">
          <button
            onClick={generateSketch}
            disabled={!originalImage || isGenerating}
            className={`flex items-center gap-2 px-8 py-4 rounded-xl text-lg font-semibold transition-all ${
              !originalImage || isGenerating 
                ? 'bg-stone-200 text-stone-400 cursor-not-allowed' 
                : 'bg-stone-900 text-white hover:bg-stone-800 hover:shadow-lg hover:-translate-y-0.5'
            }`}
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Wand2 className="w-5 h-5" />
                Generate Sketch
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
