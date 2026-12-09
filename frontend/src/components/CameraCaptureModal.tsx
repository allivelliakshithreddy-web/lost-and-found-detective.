import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';

export function CameraCaptureModal({
  onCapture,
  onClose,
}: {
  onCapture: (file: File, previewUrl: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      })
      .catch(() => {
        setError('Camera permission denied or no camera available on this device.');
      });

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const snapPhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const preview = URL.createObjectURL(blob);
        onCapture(file, preview);
        onClose();
      },
      'image/jpeg',
      0.9
    );
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="glass-card w-full max-w-md rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 id="camera-modal-title" className="text-sm font-semibold text-white">
            Live Camera Capture
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera modal"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
              <video ref={videoRef} autoPlay playsInline className="w-full h-64 object-cover" />
            </div>
            <button
              type="button"
              onClick={snapPhoto}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-xs font-semibold text-white"
            >
              <Camera className="h-4 w-4" /> Capture Photo
            </button>
          </>
        )}
      </div>
    </div>
  );
}
