import React, { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, X, AlertTriangle, Video } from "lucide-react";

interface CameraScannerProps {
  onCapture: (imageBase64: string) => void;
  onClose: () => void;
  isProcessing: boolean;
}

export default function CameraScanner({ onCapture, onClose, isProcessing }: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);

  // Initialize camera and list devices
  useEffect(() => {
    async function initCamera() {
      try {
        // Request permissions first
        const initialStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        
        // List devices after permission granted
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = allDevices.filter((device) => device.kind === "videoinput");
        setDevices(videoDevices);

        if (videoDevices.length > 0) {
          // Default to back camera or first device
          const backCam = videoDevices.find(
            (d) => d.label.toLowerCase().includes("back") || d.label.toLowerCase().includes("environment")
          );
          const defaultDevice = backCam ? backCam.deviceId : videoDevices[0].deviceId;
          setSelectedDeviceId(defaultDevice);
          await startStream(defaultDevice);
        } else {
          setPermissionError("Tidak menemukan perangkat kamera.");
        }
        
        // Cleanup initial stream
        initialStream.getTracks().forEach((track) => track.stop());
      } catch (err: any) {
        console.error("Error accessing camera:", err);
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          setPermissionError(
            "Izin kamera ditolak. Harap izinkan akses kamera di pengaturan browser Anda untuk memindai lembar jawab."
          );
        } else {
          setPermissionError("Gagal mengakses kamera: " + (err.message || "Kesalahan tidak diketahui"));
        }
      }
    }

    initCamera();

    return () => {
      stopStream();
    };
  }, []);

  // Stop camera stream
  const stopStream = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setIsCameraActive(false);
  };

  // Start stream for specific device ID
  const startStream = async (deviceId: string) => {
    stopStream();
    try {
      const constraints = {
        video: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: deviceId ? undefined : "environment",
        },
      };

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(newStream);
      setIsCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }
    } catch (err: any) {
      console.error("Gagal memulai kamera stream:", err);
      // Fallback to simpler constraints
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        setStream(fallbackStream);
        setIsCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
        }
      } catch (fallbackErr) {
        setPermissionError("Gagal mengaktifkan kamera dengan resolusi tinggi.");
      }
    }
  };

  // Switch device
  const handleDeviceChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const deviceId = e.target.value;
    setSelectedDeviceId(deviceId);
    await startStream(deviceId);
  };

  // Capture frame and send to base64
  const captureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      // Set canvas size to match actual video source resolution (for high quality OCR)
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Draw horizontal mirror if using front camera (optional, but standard layout is direct)
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Extract image as base64 JPEG with high quality
      const base64Data = canvas.toDataURL("image/jpeg", 0.9);
      onCapture(base64Data);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-950 text-white">
      {/* Top Header Controls */}
      <div className="flex items-center justify-between p-4 bg-slate-900/80 border-b border-slate-800 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-emerald-500 animate-pulse" />
          <h2 className="text-sm font-semibold tracking-wide">Pindai Lembar Jawab (LJK)</h2>
        </div>

        <div className="flex items-center gap-3">
          {devices.length > 1 && (
            <div className="flex items-center gap-1.5 bg-slate-800/80 px-2 py-1 rounded-md border border-slate-700 max-w-[180px] md:max-w-none">
              <RefreshCw className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedDeviceId}
                onChange={handleDeviceChange}
                className="bg-transparent border-0 text-xs font-medium text-slate-200 outline-hidden cursor-pointer"
                id="select-camera-device"
              >
                {devices.map((device) => (
                  <option key={device.deviceId} value={device.deviceId} className="bg-slate-900 text-white">
                    {device.label || `Kamera ${devices.indexOf(device) + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            id="btn-close-camera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main View Area */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-slate-950">
        {permissionError ? (
          <div className="max-w-md mx-auto p-6 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-950 border border-red-800 flex items-center justify-center text-red-500">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <p className="text-sm text-slate-300 leading-relaxed font-mono">{permissionError}</p>
            <button
              onClick={() => startStream(selectedDeviceId)}
              className="mt-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 py-2 rounded-lg transition-all"
            >
              Coba Hubungkan Kembali
            </button>
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center">
            {/* Video Feed */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover md:object-contain"
              onLoadedMetadata={() => setIsCameraActive(true)}
            />

            {/* Scanning Guidance HUD Overlay */}
            {isCameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-between pointer-events-none p-6">
                <div className="text-center bg-slate-950/70 border border-slate-800 px-4 py-1.5 rounded-full text-xs font-medium tracking-wide text-emerald-400 backdrop-blur-xs mt-2 font-mono">
                  Posisikan LJK di dalam kotak panduan
                </div>

                {/* Grid Guide Bounding Box */}
                <div className="relative w-[80vw] h-[60vh] max-w-[420px] max-h-[560px] border-2 border-emerald-500/40 rounded-lg flex flex-col justify-between p-4 shadow-[0_0_100px_rgba(0,0,0,0.85)]">
                  {/* Corners decorative guides */}
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-emerald-500 rounded-tl"></div>
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-emerald-500 rounded-tr"></div>
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-emerald-500 rounded-bl"></div>
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-emerald-500 rounded-br"></div>

                  {/* Red/emerald alignment helpers matching LJK template */}
                  <div className="flex justify-between">
                    <div className="w-4 h-4 border border-red-500/60 bg-red-500/20 rounded animate-pulse"></div>
                    <div className="w-4 h-4 border border-red-500/60 bg-red-500/20 rounded animate-pulse"></div>
                  </div>
                  
                  {/* Subtle scanline animation */}
                  <div className="w-full h-0.5 bg-emerald-400/80 shadow-[0_0_8px_#34d399] rounded animate-[bounce_3s_infinite]"></div>

                  <div className="flex justify-between">
                    <div className="w-4 h-4 border border-red-500/60 bg-red-500/20 rounded animate-pulse"></div>
                    <div className="w-4 h-4 border border-red-500/60 bg-red-500/20 rounded animate-pulse"></div>
                  </div>
                </div>

                <div className="text-center text-[10px] text-slate-400 font-mono mb-2 bg-slate-950/60 px-3 py-1 rounded">
                  Pegang HP stabil & pastikan cahaya terang bebas bayangan
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hidden processing canvas */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Bottom Control Actions */}
      <div className="p-6 bg-slate-900 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
          <Video className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Status: <strong className="text-emerald-400">{isCameraActive ? "Kamera Aktif" : "Menghubungkan..."}</strong></span>
        </div>

        <button
          onClick={captureFrame}
          disabled={!isCameraActive || isProcessing}
          className="w-full sm:w-auto flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white px-8 py-4 rounded-full font-bold shadow-lg shadow-emerald-950/30 transition-all disabled:shadow-none hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          id="btn-trigger-capture"
        >
          {isProcessing ? (
            <>
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span>Memproses LJK dengan AI...</span>
            </>
          ) : (
            <>
              <Camera className="w-5 h-5" />
              <span>Ambil & Koreksi Otomatis</span>
            </>
          )}
        </button>

        <div className="hidden sm:block text-xs text-slate-500 font-mono">
          Koreksi LJK v1.0
        </div>
      </div>
    </div>
  );
}
