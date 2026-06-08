import { useState, useRef, useEffect } from "react";
import { Camera, X, Loader2, Sparkles, RefreshCw } from "lucide-react";

interface ScannerModalProps {
  onClose: () => void;
  onScanComplete: (data: {
    fullName: string;
    idNumber: string;
    nationality: string;
    type: 'citizen' | 'foreigner';
  }) => void;
}

export default function ScannerModal({ onClose, onScanComplete }: ScannerModalProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Initialize Camera
  useEffect(() => {
    async function startCamera() {
      try {
        setError(null);
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        setStream(mediaStream);
        setPermissionGranted(true);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err: any) {
        console.error("Camera access failed", err);
        setError("تعذر الوصول إلى الكاميرا. يرجى التأكد من منح الإذن لاستخدام الكاميرا والمحاولة مجدداً.");
      }
    }
    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const captureAndScan = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    setLoading(true);
    setError(null);

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");

      if (context) {
        // Set canvas to video size
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        // Draw image from video
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Convert canvas image to Base64
        const base64Image = canvas.toDataURL("image/jpeg", 0.85);

        // Call our server OCR endpoint
        const response = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: base64Image })
        });

        if (!response.ok) {
          throw new Error("فشل الخادم في معالجة طلب الصورة");
        }

        const data = await response.json();
        
        if (data && data.fullName && data.idNumber) {
          onScanComplete({
            fullName: data.fullName,
            idNumber: data.idNumber,
            nationality: data.nationality || "سوري",
            type: data.type || "citizen"
          });
          onClose();
        } else {
          throw new Error("لم يتمكن الذكاء الاصطناعي من استخراج البيانات بوضوح. يرجى تصوير الوثيقة بزاوية مباشرة وإضاءة أفضل.");
        }
      }
    } catch (err: any) {
      console.error("OCR scan error:", err);
      setError(err.message || "حدث خطأ غير متوقع أثناء معالجة الصورة بالذكاء الاصطناعي.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl relative flex flex-col max-h-[90vh]">
        
        {/* Header (Arabic UI) */}
        <div className="p-4 bg-slate-950 border-b border-slate-850 flex items-center justify-between text-right" dir="rtl">
          <div className="flex items-center gap-2">
            <div className="bg-emerald-500/15 text-emerald-400 p-2 rounded-lg">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-sans font-bold text-slate-100 text-lg">المسح الضوئي الذكي بالذكاء الاصطناعي</h3>
              <p className="text-slate-400 text-xs">قم بتوجيه بطاقة الهوية أو جواز السفر لملء الحقول تلقائياً</p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="text-slate-400 hover:text-slate-100 p-2 hover:bg-slate-850 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col p-6 items-center justify-center relative min-h-[300px]">
          {error && (
            <div className="absolute top-4 inset-x-4 bg-red-500/10 border border-red-500/20 text-red-200 text-sm p-3 rounded-lg text-center dir-rtl mb-4 z-10" dir="rtl">
              {error}
            </div>
          )}

          {!permissionGranted && !error && (
            <div className="flex flex-col items-center justify-center gap-3 text-slate-400 text-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
              <p className="font-sans text-sm">جاري طلب إذن تشغيل الكاميرا...</p>
            </div>
          )}

          {/* Camera Feed */}
          {permissionGranted && (
            <div className="w-full relative aspect-video rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex shadow-inner">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                className="w-full h-full object-cover"
              />
              
              {/* Overlay guides (Futuristic scanner HUD) */}
              <div className="absolute inset-x-8 inset-y-6 md:inset-x-12 md:inset-y-8 border-2 border-dashed border-emerald-400/40 rounded-lg pointer-events-none flex flex-col justify-between p-4">
                <div className="flex justify-between">
                  <div className="w-4 h-4 border-t-2 border-l-2 border-emerald-400"></div>
                  <div className="w-4 h-4 border-t-2 border-r-2 border-emerald-400"></div>
                </div>
                {/* Horizontal scanner light animation */}
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.5)]"></div>
                <div className="flex justify-between">
                  <div className="w-4 h-4 border-b-2 border-l-2 border-emerald-400"></div>
                  <div className="w-4 h-4 border-b-2 border-r-2 border-emerald-400"></div>
                </div>
              </div>

              {loading && (
                <div className="absolute inset-0 bg-slate-950/80 flex flex-col gap-4 items-center justify-center text-slate-100">
                  <RefreshCw className="w-10 h-10 animate-spin text-emerald-400" />
                  <div className="text-center" dir="rtl">
                    <p className="font-sans font-semibold text-emerald-400 text-base">جاري إرسال الصورة ومعالجتها بواسطة Gemini 3.5...</p>
                    <p className="text-slate-400 text-xs mt-1">يتم استخراج الهوية، الاسم، والجنسية بدقة قصوى</p>
                  </div>
                </div>
              )}
            </div>
          )}
          
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Action Controls */}
        <div className="p-4 bg-slate-950 border-t border-slate-850 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-800 text-slate-400 hover:text-slate-100 font-sans font-medium text-sm transition-all"
          >
            إلغاء
          </button>
          
          {permissionGranted && (
            <button
              type="button"
              disabled={loading}
              onClick={captureAndScan}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-sans font-semibold text-sm shadow-lg shadow-emerald-950/20 hover:from-emerald-400 hover:to-teal-500 transition-all flex items-center gap-2"
            >
              <Camera className="w-4 h-4" />
              التقاط الصورة والتحليل
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
